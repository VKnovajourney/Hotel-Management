const nodemailer = require("nodemailer");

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

async function sendPasswordResetEmail(toEmail, resetUrl) {
    const transporter = getTransporter();
    const from = process.env.SMTP_FROM || `HotelPro <${process.env.SMTP_USER}>`;

    await transporter.sendMail({
        from,
        to: toEmail,
        subject: "HotelPro — Reset Your Password",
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

module.exports = { sendPasswordResetEmail };
