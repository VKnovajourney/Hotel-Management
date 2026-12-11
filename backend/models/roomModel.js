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
        hotelId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "hotel",
        },
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "roomCategory",
        },
        floor: {
            type: Number,
            default: 1,
        },
        housekeepingStatus: {
            type: String,
            enum: ["clean", "dirty", "cleaning", "maintenance"],
            default: "clean",
        },
        amenities: {
            type: [String],
            default: [],
        },
        seasonalPricing: {
            type: [
                {
                    label: { type: String, required: true, trim: true },
                    startDate: { type: Date, required: true },
                    endDate: { type: Date, required: true },
                    pricePerNight: { type: Number, required: true, min: 1 },
                },
            ],
            default: [],
        },
        averageRating: {
            type: Number,
            default: 0,
            min: 0,
            max: 5,
        },
        reviewCount: {
            type: Number,
            default: 0,
            min: 0,
        },
    },
    { timestamps: true }
);

RoomSchema.index({ roomType: 1, isAvailable: 1, price: 1 });
RoomSchema.index({ housekeepingStatus: 1 });
RoomSchema.index({ hotelId: 1 });

module.exports = mongoose.model("room", RoomSchema);