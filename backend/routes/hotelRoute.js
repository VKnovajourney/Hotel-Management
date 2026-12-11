const express = require("express");
const mongoose = require("mongoose");
const Hotel = require("../models/hotelModel");
const RoomCategory = require("../models/roomCategoryModel");
const { verifyToken, requireStaff } = require("../middlewares/authMiddleware");
const { logActivity } = require("../utils/auditLogger");

const router = express.Router();

// List active hotels
router.get("/", async (req, res) => {
    try {
        const hotels = await Hotel.find({}).sort({ createdAt: -1 });
        res.status(200).send(hotels);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: create a hotel property
router.post("/", verifyToken, requireStaff, async (req, res) => {
    try {
        const { name, city, country, address, phone, email, description, amenities, taxRatePercent, checkInTime, checkOutTime } = req.body;
        if (!name || !city || !country || !address) {
            return res.status(400).send({ msg: "Name, city, country, and address are required", status: false });
        }

        const hotel = await Hotel.create({
            name: String(name).trim(),
            city: String(city).trim(),
            country: String(country).trim(),
            address: String(address).trim(),
            phone,
            email,
            description,
            amenities: Array.isArray(amenities) ? amenities : [],
            taxRatePercent: taxRatePercent !== undefined ? Number(taxRatePercent) : 10,
            checkInTime: checkInTime || "14:00",
            checkOutTime: checkOutTime || "11:00",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "HOTEL_CREATED",
            resourceType: "hotel",
            resourceId: hotel._id,
            details: { name: hotel.name, city: hotel.city },
            req,
        });

        res.status(201).send({ msg: "Hotel created", status: true, hotel });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: update hotel property
router.patch("/:id", verifyToken, requireStaff, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid hotel id", status: false });
        }

        const hotel = await Hotel.findByIdAndUpdate(id, req.body, { new: true, runValidators: true });
        if (!hotel) {
            return res.status(404).send({ msg: "Hotel not found", status: false });
        }
        res.status(200).send({ msg: "Hotel updated", status: true, hotel });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// List room categories
router.get("/categories", async (req, res) => {
    try {
        const categories = await RoomCategory.find({}).sort({ basePrice: 1 });
        res.status(200).send(categories);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: create room category
router.post("/categories", verifyToken, requireStaff, async (req, res) => {
    try {
        const { name, description, basePrice, maxOccupancy, amenities, seasonalMultiplier } = req.body;
        if (!name || basePrice === undefined || maxOccupancy === undefined) {
            return res.status(400).send({ msg: "Name, basePrice, and maxOccupancy are required", status: false });
        }

        const category = await RoomCategory.create({
            name: String(name).trim(),
            description: description || "",
            basePrice: Number(basePrice),
            maxOccupancy: Number(maxOccupancy),
            amenities: Array.isArray(amenities) ? amenities : [],
            seasonalMultiplier: seasonalMultiplier !== undefined ? Number(seasonalMultiplier) : 1,
        });

        res.status(201).send({ msg: "Room category created", status: true, category });
    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).send({ msg: "Category already exists", status: false });
        }
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
