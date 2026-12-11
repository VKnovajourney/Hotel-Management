const mongoose = require("mongoose");

const RoomCategorySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            unique: true,
            trim: true,
        },
        description: {
            type: String,
            default: "",
        },
        basePrice: {
            type: Number,
            required: true,
            min: 1,
        },
        maxOccupancy: {
            type: Number,
            required: true,
            min: 1,
        },
        amenities: {
            type: [String],
            default: [],
        },
        seasonalMultiplier: {
            type: Number,
            default: 1,
            min: 0.5,
            max: 5,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("roomCategory", RoomCategorySchema);
