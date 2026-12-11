const express = require("express");
const crypto = require("crypto");
const mongoose = require("mongoose");
const Stripe = require("stripe");
const Payment = require("../models/paymentModel");
const Booking = require("../models/bookingModel");
const PlatformConfig = require("../models/platformConfigModel");
const { verifyToken, requireAdmin, requireStaff } = require("../middlewares/authMiddleware");
const { createNotification } = require("../utils/notificationHelper");
const { logActivity } = require("../utils/auditLogger");

const router = express.Router();

function getStripeClient() {
    if (!process.env.STRIPE_SECRET_KEY) return null;
    return new Stripe(process.env.STRIPE_SECRET_KEY);
}

function generateCode(prefix) {
    return `${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto
        .randomBytes(3)
        .toString("hex")
        .toUpperCase()}`;
}

// Create & process payment checkout for a booking
router.post("/checkout", verifyToken, async (req, res) => {
    try {
        const { bookingId, provider = "simulated", paymentMethodDetails = {} } = req.body;
        if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).send({ msg: "Valid bookingId is required", status: false });
        }

        if (!["stripe", "razorpay", "simulated", "cash"].includes(provider)) {
            return res.status(400).send({ msg: "Unsupported payment provider", status: false });
        }

        const booking = await Booking.findById(bookingId).populate("roomId");
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }

        const isOwner = booking.userId.toString() === String(req.user.id);
        const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);
        if (!isOwner && !isStaffOrAdmin) {
            return res.status(403).send({ msg: "Forbidden", status: false });
        }

        if (booking.status === "cancelled") {
            return res.status(400).send({ msg: "Cannot pay for a cancelled booking", status: false });
        }
        if (booking.paymentStatus === "paid") {
            return res.status(400).send({ msg: "Booking is already paid", status: false });
        }

        if (provider === "stripe" && !process.env.STRIPE_SECRET_KEY) {
            return res.status(400).send({
                msg: "Stripe is not configured on this server (missing STRIPE_SECRET_KEY). Use Demo/Simulated Card or configure Stripe keys.",
                status: false,
            });
        }
        if (provider === "razorpay" && (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)) {
            return res.status(400).send({
                msg: "Razorpay is not configured on this server (missing RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET).",
                status: false,
            });
        }

        const config = await PlatformConfig.findOne({ key: "default" });
        const taxRate = Number(config?.taxRatePercent ?? 10) / 100;
        const taxAmount = Math.round(booking.totalAmount * taxRate * 100) / 100;
        const totalCharged = Math.round((booking.totalAmount + taxAmount) * 100) / 100;

        // Instant completion for simulated checkout or staff-recorded cash payment
        const instantSuccess = provider === "simulated" || (provider === "cash" && isStaffOrAdmin);

        const payment = await Payment.create({
            bookingId: booking._id,
            userId: booking.userId,
            amount: totalCharged,
            taxAmount,
            currency: config?.defaultCurrency || "USD",
            provider,
            transactionId: generateCode("TXN"),
            invoiceNumber: generateCode("INV"),
            status: instantSuccess ? "succeeded" : "pending",
            paidAt: instantSuccess ? new Date() : undefined,
            metadata: {
                last4: paymentMethodDetails?.last4 || (provider === "simulated" ? "4242" : undefined),
                cardholder: paymentMethodDetails?.cardholder || undefined,
            },
        });

        let checkoutUrl = null;
        if (provider === "stripe") {
            const stripe = getStripeClient();
            const frontendUrl = (
                process.env.FRONTEND_URL || "http://localhost:5173"
            ).replace(/\/+$/, "");
            const session = await stripe.checkout.sessions.create({
                mode: "payment",
                payment_method_types: ["card"],
                line_items: [
                    {
                        price_data: {
                            currency: (payment.currency || "USD").toLowerCase(),
                            product_data: {
                                name: `HotelPro — Room ${booking.roomId?.roomNumber || ""} (${booking.roomId?.roomType || "Stay"})`,
                                description: `${booking.totalDays} night(s) incl. tax (${payment.invoiceNumber})`,
                            },
                            unit_amount: Math.round(totalCharged * 100),
                        },
                        quantity: 1,
                    },
                ],
                success_url: `${frontendUrl}/booking-status?session_id={CHECKOUT_SESSION_ID}&payment_id=${payment._id}`,
                cancel_url: `${frontendUrl}/booking-status?cancelled=1`,
                metadata: {
                    paymentId: payment._id.toString(),
                    bookingId: booking._id.toString(),
                },
            });
            payment.metadata = { ...payment.metadata, stripeSessionId: session.id };
            await payment.save();
            checkoutUrl = session.url;
        }

        if (instantSuccess) {
            booking.paymentStatus = "paid";
            booking.paymentId = payment._id;
            await booking.save();

            await createNotification({
                userId: booking.userId,
                type: "payment",
                title: "Payment Confirmed",
                message: `Payment of $${totalCharged} (${payment.invoiceNumber}) received for Room ${booking.roomId?.roomNumber || ""}.`,
                link: "/booking-history",
            });
        }

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: instantSuccess ? "PAYMENT_COMPLETED" : "PAYMENT_INITIATED",
            resourceType: "payment",
            resourceId: payment._id,
            details: { bookingId: booking._id, provider, amount: totalCharged },
            req,
        });

        res.status(201).send({
            msg: instantSuccess ? "Payment processed successfully" : "Payment session created",
            status: true,
            payment,
            checkoutUrl,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Verify a pending gateway payment (Stripe Checkout session or Razorpay HMAC signature)
router.post("/verify", verifyToken, async (req, res) => {
    try {
        const {
            paymentId,
            sessionId,
            razorpayOrderId,
            razorpayPaymentId,
            razorpaySignature,
        } = req.body;
        if (!paymentId || !mongoose.Types.ObjectId.isValid(paymentId)) {
            return res.status(400).send({ msg: "Valid paymentId is required", status: false });
        }

        const payment = await Payment.findById(paymentId);
        if (!payment) {
            return res.status(404).send({ msg: "Payment not found", status: false });
        }
        if (payment.status === "succeeded") {
            return res.status(200).send({ msg: "Payment already verified", status: true, payment });
        }

        if (payment.provider === "stripe") {
            const stripe = getStripeClient();
            const targetSessionId = sessionId || payment.metadata?.stripeSessionId;
            if (!stripe || !targetSessionId) {
                return res.status(400).send({ msg: "Missing Stripe session or server key", status: false });
            }
            const session = await stripe.checkout.sessions.retrieve(targetSessionId);
            if (session.payment_status !== "paid") {
                return res.status(400).send({ msg: "Stripe payment has not completed yet", status: false });
            }
        }

        if (payment.provider === "razorpay") {
            if (!process.env.RAZORPAY_KEY_SECRET || !razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
                return res.status(400).send({ msg: "Missing Razorpay verification fields", status: false });
            }
            const expected = crypto
                .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
                .update(`${razorpayOrderId}|${razorpayPaymentId}`)
                .digest("hex");
            if (expected !== razorpaySignature) {
                payment.status = "failed";
                await payment.save();
                return res.status(400).send({ msg: "Invalid payment signature", status: false });
            }
        }

        payment.status = "succeeded";
        payment.paidAt = new Date();
        await payment.save();

        await Booking.findByIdAndUpdate(payment.bookingId, {
            paymentStatus: "paid",
            paymentId: payment._id,
        });

        res.status(200).send({ msg: "Payment verified", status: true, payment });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Get current user's payment history
router.get("/my", verifyToken, async (req, res) => {
    try {
        const payments = await Payment.find({ userId: req.user.id })
            .populate({
                path: "bookingId",
                populate: { path: "roomId", select: "roomNumber roomType price" },
            })
            .sort({ createdAt: -1 });
        res.status(200).send(payments);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Get invoice details for a booking (Owner, Staff, or Admin)
router.get("/invoice/:bookingId", verifyToken, async (req, res) => {
    try {
        const { bookingId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(bookingId)) {
            return res.status(400).send({ msg: "Invalid bookingId", status: false });
        }

        const booking = await Booking.findById(bookingId)
            .populate("roomId")
            .populate("userId", "name email number")
            .populate("paymentId");
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }

        const isOwner = booking.userId?._id?.toString() === String(req.user.id);
        const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);
        if (!isOwner && !isStaffOrAdmin) {
            return res.status(403).send({ msg: "Forbidden", status: false });
        }

        const config = await PlatformConfig.findOne({ key: "default" });
        const taxRatePercent = config?.taxRatePercent ?? 10;
        const taxAmount = booking.paymentId?.taxAmount ?? Math.round(booking.totalAmount * (taxRatePercent / 100) * 100) / 100;
        const grandTotal = booking.paymentId?.amount ?? Math.round((booking.totalAmount + taxAmount) * 100) / 100;

        res.status(200).send({
            status: true,
            invoice: {
                invoiceNumber: booking.paymentId?.invoiceNumber || `PROFORMA-${booking._id.toString().slice(-6).toUpperCase()}`,
                issuedAt: booking.paymentId?.paidAt || booking.createdAt,
                hotelName: config?.platformName || "HotelPro",
                currency: booking.paymentId?.currency || config?.defaultCurrency || "USD",
                guest: booking.userId,
                room: booking.roomId,
                fromDate: booking.fromDate,
                toDate: booking.toDate,
                totalDays: booking.totalDays,
                roomSubtotal: booking.totalAmount,
                taxRatePercent,
                taxAmount,
                grandTotal,
                paymentStatus: booking.paymentStatus,
                bookingStatus: booking.status,
                transactionId: booking.paymentId?.transactionId || null,
                provider: booking.paymentId?.provider || null,
            },
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin/Staff: view all payments
router.get("/all", verifyToken, requireStaff, async (req, res) => {
    try {
        const payments = await Payment.find({})
            .populate("userId", "name email")
            .populate({
                path: "bookingId",
                populate: { path: "roomId", select: "roomNumber roomType" },
            })
            .sort({ createdAt: -1 });
        res.status(200).send(payments);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: approve/process refund
router.patch("/refund/:id", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid payment id", status: false });
        }

        const payment = await Payment.findById(id);
        if (!payment) {
            return res.status(404).send({ msg: "Payment not found", status: false });
        }
        if (payment.status !== "succeeded") {
            return res.status(400).send({ msg: "Only succeeded payments can be refunded", status: false });
        }

        const config = await PlatformConfig.findOne({ key: "default" });
        const refundPercent = Number(req.body.refundPercent ?? config?.cancellationRefundPercent ?? 100);
        const refundAmount = Math.round(payment.amount * (refundPercent / 100) * 100) / 100;

        payment.status = "refunded";
        payment.refundedAt = new Date();
        payment.refundReason = String(req.body.reason || "Admin processed refund").trim();
        await payment.save();

        await Booking.findByIdAndUpdate(payment.bookingId, {
            paymentStatus: "refunded",
            refundStatus: "processed",
            refundAmount,
        });

        await createNotification({
            userId: payment.userId,
            type: "payment",
            title: "Refund Processed",
            message: `A refund of $${refundAmount} has been processed for invoice ${payment.invoiceNumber}.`,
            link: "/booking-history",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "PAYMENT_REFUNDED",
            resourceType: "payment",
            resourceId: payment._id,
            details: { refundAmount, invoiceNumber: payment.invoiceNumber },
            req,
        });

        res.status(200).send({
            msg: "Refund processed successfully",
            status: true,
            payment,
            refundAmount,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
