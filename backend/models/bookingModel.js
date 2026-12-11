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
            enum: ["pending", "booked", "checked_in", "checked_out", "cancelled"],
            default: "booked",
        },
        hotelId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "hotel",
        },
        guestsCount: {
            type: Number,
            default: 1,
            min: 1,
        },
        specialRequests: {
            type: String,
            trim: true,
            default: "",
        },
        paymentStatus: {
            type: String,
            enum: ["unpaid", "paid", "refund_requested", "refunded", "failed"],
            default: "unpaid",
        },
        paymentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "payment",
        },
        checkInAt: {
            type: Date,
        },
        checkOutAt: {
            type: Date,
        },
        checkedInBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
        },
        checkedOutBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
        },
        cancellationReason: {
            type: String,
            trim: true,
        },
        refundStatus: {
            type: String,
            enum: ["none", "requested", "approved", "rejected", "processed"],
            default: "none",
        },
        refundAmount: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

BookingSchema.index({ roomId: 1, status: 1, fromDate: 1, toDate: 1 });
BookingSchema.index({ userId: 1, createdAt: -1 });
BookingSchema.index({ status: 1, fromDate: 1 });

module.exports = mongoose.model("booking", BookingSchema);