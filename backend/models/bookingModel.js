const mongoose = require("mongoose");

const BookingSchema = new mongoose.Schema(
    {
        roomId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "room",
            required: true,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
        },
        fromDate: {
            type: Date,
            required: true,
        },
        toDate: {
            type: Date,
            required: true,
        },
        totalAmount: {
            type: Number,
            required: true,
        },
        totalDays: {
            type: Number,
            required: true,
        },
        status: {
            type: String,
            enum: ["booked", "cancelled"],
            default: "booked",
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("booking", BookingSchema);