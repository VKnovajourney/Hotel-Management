const express = require("express");
const mongoose = require("mongoose");
const bookingModel = require("../models/bookingModel");
const roomModel = require("../models/roomModel");
const userModel = require("../models/userModel");
const PlatformConfig = require("../models/platformConfigModel");
const { verifyToken, requireStaff } = require("../middlewares/authMiddleware");
const { calculateStayPricing } = require("../utils/pricingHelper");
const { createNotification } = require("../utils/notificationHelper");
const { sendBookingEmail } = require("../utils/mailer");
const { logActivity } = require("../utils/auditLogger");

const router = express.Router();

const ACTIVE_BOOKING_STATUSES = ["pending", "booked", "checked_in"];

// Book a room (Authenticated users)
router.post("/bookroom", verifyToken, async (req, res) => {
    try {
        const userId = req.user && req.user.id;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).send({ msg: "Unauthorized: invalid user context", status: false });
        }

        const { roomId, fromDate, toDate, guestsCount = 1, specialRequests = "" } = req.body;
        if (!roomId || !fromDate || !toDate) {
            return res
                .status(400)
                .send({ msg: "roomId, fromDate, and toDate are required", status: false });
        }

        if (!mongoose.Types.ObjectId.isValid(roomId)) {
            return res.status(400).send({ msg: "Invalid roomId", status: false });
        }

        const room = await roomModel.findById(roomId);
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        if (!room.isAvailable) {
            return res.status(409).send({ msg: "Room is currently unavailable", status: false });
        }

        const parsedGuests = Number(guestsCount) || 1;
        if (parsedGuests < 1 || parsedGuests > room.maxCount) {
            return res.status(400).send({
                msg: `Guests count must be between 1 and ${room.maxCount}`,
                status: false,
            });
        }

        const pricing = calculateStayPricing(room, fromDate, toDate);
        if (pricing.error) {
            return res.status(400).send({ msg: pricing.error, status: false });
        }

        const { from, to, totalDays, totalAmount } = pricing;

        // Prevent overlapping active reservations for the same room
        const overlappingBooking = await bookingModel.findOne({
            roomId,
            status: { $in: ACTIVE_BOOKING_STATUSES },
            fromDate: { $lt: to },
            toDate: { $gt: from },
        });

        if (overlappingBooking) {
            return res.status(409).send({
                msg: "Room is already booked for the selected dates",
                status: false,
            });
        }

        const config = await PlatformConfig.findOne({ key: "default" });
        const initialStatus = config?.requireBookingApproval ? "pending" : "booked";

        const booking = await bookingModel.create({
            roomId,
            userId,
            hotelId: room.hotelId || undefined,
            fromDate: from,
            toDate: to,
            totalDays,
            totalAmount,
            guestsCount: parsedGuests,
            specialRequests: String(specialRequests || "").trim(),
            status: initialStatus,
        });

        await createNotification({
            userId,
            type: "booking",
            title: initialStatus === "pending" ? "Booking Pending Approval" : "Room Booked",
            message: `Your reservation for Room ${room.roomNumber} (${totalDays} night(s), $${totalAmount}) is ${initialStatus}.`,
            link: "/booking-status",
            metadata: { bookingId: booking._id, roomId: room._id },
        });

        const guestUser = await userModel.findById(userId).select("name email preferences");
        if (guestUser && guestUser.preferences?.emailNotifications !== false) {
            await sendBookingEmail({
                toEmail: guestUser.email,
                guestName: guestUser.name,
                roomNumber: room.roomNumber,
                roomType: room.roomType,
                fromDate: from,
                toDate: to,
                totalAmount,
                action: initialStatus === "pending" ? "pending approval" : "confirmed",
            });
        }

        await logActivity({
            actorId: userId,
            actorRole: req.user.role,
            action: "BOOKING_CREATED",
            resourceType: "booking",
            resourceId: booking._id,
            details: { roomNumber: room.roomNumber, totalAmount, status: initialStatus },
            req,
        });

        res.status(201).send({
            msg: initialStatus === "pending"
                ? "Booking submitted and awaiting approval"
                : "Room booked successfully",
            status: true,
            booking,
        });
    } catch (error) {
        if (error.name === "ValidationError" || error.name === "CastError") {
            return res.status(400).send({ msg: error.message, status: false });
        }
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Get current user's bookings
router.get("/mybookings", verifyToken, async (req, res) => {
    try {
        const userId = req.user && req.user.id;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).send({ msg: "Unauthorized: invalid user context", status: false });
        }

        const bookings = await bookingModel
            .find({ userId })
            .populate("roomId")
            .populate("paymentId")
            .sort({ createdAt: -1 });

        res.status(200).send(bookings);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Modify an active booking (dates, guests, or special requests)
router.patch("/modify/:id", verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid booking id", status: false });
        }

        const booking = await bookingModel.findById(id);
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }

        const isOwner = booking.userId.toString() === String(req.user.id);
        const isStaffOrAdmin = ["staff", "admin"].includes(req.user.role);
        if (!isOwner && !isStaffOrAdmin) {
            return res.status(403).send({ msg: "Forbidden", status: false });
        }

        if (!["pending", "booked"].includes(booking.status)) {
            return res.status(400).send({
                msg: "Only pending or booked reservations can be modified",
                status: false,
            });
        }

        const room = await roomModel.findById(booking.roomId);
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        const nextFrom = req.body.fromDate || booking.fromDate;
        const nextTo = req.body.toDate || booking.toDate;
        const pricing = calculateStayPricing(room, nextFrom, nextTo);
        if (pricing.error) {
            return res.status(400).send({ msg: pricing.error, status: false });
        }

        const overlap = await bookingModel.findOne({
            _id: { $ne: booking._id },
            roomId: booking.roomId,
            status: { $in: ACTIVE_BOOKING_STATUSES },
            fromDate: { $lt: pricing.to },
            toDate: { $gt: pricing.from },
        });

        if (overlap) {
            return res.status(409).send({
                msg: "Room is already booked for the updated dates",
                status: false,
            });
        }

        if (req.body.guestsCount !== undefined) {
            const guests = Number(req.body.guestsCount);
            if (Number.isNaN(guests) || guests < 1 || guests > room.maxCount) {
                return res.status(400).send({
                    msg: `Guests count must be between 1 and ${room.maxCount}`,
                    status: false,
                });
            }
            booking.guestsCount = guests;
        }

        if (req.body.specialRequests !== undefined) {
            booking.specialRequests = String(req.body.specialRequests).trim();
        }

        booking.fromDate = pricing.from;
        booking.toDate = pricing.to;
        booking.totalDays = pricing.totalDays;
        booking.totalAmount = pricing.totalAmount;
        await booking.save();

        await createNotification({
            userId: booking.userId,
            type: "booking",
            title: "Reservation Updated",
            message: `Room ${room.roomNumber} dates updated (${pricing.totalDays} night(s), $${pricing.totalAmount}).`,
            link: "/booking-status",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "BOOKING_MODIFIED",
            resourceType: "booking",
            resourceId: booking._id,
            details: { totalDays: pricing.totalDays, totalAmount: pricing.totalAmount },
            req,
        });

        res.status(200).send({
            msg: "Booking modified successfully",
            status: true,
            booking,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: Approve a pending booking
router.patch("/approve/:id", verifyToken, requireStaff, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid booking id", status: false });
        }

        const booking = await bookingModel.findById(id).populate("roomId");
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }
        if (booking.status !== "pending") {
            return res.status(400).send({ msg: "Only pending bookings can be approved", status: false });
        }

        booking.status = "booked";
        await booking.save();

        await createNotification({
            userId: booking.userId,
            type: "booking",
            title: "Booking Approved",
            message: `Your reservation for Room ${booking.roomId?.roomNumber || ""} has been approved.`,
            link: "/booking-status",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "BOOKING_APPROVED",
            resourceType: "booking",
            resourceId: booking._id,
            req,
        });

        res.status(200).send({ msg: "Booking approved", status: true, booking });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: Check-in guest
router.patch("/checkin/:id", verifyToken, requireStaff, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid booking id", status: false });
        }

        const booking = await bookingModel.findById(id).populate("roomId");
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }
        if (booking.status !== "booked") {
            return res.status(400).send({
                msg: "Only confirmed ('booked') reservations can be checked in",
                status: false,
            });
        }

        booking.status = "checked_in";
        booking.checkInAt = new Date();
        booking.checkedInBy = req.user.id;
        await booking.save();

        await createNotification({
            userId: booking.userId,
            type: "checkin",
            title: "Checked In",
            message: `Welcome! You are checked into Room ${booking.roomId?.roomNumber || ""}.`,
            link: "/booking-status",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "GUEST_CHECKED_IN",
            resourceType: "booking",
            resourceId: booking._id,
            req,
        });

        res.status(200).send({ msg: "Guest checked in successfully", status: true, booking });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: Check-out guest and flag room for housekeeping
router.patch("/checkout/:id", verifyToken, requireStaff, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid booking id", status: false });
        }

        const booking = await bookingModel.findById(id);
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }
        if (!["booked", "checked_in"].includes(booking.status)) {
            return res.status(400).send({
                msg: "Only active or checked-in reservations can be checked out",
                status: false,
            });
        }

        booking.status = "checked_out";
        booking.checkOutAt = new Date();
        booking.checkedOutBy = req.user.id;
        await booking.save();

        const room = await roomModel.findByIdAndUpdate(
            booking.roomId,
            { housekeepingStatus: "dirty" },
            { new: true }
        );

        await createNotification({
            userId: booking.userId,
            type: "checkout",
            title: "Checked Out — Thank You!",
            message: `You have checked out of Room ${room?.roomNumber || ""}. Please share a review of your stay!`,
            link: "/booking-history",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "GUEST_CHECKED_OUT",
            resourceType: "booking",
            resourceId: booking._id,
            details: { roomId: booking.roomId },
            req,
        });

        res.status(200).send({ msg: "Guest checked out successfully", status: true, booking });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Cancel a booking (Booking owner, staff, or admin)
router.patch("/cancel/:id", verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid booking id", status: false });
        }

        const booking = await bookingModel.findById(id).populate("roomId");
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }

        const isOwner = req.user && booking.userId.toString() === String(req.user.id);
        const isStaffOrAdmin = req.user && ["staff", "admin"].includes(req.user.role);
        if (!isOwner && !isStaffOrAdmin) {
            return res.status(403).send({
                msg: "Forbidden: you are not authorized to cancel this booking",
                status: false,
            });
        }

        if (booking.status === "cancelled") {
            return res.status(400).send({ msg: "Booking is already cancelled", status: false });
        }
        if (booking.status === "checked_out") {
            return res.status(400).send({ msg: "Cannot cancel a completed stay", status: false });
        }

        booking.status = "cancelled";
        if (req.body?.reason) {
            booking.cancellationReason = String(req.body.reason).trim();
        }
        if (booking.paymentStatus === "paid") {
            booking.refundStatus = "requested";
            booking.paymentStatus = "refund_requested";
        }
        await booking.save();

        await createNotification({
            userId: booking.userId,
            type: "booking",
            title: "Booking Cancelled",
            message: `Your reservation for Room ${booking.roomId?.roomNumber || ""} has been cancelled.`,
            link: "/booking-history",
        });

        const guestUser = await userModel.findById(booking.userId).select("name email preferences");
        if (guestUser && booking.roomId && guestUser.preferences?.emailNotifications !== false) {
            await sendBookingEmail({
                toEmail: guestUser.email,
                guestName: guestUser.name,
                roomNumber: booking.roomId.roomNumber,
                roomType: booking.roomId.roomType,
                fromDate: booking.fromDate,
                toDate: booking.toDate,
                totalAmount: booking.totalAmount,
                action: "cancelled",
            });
        }

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "BOOKING_CANCELLED",
            resourceType: "booking",
            resourceId: booking._id,
            details: { reason: booking.cancellationReason || "" },
            req,
        });

        res.status(200).send({
            msg: "Booking cancelled successfully",
            status: true,
            booking,
        });
    } catch (error) {
        if (error.name === "CastError") {
            return res.status(400).send({ msg: error.message, status: false });
        }
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Guest: request refund for a cancelled paid booking
router.post("/:id/refund-request", verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid booking id", status: false });
        }

        const booking = await bookingModel.findById(id);
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }
        if (booking.userId.toString() !== String(req.user.id)) {
            return res.status(403).send({ msg: "Forbidden", status: false });
        }
        if (booking.status !== "cancelled") {
            return res.status(400).send({ msg: "Cancel the booking before requesting a refund", status: false });
        }
        if (booking.paymentStatus !== "paid" && booking.paymentStatus !== "refund_requested") {
            return res.status(400).send({ msg: "No eligible paid transaction for refund", status: false });
        }

        booking.refundStatus = "requested";
        booking.paymentStatus = "refund_requested";
        if (req.body?.reason) {
            booking.cancellationReason = String(req.body.reason).trim();
        }
        await booking.save();

        res.status(200).send({ msg: "Refund request submitted", status: true, booking });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Get all bookings (Staff or Admin)
router.get("/allbookings", verifyToken, requireStaff, async (req, res) => {
    try {
        const bookings = await bookingModel
            .find({})
            .populate("roomId")
            .populate("userId", "-password")
            .populate("paymentId")
            .sort({ createdAt: -1 });

        res.status(200).send(bookings);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
