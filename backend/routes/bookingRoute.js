const express = require("express");
const mongoose = require("mongoose");
const bookingModel = require("../models/bookingModel");
const roomModel = require("../models/roomModel");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware");

const router = express.Router();
const MS_PER_DAY = 1000 * 60 * 60 * 24;

/**
 * Validate and parse check-in / check-out dates and return day count.
 */
function parseDateRange(fromDate, toDate) {
    const from = new Date(fromDate);
    const to = new Date(toDate);

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
        return { error: "Invalid fromDate or toDate" };
    }

    if (to.getTime() <= from.getTime()) {
        return { error: "Check-out date must be after check-in date" };
    }

    const totalDays = Math.ceil((to.getTime() - from.getTime()) / MS_PER_DAY);
    return { from, to, totalDays };
}

// Book a room (Authenticated users)
router.post("/bookroom", verifyToken, async (req, res) => {
    try {
        const userId = req.user && req.user.id;
        if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(401).send({ msg: "Unauthorized: invalid user context", status: false });
        }

        const { roomId, fromDate, toDate } = req.body;
        if (!roomId || !fromDate || !toDate) {
            return res
                .status(400)
                .send({ msg: "roomId, fromDate, and toDate are required", status: false });
        }

        if (!mongoose.Types.ObjectId.isValid(roomId)) {
            return res.status(400).send({ msg: "Invalid roomId", status: false });
        }

        const parsed = parseDateRange(fromDate, toDate);
        if (parsed.error) {
            return res.status(400).send({ msg: parsed.error, status: false });
        }

        const { from, to, totalDays } = parsed;

        const room = await roomModel.findById(roomId);
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        if (!room.isAvailable) {
            return res.status(409).send({ msg: "Room is currently unavailable", status: false });
        }

        // Prevent overlapping active reservations for the same room
        const overlappingBooking = await bookingModel.findOne({
            roomId,
            status: "booked",
            fromDate: { $lt: to },
            toDate: { $gt: from },
        });

        if (overlappingBooking) {
            return res.status(409).send({
                msg: "Room is already booked for the selected dates",
                status: false,
            });
        }

        const totalAmount = totalDays * room.price;
        const booking = await bookingModel.create({
            roomId,
            userId,
            fromDate: from,
            toDate: to,
            totalDays,
            totalAmount,
            status: "booked",
        });

        res.status(201).send({
            msg: "Room booked successfully",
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
            .sort({ createdAt: -1 });

        res.status(200).send(bookings);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Cancel a booking (Booking owner or admin)
router.patch("/cancel/:id", verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid booking id", status: false });
        }

        const booking = await bookingModel.findById(id);
        if (!booking) {
            return res.status(404).send({ msg: "Booking not found", status: false });
        }

        const isOwner = req.user && booking.userId.toString() === String(req.user.id);
        const isAdmin = req.user && req.user.role === "admin";
        if (!isOwner && !isAdmin) {
            return res.status(403).send({
                msg: "Forbidden: you are not authorized to cancel this booking",
                status: false,
            });
        }

        if (booking.status === "cancelled") {
            return res.status(400).send({ msg: "Booking is already cancelled", status: false });
        }

        booking.status = "cancelled";
        await booking.save();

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

// Get all bookings (Admin only)
router.get("/allbookings", verifyToken, requireAdmin, async (req, res) => {
    try {
        const bookings = await bookingModel
            .find({})
            .populate("roomId")
            .populate("userId", "-password")
            .sort({ createdAt: -1 });

        res.status(200).send(bookings);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
