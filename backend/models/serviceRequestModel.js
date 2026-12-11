const mongoose = require("mongoose");

const ServiceRequestSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
        },
        bookingId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "booking",
        },
        roomId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "room",
        },
        assignedStaffId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
        },
        category: {
            type: String,
            enum: ["housekeeping", "room_service", "maintenance", "support"],
            default: "support",
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
            maxlength: 140,
        },
        description: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000,
        },
        priority: {
            type: String,
            enum: ["low", "medium", "high"],
            default: "medium",
        },
        status: {
            type: String,
            enum: ["open", "in_progress", "resolved", "closed"],
            default: "open",
        },
        staffNotes: {
            type: String,
            trim: true,
            default: "",
        },
        resolvedAt: {
            type: Date,
        },
    },
    { timestamps: true }
);

ServiceRequestSchema.index({ status: 1, priority: -1, createdAt: -1 });
ServiceRequestSchema.index({ userId: 1, createdAt: -1 });
ServiceRequestSchema.index({ assignedStaffId: 1, status: 1 });

module.exports = mongoose.model("serviceRequest", ServiceRequestSchema);
