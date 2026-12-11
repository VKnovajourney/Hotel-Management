const mongoose = require("mongoose");

const AuditLogSchema = new mongoose.Schema(
    {
        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "user",
        },
        actorRole: {
            type: String,
            default: "anonymous",
        },
        action: {
            type: String,
            required: true,
            trim: true,
        },
        resourceType: {
            type: String,
            required: true,
            trim: true,
        },
        resourceId: {
            type: String,
            default: "",
        },
        status: {
            type: String,
            enum: ["success", "failure"],
            default: "success",
        },
        ipAddress: {
            type: String,
            default: "",
        },
        details: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
    },
    { timestamps: true }
);

AuditLogSchema.index({ createdAt: -1 });
AuditLogSchema.index({ actorId: 1, createdAt: -1 });
AuditLogSchema.index({ action: 1, resourceType: 1 });

module.exports = mongoose.model("auditLog", AuditLogSchema);
