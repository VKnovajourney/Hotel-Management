const Notification = require("../models/notificationModel");

/**
 * Creates an in-app notification for a user without failing the caller on DB errors.
 */
async function createNotification({
    userId,
    type = "system",
    title,
    message,
    link = "",
    metadata = {},
}) {
    if (!userId) return null;
    try {
        return await Notification.create({
            userId,
            type,
            title,
            message,
            link,
            metadata,
        });
    } catch (err) {
        console.error("Notification creation failed:", err.message);
        return null;
    }
}

module.exports = { createNotification };
