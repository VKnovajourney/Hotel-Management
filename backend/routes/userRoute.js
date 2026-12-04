const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");
const { sendPasswordResetEmail } = require("../utils/mailer");

const router = express.Router();

const PASSWORD_REGEX =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;
const PASSWORD_POLICY_MESSAGE =
    "Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character";
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;

function hashResetToken(rawToken) {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
}

// Register User
router.post("/SignUp", async (req, res) => {
    try {
        const { name, number, email, password, gender, age } = req.body;

        if (!name || !number || !email || !password || !gender || age === undefined) {
            return res
                .status(400)
                .send({ msg: "All fields are required", status: false });
        }

        if (typeof password !== "string" || !PASSWORD_REGEX.test(password)) {
            return res.status(400).send({
                msg: PASSWORD_POLICY_MESSAGE,
                status: false,
            });
        }

        const normalizedEmail = email.trim().toLowerCase();
        const existingUser = await userModel.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res
                .status(400)
                .send({ msg: "Email already registered", status: false });
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const newUser = await userModel.create({
            name,
            number,
            email: normalizedEmail,
            password: hashedPassword,
            gender,
            age,
            role: "user",
        });

        res.status(201).send({
            msg: "User registered successfully",
            status: true,
            user: {
                id: newUser._id,
                name: newUser.name,
                email: newUser.email,
                role: newUser.role,
            },
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).send({ msg: error.message, status: false });
        }
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Login User
router.post("/Login", async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res
                .status(400)
                .send({ msg: "Email and password are required", status: false });
        }

        const user = await userModel.findOne({ email: email.trim().toLowerCase() });
        if (!user) {
            return res.status(404).send({ msg: "User not found", status: false });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).send({ msg: "Invalid credentials", status: false });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        res.status(200).send({
            msg: "Login successful",
            status: true,
            token,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Forgot Password - send reset link via email
router.post("/forgot-password", async (req, res) => {
    try {
        const { email } = req.body;
        if (!email || typeof email !== "string" || !email.trim()) {
            return res
                .status(400)
                .send({ msg: "Email is required", status: false });
        }

        const genericSuccess = {
            msg: "If an account with that email exists, a password reset link has been sent.",
            status: true,
        };

        const normalizedEmail = email.trim().toLowerCase();
        const user = await userModel.findOne({ email: normalizedEmail });
        if (!user) {
            return res.status(200).send(genericSuccess);
        }

        const rawToken = crypto.randomBytes(32).toString("hex");
        user.resetPasswordTokenHash = hashResetToken(rawToken);
        user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
        await user.save();

        const frontendUrl = (
            process.env.FRONTEND_URL || "http://localhost:5173"
        ).replace(/\/+$/, "");
        const resetUrl = `${frontendUrl}/reset-password/${rawToken}`;

        try {
            await sendPasswordResetEmail(user.email, resetUrl);
        } catch (mailError) {
            user.resetPasswordTokenHash = undefined;
            user.resetPasswordExpires = undefined;
            await user.save();
            console.error("Failed to send password reset email:", mailError);
            return res.status(500).send({
                msg: "Unable to send reset email right now. Please try again later.",
                status: false,
            });
        }

        return res.status(200).send(genericSuccess);
    } catch (error) {
        console.error(error);
        return res
            .status(500)
            .send({ msg: "Internal server error", status: false });
    }
});

// Reset Password using token from email
router.post("/reset-password/:token", async (req, res) => {
    try {
        const { token } = req.params;
        const { password } = req.body;

        if (!token || typeof token !== "string") {
            return res
                .status(400)
                .send({ msg: "Invalid reset token", status: false });
        }

        if (typeof password !== "string" || !PASSWORD_REGEX.test(password)) {
            return res.status(400).send({
                msg: PASSWORD_POLICY_MESSAGE,
                status: false,
            });
        }

        const user = await userModel.findOne({
            resetPasswordTokenHash: hashResetToken(token),
            resetPasswordExpires: { $gt: new Date() },
        });

        if (!user) {
            return res.status(400).send({
                msg: "Password reset link is invalid or has expired",
                status: false,
            });
        }

        user.password = await bcrypt.hash(password, 10);
        user.resetPasswordTokenHash = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        return res.status(200).send({
            msg: "Password reset successful. Please log in with your new password.",
            status: true,
        });
    } catch (error) {
        console.error(error);
        return res
            .status(500)
            .send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;