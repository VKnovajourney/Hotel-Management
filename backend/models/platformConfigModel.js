const mongoose = require("mongoose");

const PlatformConfigSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            default: "default",
            unique: true,
        },
        platformName: {
            type: String,
            default: "HotelPro",
        },
        defaultCurrency: {
            type: String,
            default: "USD",
        },
        taxRatePercent: {
            type: Number,
            default: 10,
            min: 0,
            max: 50,
        },
        cancellationRefundPercent: {
            type: Number,
            default: 100,
            min: 0,
            max: 100,
        },
        requireBookingApproval: {
            type: Boolean,
            default: false,
        },
        requireEmailVerification: {
            type: Boolean,
            default: false,
        },
        maintenanceMode: {
            type: Boolean,
            default: false,
        },
    },
    { timestamps: true }
);

module.exports = mongoose.model("platformConfig", PlatformConfigSchema);
