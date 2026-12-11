const mongoose = require("mongoose");

const PaymentSchema = new mongoose.Schema(
    {
        bookingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "booking",
            required: true,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
        },
        amount: {
            type: Number,
            required: true,
            min: 0,
        },
        taxAmount: {
            type: Number,
            default: 0,
            min: 0,
        },
        currency: {
            type: String,
            default: "USD",
            uppercase: true,
        },
        provider: {
            type: String,
            enum: ["stripe", "razorpay", "simulated", "cash"],
            default: "simulated",
        },
        transactionId: {
            type: String,
            required: true,
            unique: true,
        },
        invoiceNumber: {
            type: String,
            required: true,
            unique: true,
        },
        status: {
            type: String,
            enum: ["pending", "succeeded", "failed", "refunded"],
            default: "pending",
        },
        paidAt: {
            type: Date,
        },
        refundedAt: {
            type: Date,
        },
        refundReason: {
            type: String,
            trim: true,
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
    },
    { timestamps: true }
);

PaymentSchema.index({ bookingId: 1 });
PaymentSchema.index({ userId: 1, createdAt: -1 });
PaymentSchema.index({ status: 1, createdAt: -1 });

module.exports = mongoose.model("payment", PaymentSchema);
