const express = require("express");
const mongoose = require("mongoose");
const Notification = require("../models/notificationModel");
const { verifyToken } = require("../middlewares/authMiddleware");

const router = express.Router();

// Get current user's notifications
router.get("/my", verifyToken, async (req, res) => {
    try {
        const notifications = await Notification.find({ userId: req.user.id })
            .sort({ createdAt: -1 })
            .limit(50);
        const unreadCount = await Notification.countDocuments({
            userId: req.user.id,
            isRead: false,
        });
        res.status(200).send({ status: true, notifications, unreadCount });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Mark a single notification as read
router.patch("/:id/read", verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid notification id", status: false });
        }

        const notification = await Notification.findOneAndUpdate(
            { _id: id, userId: req.user.id },
            { isRead: true },
            { new: true }
        );
        if (!notification) {
            return res.status(404).send({ msg: "Notification not found", status: false });
        }
        res.status(200).send({ status: true, notification });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Mark all notifications as read
router.patch("/read-all", verifyToken, async (req, res) => {
    try {
        await Notification.updateMany(
            { userId: req.user.id, isRead: false },
            { isRead: true }
        );
        res.status(200).send({ msg: "All notifications marked as read", status: true });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
