const nodemailer = require("nodemailer");

function isEmailConfigured() {
    return Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;

    if (!user || !pass) {
        throw new Error("Missing SMTP_USER or SMTP_PASS environment variable");
    }

    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT) || 465;

    return nodemailer.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
    });
}

async function sendMailSafe({ to, subject, text, html, throwOnUnconfigured = false }) {
    if (!isEmailConfigured()) {
        if (throwOnUnconfigured) {
            throw new Error("Missing SMTP_USER or SMTP_PASS environment variable");
        }
        return { skipped: true };
    }

    const transporter = getTransporter();
    const from = process.env.SMTP_FROM || `HotelPro <${process.env.SMTP_USER}>`;
    return transporter.sendMail({ from, to, subject, text, html });
}

async function sendPasswordResetEmail(toEmail, resetUrl) {
    await sendMailSafe({
        to: toEmail,
        subject: "HotelPro — Reset Your Password",
        throwOnUnconfigured: true,
        text: [
            "You requested a password reset for your HotelPro account.",
            "",
            `Reset your password using this link (valid for 15 minutes): ${resetUrl}`,
            "",
            "If you did not request this, you can safely ignore this email.",
        ].join("\n"),
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1e293b;">
                <h2 style="color: #1e3a8a;">Reset Your HotelPro Password</h2>
                <p>You requested a password reset for your HotelPro account. Click the button below to choose a new password:</p>
                <p style="margin: 24px 0;">
                    <a href="${resetUrl}" style="background: #1d4ed8; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
                        Reset Password
                    </a>
                </p>
                <p style="font-size: 14px; color: #475569;">This link expires in 15 minutes. If the button does not work, copy and paste this URL into your browser:</p>
                <p style="font-size: 13px; word-break: break-all; color: #334155;">${resetUrl}</p>
                <p style="font-size: 13px; color: #64748b; margin-top: 24px;">If you did not request a password reset, you can safely ignore this email.</p>
            </div>
        `,
    });
}

async function sendVerificationEmail(toEmail, verifyUrl) {
    return sendMailSafe({
        to: toEmail,
        subject: "HotelPro — Verify Your Email Address",
        throwOnUnconfigured: false,
        text: `Welcome to HotelPro! Verify your email using this link: ${verifyUrl}`,
        html: `
            <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1e293b;">
                <h2 style="color: #1e3a8a;">Verify Your HotelPro Email</h2>
                <p>Confirm your email address to unlock verified guest features:</p>
                <p style="margin: 24px 0;">
                    <a href="${verifyUrl}" style="background: #1d4ed8; color: #ffffff; padding: 12px 20px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
                        Verify Email
                    </a>
                </p>
                <p style="font-size: 13px; word-break: break-all; color: #334155;">${verifyUrl}</p>
            </div>
        `,
    });
}

async function sendBookingEmail({ toEmail, guestName, roomNumber, roomType, fromDate, toDate, totalAmount, action = "confirmed" }) {
    const isCancelled = action === "cancelled";
    const subject = isCancelled
        ? `HotelPro — Booking Cancelled (Room ${roomNumber})`
        : `HotelPro — Booking Confirmed (Room ${roomNumber})`;
    const fromStr = new Date(fromDate).toDateString();
    const toStr = new Date(toDate).toDateString();

    try {
        return await sendMailSafe({
            to: toEmail,
            subject,
            throwOnUnconfigured: false,
            text: `Hello ${guestName || "Guest"}, your reservation for Room ${roomNumber} (${roomType}) from ${fromStr} to ${toStr} ($${totalAmount}) has been ${action}.`,
            html: `
                <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #1e293b;">
                    <h2 style="color: #1e3a8a;">Booking ${isCancelled ? "Cancelled" : "Confirmed"}</h2>
                    <p>Hello ${guestName || "Guest"},</p>
                    <p>Your reservation details:</p>
                    <ul>
                        <li><strong>Room:</strong> Room ${roomNumber} (${roomType})</li>
                        <li><strong>Check-in:</strong> ${fromStr}</li>
                        <li><strong>Check-out:</strong> ${toStr}</li>
                        <li><strong>Total Amount:</strong> $${totalAmount}</li>
                        <li><strong>Status:</strong> ${action}</li>
                    </ul>
                </div>
            `,
        });
    } catch (err) {
        console.error("Booking email dispatch failed:", err.message);
        return { skipped: true };
    }
}

module.exports = {
    isEmailConfigured,
    sendPasswordResetEmail,
    sendVerificationEmail,
    sendBookingEmail,
};
