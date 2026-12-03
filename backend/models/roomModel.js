const mongoose = require("mongoose");

const RoomSchema = new mongoose.Schema(
    {
        roomNumber: {
            type: String,
            required: true,
            unique: true,
        },
        roomType: {
            type: String,
            required: true, // e.g., Single, Double, Deluxe, Suite
        },
        price: {
            type: Number,
            required: true,
        },
        maxCount: {
            type: Number,
            required: true,
        },
        description: {
            type: String,
            required: true,
        },
        imageUrls: {
            type: [String],
            default: [],
        },
        isAvailable: {
            type: Boolean,
            default: true,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("room", RoomSchema);