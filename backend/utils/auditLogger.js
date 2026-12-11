const AuditLog = require("../models/auditLogModel");

/**
 * Records an activity/security audit entry without failing the primary request if logging errors.
 */
async function logActivity({
    actorId,
    actorRole = "anonymous",
    action,
    resourceType,
    resourceId = "",
    status = "success",
    details = {},
    req = null,
}) {
    try {
        const ipAddress = req
            ? req.headers["x-forwarded-for"] || req.ip || ""
            : "";
        await AuditLog.create({
            actorId: actorId || undefined,
            actorRole,
            action,
            resourceType,
            resourceId: resourceId ? String(resourceId) : "",
            status,
            ipAddress: Array.isArray(ipAddress) ? ipAddress[0] : String(ipAddress),
            details,
        });
    } catch (err) {
        console.error("Audit log write failed:", err.message);
    }
}

module.exports = { logActivity };
