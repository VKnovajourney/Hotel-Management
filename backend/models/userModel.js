const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
        },
        number: {
            type: String,
            required: true,
        },
        password: {
            type: String,
            required: true,
        },
        gender: {
            type: String,
            required: true,
        },
        age: {
            type: Number,
            required: true,
        },
        role: {
            type: String,
            enum: ["user", "staff", "admin"],
            default: "user",
            required: true,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        isActive: {
            type: Boolean,
            default: true,
        },
        isEmailVerified: {
            type: Boolean,
            default: false,
        },
        emailVerificationTokenHash: {
            type: String,
        },
        emailVerificationExpires: {
            type: Date,
        },
        preferences: {
            theme: {
                type: String,
                enum: ["light", "dark"],
                default: "light",
            },
            emailNotifications: {
                type: Boolean,
                default: true,
            },
        },
        resetPasswordTokenHash: {
            type: String,
        },
        resetPasswordExpires: {
            type: Date,
        },
    },
    { timestamps: true }
);

UserSchema.index({ role: 1, isActive: 1 });
UserSchema.index({ createdAt: -1 });

module.exports = mongoose.model("user", UserSchema);