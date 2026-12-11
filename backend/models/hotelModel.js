const mongoose = require("mongoose");

const HotelSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
        },
        city: {
            type: String,
            required: true,
            trim: true,
        },
        country: {
            type: String,
            required: true,
            trim: true,
        },
        address: {
            type: String,
            required: true,
            trim: true,
        },
        phone: {
            type: String,
            trim: true,
            default: "",
        },
        email: {
            type: String,
            trim: true,
            lowercase: true,
            default: "",
        },
        description: {
            type: String,
            default: "",
        },
        amenities: {
            type: [String],
            default: [],
        },
        taxRatePercent: {
            type: Number,
            default: 10,
            min: 0,
            max: 50,
        },
        checkInTime: {
            type: String,
            default: "14:00",
        },
        checkOutTime: {
            type: String,
            default: "11:00",
        },
        isActive: {
            type: Boolean,
            default: true,
        },
    },
    { timestamps: true }
);

HotelSchema.index({ city: 1, isActive: 1 });

module.exports = mongoose.model("hotel", HotelSchema);
