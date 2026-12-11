const express = require("express");
const mongoose = require("mongoose");
const Booking = require("../models/bookingModel");
const Room = require("../models/roomModel");
const User = require("../models/userModel");
const Payment = require("../models/paymentModel");
const StaffProfile = require("../models/staffProfileModel");
const AuditLog = require("../models/auditLogModel");
const ServiceRequest = require("../models/serviceRequestModel");
const PlatformConfig = require("../models/platformConfigModel");
const { verifyToken, requireAdmin, requireStaff } = require("../middlewares/authMiddleware");
const { logActivity } = require("../utils/auditLogger");

const router = express.Router();

// Analytics & Occupancy Report using MongoDB Aggregation Pipelines
router.get("/analytics", verifyToken, requireStaff, async (req, res) => {
    try {
        const now = new Date();
        const [
            totalRooms,
            availableRooms,
            currentlyOccupiedRoomIds,
            bookingsByStatus,
            revenueByMonth,
            bookingsByRoomType,
            paymentStats,
            openServiceRequests,
            userCounts,
        ] = await Promise.all([
            Room.countDocuments({}),
            Room.countDocuments({ isAvailable: true }),
            Booking.distinct("roomId", {
                $or: [
                    { status: "checked_in" },
                    { status: "booked", fromDate: { $lte: now }, toDate: { $gte: now } },
                ],
            }),
            Booking.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 }, amount: { $sum: "$totalAmount" } } },
            ]),
            Payment.aggregate([
                { $match: { status: "succeeded" } },
                {
                    $group: {
                        _id: {
                            year: { $year: "$createdAt" },
                            month: { $month: "$createdAt" },
                        },
                        revenue: { $sum: "$amount" },
                        transactions: { $sum: 1 },
                    },
                },
                { $sort: { "_id.year": 1, "_id.month": 1 } },
                { $limit: 12 },
            ]),
            Booking.aggregate([
                { $match: { status: { $ne: "cancelled" } } },
                {
                    $lookup: {
                        from: "rooms",
                        localField: "roomId",
                        foreignField: "_id",
                        as: "room",
                    },
                },
                { $unwind: { path: "$room", preserveNullAndEmptyArrays: true } },
                {
                    $group: {
                        _id: { $ifNull: ["$room.roomType", "Other"] },
                        bookings: { $sum: 1 },
                        revenue: { $sum: "$totalAmount" },
                    },
                },
            ]),
            Payment.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 }, total: { $sum: "$amount" } } },
            ]),
            ServiceRequest.countDocuments({ status: { $in: ["open", "in_progress"] } }),
            User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
        ]);

        const occupiedCount = currentlyOccupiedRoomIds.length;
        const occupancyRate =
            totalRooms > 0 ? Math.round((occupiedCount / totalRooms) * 1000) / 10 : 0;

        res.status(200).send({
            status: true,
            summary: {
                totalRooms,
                availableRooms,
                occupiedRooms: occupiedCount,
                occupancyRate,
                openServiceRequests,
            },
            bookingsByStatus,
            revenueByMonth: revenueByMonth.map((m) => ({
                period: `${m._id.year}-${String(m._id.month).padStart(2, "0")}`,
                revenue: m.revenue,
                transactions: m.transactions,
            })),
            bookingsByRoomType,
            paymentStats,
            userCounts,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: view security & activity audit logs
router.get("/logs", verifyToken, requireAdmin, async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 25));
        const filter = {};
        if (req.query.action) filter.action = req.query.action;
        if (req.query.status) filter.status = req.query.status;

        const [logs, total] = await Promise.all([
            AuditLog.find(filter)
                .populate("actorId", "name email role")
                .sort({ createdAt: -1 })
                .skip((page - 1) * limit)
                .limit(limit),
            AuditLog.countDocuments(filter),
        ]);

        res.status(200).send({
            status: true,
            logs,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin/Staff: list staff profiles
router.get("/staff", verifyToken, requireStaff, async (req, res) => {
    try {
        const staffProfiles = await StaffProfile.find({})
            .populate("userId", "name email number role isActive")
            .populate("hotelId", "name city")
            .sort({ createdAt: -1 });
        res.status(200).send(staffProfiles);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: update staff assignment, department, shift, or duty status
router.patch("/staff/:id", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid staff profile id", status: false });
        }

        const profile = await StaffProfile.findByIdAndUpdate(id, req.body, {
            new: true,
            runValidators: true,
        }).populate("userId", "name email number role");

        if (!profile) {
            return res.status(404).send({ msg: "Staff profile not found", status: false });
        }

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "STAFF_PROFILE_UPDATED",
            resourceType: "staffProfile",
            resourceId: profile._id,
            details: { department: profile.department, shift: profile.shift },
            req,
        });

        res.status(200).send({ msg: "Staff profile updated", status: true, profile });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: get platform configuration
router.get("/config", verifyToken, requireAdmin, async (req, res) => {
    try {
        let config = await PlatformConfig.findOne({ key: "default" });
        if (!config) {
            config = await PlatformConfig.create({ key: "default" });
        }
        res.status(200).send({ status: true, config });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: update platform configuration
router.patch("/config", verifyToken, requireAdmin, async (req, res) => {
    try {
        const allowed = [
            "platformName",
            "defaultCurrency",
            "taxRatePercent",
            "cancellationRefundPercent",
            "requireBookingApproval",
            "requireEmailVerification",
            "maintenanceMode",
        ];
        const update = {};
        for (const key of allowed) {
            if (req.body[key] !== undefined) {
                update[key] = req.body[key];
            }
        }

        const config = await PlatformConfig.findOneAndUpdate(
            { key: "default" },
            { $set: update },
            { new: true, upsert: true, runValidators: true }
        );

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "PLATFORM_CONFIG_UPDATED",
            resourceType: "platformConfig",
            resourceId: config._id,
            details: update,
            req,
        });

        res.status(200).send({ msg: "Configuration saved", status: true, config });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: system health monitoring
router.get("/health", verifyToken, requireAdmin, (req, res) => {
    const dbStates = ["disconnected", "connected", "connecting", "disconnecting"];
    const mem = process.memoryUsage();
    res.status(200).send({
        status: true,
        uptimeSeconds: Math.round(process.uptime()),
        databaseState: dbStates[mongoose.connection.readyState] || "unknown",
        memoryMb: {
            rss: Math.round(mem.rss / 1024 / 1024),
            heapUsed: Math.round(mem.heapUsed / 1024 / 1024),
        },
        timestamp: new Date().toISOString(),
    });
});

module.exports = router;
