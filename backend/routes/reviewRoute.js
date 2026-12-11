const express = require("express");
const mongoose = require("mongoose");
const Review = require("../models/reviewModel");
const Room = require("../models/roomModel");
const Booking = require("../models/bookingModel");
const { verifyToken, requireStaff } = require("../middlewares/authMiddleware");
const { logActivity } = require("../utils/auditLogger");

const router = express.Router();

async function refreshRoomRating(roomId) {
    const stats = await Review.aggregate([
        { $match: { roomId: new mongoose.Types.ObjectId(roomId) } },
        {
            $group: {
                _id: "$roomId",
                avgRating: { $avg: "$rating" },
                count: { $sum: 1 },
            },
        },
    ]);

    const avg = stats[0]?.avgRating ? Math.round(stats[0].avgRating * 10) / 10 : 0;
    const count = stats[0]?.count || 0;
    await Room.findByIdAndUpdate(roomId, { averageRating: avg, reviewCount: count });
}

// Submit a review for a room (authenticated user)
router.post("/", verifyToken, async (req, res) => {
    try {
        const { roomId, bookingId, rating, title = "", comment } = req.body;
        if (!roomId || !mongoose.Types.ObjectId.isValid(roomId)) {
            return res.status(400).send({ msg: "Valid roomId is required", status: false });
        }
        const parsedRating = Number(rating);
        if (Number.isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5) {
            return res.status(400).send({ msg: "Rating must be between 1 and 5", status: false });
        }
        if (!comment || !String(comment).trim()) {
            return res.status(400).send({ msg: "Review comment is required", status: false });
        }

        const room = await Room.findById(roomId);
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        // Verify user has a booking on this room when bookingId is passed (or check any non-cancelled stay)
        if (bookingId) {
            if (!mongoose.Types.ObjectId.isValid(bookingId)) {
                return res.status(400).send({ msg: "Invalid bookingId", status: false });
            }
            const booking = await Booking.findOne({
                _id: bookingId,
                userId: req.user.id,
                roomId,
                status: { $in: ["booked", "checked_in", "checked_out"] },
            });
            if (!booking) {
                return res.status(403).send({
                    msg: "You can only review rooms from your valid reservations",
                    status: false,
                });
            }
        }

        const review = await Review.create({
            roomId,
            userId: req.user.id,
            bookingId: bookingId || undefined,
            rating: parsedRating,
            title: String(title).trim(),
            comment: String(comment).trim(),
        });

        await refreshRoomRating(roomId);

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "REVIEW_CREATED",
            resourceType: "review",
            resourceId: review._id,
            details: { roomId, rating: parsedRating },
            req,
        });

        const populated = await Review.findById(review._id).populate("userId", "name");
        res.status(201).send({ msg: "Review submitted", status: true, review: populated });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Get reviews for a specific room
router.get("/room/:roomId", async (req, res) => {
    try {
        const { roomId } = req.params;
        if (!mongoose.Types.ObjectId.isValid(roomId)) {
            return res.status(400).send({ msg: "Invalid roomId", status: false });
        }
        const reviews = await Review.find({ roomId })
            .populate("userId", "name")
            .sort({ createdAt: -1 });
        res.status(200).send(reviews);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: list all reviews
router.get("/all", verifyToken, requireStaff, async (req, res) => {
    try {
        const reviews = await Review.find({})
            .populate("userId", "name email")
            .populate("roomId", "roomNumber roomType")
            .sort({ createdAt: -1 });
        res.status(200).send(reviews);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Delete a review (Owner or Admin)
router.delete("/:id", verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid review id", status: false });
        }

        const review = await Review.findById(id);
        if (!review) {
            return res.status(404).send({ msg: "Review not found", status: false });
        }

        const isOwner = review.userId.toString() === String(req.user.id);
        if (!isOwner && req.user.role !== "admin") {
            return res.status(403).send({ msg: "Forbidden", status: false });
        }

        const roomId = review.roomId;
        await Review.findByIdAndDelete(id);
        await refreshRoomRating(roomId);

        res.status(200).send({ msg: "Review deleted", status: true });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
