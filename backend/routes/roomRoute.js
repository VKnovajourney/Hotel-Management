const express = require("express");
const roomModel = require("../models/roomModel");
const { verifyToken, requireAdmin } = require("../middlewares/authMiddleware");

const router = express.Router();

// Add Room (Admin only)
router.post("/addroom", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { roomNumber, roomType, price, maxCount, description, imageUrls, isAvailable } = req.body;

        const newRoom = new roomModel({
            roomNumber,
            roomType,
            price,
            maxCount,
            description,
            imageUrls,
            isAvailable,
        });
        const room = await newRoom.save();
        res.status(201).send(room);
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).send({ msg: error.message, status: false });
        }
        if (error.code === 11000) {
            return res.status(409).send({ msg: "Room number already exists", status: false });
        }
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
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