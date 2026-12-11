const express = require("express");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");
const multer = require("multer");
const roomModel = require("../models/roomModel");
const bookingModel = require("../models/bookingModel");
const reviewModel = require("../models/reviewModel");
const { verifyToken, requireAdmin, requireStaff } = require("../middlewares/authMiddleware");
const { logActivity } = require("../utils/auditLogger");

const router = express.Router();

const uploadsDir = process.env.VERCEL
    ? path.join("/tmp", "uploads")
    : path.join(__dirname, "..", "uploads");

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (!fs.existsSync(uploadsDir)) {
            fs.mkdirSync(uploadsDir, { recursive: true });
        }
        cb(null, uploadsDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
        const ext = path.extname(file.originalname).toLowerCase();
        cb(null, `room-${uniqueSuffix}${ext}`);
    },
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        if (file.mimetype && file.mimetype.startsWith("image/")) {
            cb(null, true);
        } else {
            const error = new Error("Only image files are allowed");
            error.statusCode = 400;
            cb(error);
        }
    },
});

function parseImageUrls(imageUrls) {
    if (Array.isArray(imageUrls)) {
        return imageUrls.map((url) => String(url).trim()).filter(Boolean);
    }
    if (typeof imageUrls === "string" && imageUrls.trim()) {
        return imageUrls
            .split(/,\s*(?=(?:https?:\/\/|\/uploads\/|data:image\/))/i)
            .map((url) => url.trim())
            .filter(Boolean);
    }
    return [];
}

function parseAmenities(amenities) {
    if (Array.isArray(amenities)) {
        return amenities.map((a) => String(a).trim()).filter(Boolean);
    }
    if (typeof amenities === "string" && amenities.trim()) {
        return amenities.split(",").map((a) => a.trim()).filter(Boolean);
    }
    return [];
}

function buildRoomPayload(req) {
    const {
        roomNumber,
        roomType,
        price,
        maxCount,
        description,
        imageUrls,
        isAvailable,
        floor,
        amenities,
        housekeepingStatus,
        hotelId,
        categoryId,
    } = req.body;

    const parsedUrls = parseImageUrls(imageUrls);
    const uploadedUrls = (req.files || []).map(
        (file) => `${req.protocol}://${req.get("host")}/uploads/${file.filename}`
    );

    const parsedIsAvailable =
        isAvailable === undefined
            ? true
            : isAvailable === true || isAvailable === "true";

    const payload = {
        roomNumber,
        roomType,
        price: Number(price),
        maxCount: Number(maxCount),
        description,
        imageUrls: [...uploadedUrls, ...parsedUrls],
        isAvailable: parsedIsAvailable,
    };

    if (floor !== undefined && floor !== "") payload.floor = Number(floor);
    if (amenities !== undefined) payload.amenities = parseAmenities(amenities);
    if (housekeepingStatus) payload.housekeepingStatus = housekeepingStatus;
    if (hotelId && mongoose.Types.ObjectId.isValid(hotelId)) payload.hotelId = hotelId;
    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId)) payload.categoryId = categoryId;

    return payload;
}

function handleRoomError(res, error) {
    if (error.name === "ValidationError" || error.name === "CastError") {
        return res.status(400).send({ msg: error.message, status: false });
    }
    if (error.code === 11000) {
        return res
            .status(409)
            .send({ msg: "Room number already exists", status: false });
    }
    console.error(error);
    return res.status(500).send({ msg: "Internal server error", status: false });
}

// Add Room (Admin only, supports both uploaded files and image URLs)
router.post(
    "/addroom",
    verifyToken,
    requireAdmin,
    upload.array("images", 5),
    async (req, res) => {
        try {
            const payload = buildRoomPayload(req);
            const newRoom = new roomModel(payload);
            const room = await newRoom.save();
            await logActivity({
                actorId: req.user.id,
                actorRole: req.user.role,
                action: "ROOM_CREATED",
                resourceType: "room",
                resourceId: room._id,
                details: { roomNumber: room.roomNumber, roomType: room.roomType },
                req,
            });
            res.status(201).send(room);
        } catch (error) {
            handleRoomError(res, error);
        }
    }
);

// Update Room (Admin only, supports updating details, URLs, and uploading new photos)
router.patch(
    "/updateroom/:id",
    verifyToken,
    requireAdmin,
    upload.array("images", 5),
    async (req, res) => {
        try {
            const { id } = req.params;
            if (!mongoose.Types.ObjectId.isValid(id)) {
                return res.status(400).send({ msg: "Invalid room id", status: false });
            }

            const existingRoom = await roomModel.findById(id);
            if (!existingRoom) {
                return res.status(404).send({ msg: "Room not found", status: false });
            }

            const payload = buildRoomPayload(req);
            if (req.body.roomNumber !== undefined) {
                existingRoom.roomNumber = payload.roomNumber;
            }
            if (req.body.roomType !== undefined) {
                existingRoom.roomType = payload.roomType;
            }
            if (req.body.price !== undefined) {
                existingRoom.price = payload.price;
            }
            if (req.body.maxCount !== undefined) {
                existingRoom.maxCount = payload.maxCount;
            }
            if (req.body.description !== undefined) {
                existingRoom.description = payload.description;
            }
            if (req.body.isAvailable !== undefined) {
                existingRoom.isAvailable = payload.isAvailable;
            }
            if (req.body.imageUrls !== undefined || (req.files && req.files.length > 0)) {
                existingRoom.imageUrls = payload.imageUrls;
            }
            if (req.body.floor !== undefined) {
                existingRoom.floor = payload.floor;
            }
            if (req.body.amenities !== undefined) {
                existingRoom.amenities = payload.amenities;
            }
            if (req.body.housekeepingStatus !== undefined) {
                existingRoom.housekeepingStatus = payload.housekeepingStatus;
            }

            const updatedRoom = await existingRoom.save();
            await logActivity({
                actorId: req.user.id,
                actorRole: req.user.role,
                action: "ROOM_UPDATED",
                resourceType: "room",
                resourceId: updatedRoom._id,
                details: { roomNumber: updatedRoom.roomNumber },
                req,
            });
            res.status(200).send({
                msg: "Room updated successfully",
                status: true,
                room: updatedRoom,
            });
        } catch (error) {
            handleRoomError(res, error);
        }
    }
);

// Delete Room (Admin only)
router.delete("/deleteroom/:id", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid room id", status: false });
        }

        const room = await roomModel.findById(id);
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        const activeBooking = await bookingModel.findOne({
            roomId: id,
            status: "booked",
        });
        if (activeBooking) {
            return res.status(409).send({
                msg: "Cannot delete a room with active bookings. Cancel active bookings first.",
                status: false,
            });
        }

        await roomModel.findByIdAndDelete(id);
        res.status(200).send({
            msg: "Room deleted successfully",
            status: true,
            deletedId: id,
        });
    } catch (error) {
        handleRoomError(res, error);
    }
});

// Get All Rooms (supports optional filters & pagination; returns array by default for compatibility)
router.get("/getallrooms", async (req, res) => {
    try {
        const {
            roomType,
            search,
            onlyAvailable,
            minPrice,
            maxPrice,
            minGuests,
            housekeepingStatus,
            fromDate,
            toDate,
            paginated,
            page = 1,
            limit = 12,
        } = req.query;

        const filter = {};
        if (roomType && roomType !== "All") {
            filter.roomType = roomType;
        }
        if (onlyAvailable === "true") {
            filter.isAvailable = true;
        }
        if (housekeepingStatus) {
            filter.housekeepingStatus = housekeepingStatus;
        }
        if (minPrice !== undefined || maxPrice !== undefined) {
            filter.price = {};
            if (minPrice !== undefined && minPrice !== "") filter.price.$gte = Number(minPrice);
            if (maxPrice !== undefined && maxPrice !== "") filter.price.$lte = Number(maxPrice);
        }
        if (minGuests !== undefined && minGuests !== "") {
            filter.maxCount = { $gte: Number(minGuests) };
        }
        if (search && String(search).trim()) {
            const regex = new RegExp(String(search).trim(), "i");
            filter.$or = [{ roomNumber: regex }, { roomType: regex }, { description: regex }];
        }

        // Exclude rooms that have overlapping active bookings if date range is provided
        if (fromDate && toDate) {
            const from = new Date(fromDate);
            const to = new Date(toDate);
            if (!Number.isNaN(from.getTime()) && !Number.isNaN(to.getTime()) && to > from) {
                const overlapping = await bookingModel
                    .find({
                        status: { $in: ["booked", "checked_in"] },
                        fromDate: { $lt: to },
                        toDate: { $gt: from },
                    })
                    .distinct("roomId");
                if (overlapping.length > 0) {
                    filter._id = { $nin: overlapping };
                }
            }
        }

        if (paginated === "true") {
            const pageNum = Math.max(1, Number(page) || 1);
            const limitNum = Math.min(50, Math.max(1, Number(limit) || 12));
            const [rooms, total] = await Promise.all([
                roomModel
                    .find(filter)
                    .sort({ roomNumber: 1 })
                    .skip((pageNum - 1) * limitNum)
                    .limit(limitNum),
                roomModel.countDocuments(filter),
            ]);
            return res.status(200).send({
                rooms,
                pagination: {
                    total,
                    page: pageNum,
                    limit: limitNum,
                    totalPages: Math.max(1, Math.ceil(total / limitNum)),
                },
            });
        }

        const rooms = await roomModel.find(filter).sort({ roomNumber: 1 });
        res.status(200).send(rooms);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: update room housekeeping or operational status
router.patch("/:id/housekeeping", verifyToken, requireStaff, async (req, res) => {
    try {
        const { id } = req.params;
        const { housekeepingStatus, isAvailable } = req.body;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid room id", status: false });
        }
        if (
            housekeepingStatus &&
            !["clean", "dirty", "cleaning", "maintenance"].includes(housekeepingStatus)
        ) {
            return res.status(400).send({ msg: "Invalid housekeeping status", status: false });
        }

        const room = await roomModel.findById(id);
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        if (housekeepingStatus) {
            room.housekeepingStatus = housekeepingStatus;
        }
        if (isAvailable !== undefined) {
            room.isAvailable = Boolean(isAvailable);
        }
        await room.save();

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "ROOM_HOUSEKEEPING_UPDATED",
            resourceType: "room",
            resourceId: room._id,
            details: { housekeepingStatus: room.housekeepingStatus, isAvailable: room.isAvailable },
            req,
        });

        res.status(200).send({
            msg: "Room status updated",
            status: true,
            room,
        });
    } catch (error) {
        handleRoomError(res, error);
    }
});

// Admin: manage seasonal pricing rules on a room
router.patch("/:id/seasonal-pricing", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { seasonalPricing } = req.body;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid room id", status: false });
        }
        if (!Array.isArray(seasonalPricing)) {
            return res.status(400).send({ msg: "seasonalPricing must be an array", status: false });
        }

        const room = await roomModel.findById(id);
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        room.seasonalPricing = seasonalPricing.map((rule) => ({
            label: String(rule.label || "Seasonal Rate").trim(),
            startDate: new Date(rule.startDate),
            endDate: new Date(rule.endDate),
            pricePerNight: Number(rule.pricePerNight),
        }));
        await room.save();

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "ROOM_SEASONAL_PRICING_UPDATED",
            resourceType: "room",
            resourceId: room._id,
            details: { rulesCount: room.seasonalPricing.length },
            req,
        });

        res.status(200).send({
            msg: "Seasonal pricing updated",
            status: true,
            room,
        });
    } catch (error) {
        handleRoomError(res, error);
    }
});

// Get single room details with reviews and reserved date ranges
router.get("/:id", async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid room id", status: false });
        }

        const room = await roomModel.findById(id).populate("hotelId", "name city country");
        if (!room) {
            return res.status(404).send({ msg: "Room not found", status: false });
        }

        const [reviews, bookedDates] = await Promise.all([
            reviewModel
                .find({ roomId: id })
                .populate("userId", "name")
                .sort({ createdAt: -1 })
                .limit(20),
            bookingModel
                .find({
                    roomId: id,
                    status: { $in: ["booked", "checked_in"] },
                    toDate: { $gte: new Date() },
                })
                .select("fromDate toDate status -_id"),
        ]);

        res.status(200).send({
            status: true,
            room,
            reviews,
            bookedDates,
        });
    } catch (error) {
        handleRoomError(res, error);
    }
});

module.exports = router;
