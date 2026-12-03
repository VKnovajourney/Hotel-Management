const express = require("express");
const roomModel = require("../models/roomModel");

const router = express.Router();

// Add Room using .save()
router.post("/addroom", async (req, res) => {
    try {
        const newRoom = new roomModel(req.body);
        const room = await newRoom.save();
        res.status(201).send(room);
    } catch (error) {
        res.status(500).send(error);
    }
});

// Get All Rooms
router.get("/getallrooms", async (req, res) => {
    try {
        const rooms = await roomModel.find({});
        res.status(200).send(rooms);
    } catch (error) {
        res.status(500).send(error);
    }
});

module.exports = router;