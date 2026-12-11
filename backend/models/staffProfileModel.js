const mongoose = require("mongoose");

const StaffProfileSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
            required: true,
            unique: true,
        },
        hotelId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "hotel",
        },
        department: {
            type: String,
            enum: [
                "front_desk",
                "housekeeping",
                "maintenance",
                "concierge",
                "management",
            ],
            default: "front_desk",
        },
        position: {
            type: String,
            trim: true,
            default: "Staff Member",
        },
        shift: {
            type: String,
            enum: ["morning", "afternoon", "night"],
            default: "morning",
        },
        isOnDuty: {
            type: Boolean,
            default: true,
        },
        notes: {
            type: String,
            trim: true,
            default: "",
        },
    },
    { timestamps: true }
);

StaffProfileSchema.index({ department: 1, isOnDuty: 1 });

module.exports = mongoose.model("staffProfile", StaffProfileSchema);
