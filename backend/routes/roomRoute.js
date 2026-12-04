const express = require("express");
const path = require("path");
const fs = require("fs");
const mongoose = require("mongoose");
const multer = require("multer");
const roomModel = require("../models/roomModel");
const bookingModel = require("../models/bookingModel");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware");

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

function buildRoomPayload(req) {
    const {
        roomNumber,
        roomType,
        price,
        maxCount,
        description,
        imageUrls,
        isAvailable,
    } = req.body;

    const parsedUrls = parseImageUrls(imageUrls);
    const uploadedUrls = (req.files || []).map(
        (file) => `${req.protocol}://${req.get("host")}/uploads/${file.filename}`
    );

    const parsedIsAvailable =
        isAvailable === undefined
            ? true
            : isAvailable === true || isAvailable === "true";

    return {
        roomNumber,
        roomType,
        price: Number(price),
        maxCount: Number(maxCount),
        description,
        imageUrls: [...uploadedUrls, ...parsedUrls],
        isAvailable: parsedIsAvailable,
    };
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

            const updatedRoom = await existingRoom.save();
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

// Get All Rooms
router.get("/getallrooms", async (req, res) => {
    try {
        const rooms = await roomModel.find({});
        res.status(200).send(rooms);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
