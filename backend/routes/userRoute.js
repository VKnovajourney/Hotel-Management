const express = require("express");
const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const userModel = require("../models/userModel");
const StaffProfile = require("../models/staffProfileModel");
const {
    verifyToken,
    requireAdmin,
    getPrimaryAdminEmail,
} = require("../middlewares/authMiddleware");
const { createRateLimiter } = require("../middlewares/securityMiddleware");
const { logActivity } = require("../utils/auditLogger");
const { createNotification } = require("../utils/notificationHelper");
const {
    sendPasswordResetEmail,
    sendVerificationEmail,
} = require("../utils/mailer");

const router = express.Router();

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 60,
    message: "Too many authentication attempts. Please try again later.",
});

const PASSWORD_REGEX =
    /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,}$/;
const PASSWORD_POLICY_MESSAGE =
    "Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character";
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000;

function hashToken(rawToken) {
    return crypto.createHash("sha256").update(rawToken).digest("hex");
}

function formatUserResponse(user) {
    return {
        id: user._id,
        name: user.name,
        email: user.email,
        number: user.number,
        gender: user.gender,
        age: user.age,
        role: user.role,
        isActive: user.isActive !== false,
        isEmailVerified: Boolean(user.isEmailVerified),
        preferences: user.preferences || { theme: "light", emailNotifications: true },
    };
}

// Register User
router.post("/SignUp", authLimiter, async (req, res) => {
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
        const rawVerifyToken = crypto.randomBytes(32).toString("hex");

        const newUser = await userModel.create({
            name: String(name).trim(),
            number: String(number).trim(),
            email: normalizedEmail,
            password: hashedPassword,
            gender,
            age: Number(age),
            role: "user",
            emailVerificationTokenHash: hashToken(rawVerifyToken),
            emailVerificationExpires: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
        });

        const frontendUrl = (
            process.env.FRONTEND_URL || "http://localhost:5173"
        ).replace(/\/+$/, "");
        await sendVerificationEmail(
            newUser.email,
            `${frontendUrl}/verify-email/${rawVerifyToken}`
        ).catch(() => {});

        await createNotification({
            userId: newUser._id,
            type: "system",
            title: "Welcome to HotelPro",
            message: "Your guest account is ready. Browse rooms and manage your stays anytime.",
            link: "/user",
        });

        await logActivity({
            actorId: newUser._id,
            actorRole: newUser.role,
            action: "USER_SIGNUP",
            resourceType: "user",
            resourceId: newUser._id,
            details: { email: newUser.email },
            req,
        });

        res.status(201).send({
            msg: "User registered successfully",
            status: true,
            user: formatUserResponse(newUser),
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
router.post("/Login", authLimiter, async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res
                .status(400)
                .send({ msg: "Email and password are required", status: false });
        }

        const user = await userModel.findOne({ email: String(email).trim().toLowerCase() });
        if (!user) {
            return res.status(404).send({ msg: "User not found", status: false });
        }

        if (user.isActive === false) {
            await logActivity({
                actorId: user._id,
                actorRole: user.role,
                action: "USER_LOGIN_BLOCKED",
                resourceType: "user",
                resourceId: user._id,
                status: "failure",
                details: { reason: "Account deactivated" },
                req,
            });
            return res.status(403).send({
                msg: "This account has been deactivated. Contact an administrator.",
                status: false,
            });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            await logActivity({
                actorId: user._id,
                actorRole: user.role,
                action: "USER_LOGIN_FAILED",
                resourceType: "user",
                resourceId: user._id,
                status: "failure",
                req,
            });
            return res.status(401).send({ msg: "Invalid credentials", status: false });
        }

        const token = jwt.sign(
            { id: user._id, role: user.role, email: user.email },
            process.env.JWT_SECRET,
            { expiresIn: "1d" }
        );

        await logActivity({
            actorId: user._id,
            actorRole: user.role,
            action: "USER_LOGIN",
            resourceType: "user",
            resourceId: user._id,
            req,
        });

        res.status(200).send({
            msg: "Login successful",
            status: true,
            token,
            user: formatUserResponse(user),
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Get current user profile
router.get("/profile", verifyToken, async (req, res) => {
    try {
        const user = await userModel.findById(req.user.id).select("-password");
        if (!user) {
            return res.status(404).send({ msg: "User not found", status: false });
        }
        res.status(200).send({ status: true, user: formatUserResponse(user) });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Update current user profile
router.patch("/profile", verifyToken, async (req, res) => {
    try {
        const user = await userModel.findById(req.user.id);
        if (!user) {
            return res.status(404).send({ msg: "User not found", status: false });
        }

        const { name, number, gender, age, preferences } = req.body;
        if (name !== undefined && String(name).trim()) {
            user.name = String(name).trim();
        }
        if (number !== undefined && String(number).trim()) {
            user.number = String(number).trim();
        }
        if (gender !== undefined && String(gender).trim()) {
            user.gender = String(gender).trim();
        }
        if (age !== undefined) {
            const parsedAge = Number(age);
            if (Number.isNaN(parsedAge) || parsedAge < 18) {
                return res.status(400).send({ msg: "Age must be at least 18", status: false });
            }
            user.age = parsedAge;
        }
        if (preferences && typeof preferences === "object") {
            user.preferences = {
                theme: preferences.theme === "dark" ? "dark" : "light",
                emailNotifications:
                    preferences.emailNotifications !== undefined
                        ? Boolean(preferences.emailNotifications)
                        : user.preferences?.emailNotifications ?? true,
            };
        }

        await user.save();
        await logActivity({
            actorId: user._id,
            actorRole: user.role,
            action: "PROFILE_UPDATED",
            resourceType: "user",
            resourceId: user._id,
            req,
        });

        res.status(200).send({
            msg: "Profile updated successfully",
            status: true,
            user: formatUserResponse(user),
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Change password while logged in
router.patch("/change-password", verifyToken, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).send({
                msg: "Current password and new password are required",
                status: false,
            });
        }
        if (typeof newPassword !== "string" || !PASSWORD_REGEX.test(newPassword)) {
            return res.status(400).send({ msg: PASSWORD_POLICY_MESSAGE, status: false });
        }

        const user = await userModel.findById(req.user.id);
        if (!user) {
            return res.status(404).send({ msg: "User not found", status: false });
        }

        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(401).send({ msg: "Current password is incorrect", status: false });
        }

        user.password = await bcrypt.hash(newPassword, 10);
        await user.save();

        await logActivity({
            actorId: user._id,
            actorRole: user.role,
            action: "PASSWORD_CHANGED",
            resourceType: "user",
            resourceId: user._id,
            req,
        });

        res.status(200).send({ msg: "Password updated successfully", status: true });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Send email verification link
router.post("/send-verification", verifyToken, async (req, res) => {
    try {
        const user = await userModel.findById(req.user.id);
        if (!user) {
            return res.status(404).send({ msg: "User not found", status: false });
        }
        if (user.isEmailVerified) {
            return res.status(200).send({ msg: "Email is already verified", status: true });
        }

        const rawToken = crypto.randomBytes(32).toString("hex");
        user.emailVerificationTokenHash = hashToken(rawToken);
        user.emailVerificationExpires = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);
        await user.save();

        const frontendUrl = (
            process.env.FRONTEND_URL || "http://localhost:5173"
        ).replace(/\/+$/, "");
        const result = await sendVerificationEmail(
            user.email,
            `${frontendUrl}/verify-email/${rawToken}`
        );

        res.status(200).send({
            msg: result?.skipped
                ? "Verification token generated (SMTP not configured in this environment)."
                : "Verification email sent.",
            status: true,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Verify email token
router.get("/verify-email/:token", async (req, res) => {
    try {
        const { token } = req.params;
        if (!token) {
            return res.status(400).send({ msg: "Invalid verification token", status: false });
        }

        const user = await userModel.findOne({
            emailVerificationTokenHash: hashToken(token),
            emailVerificationExpires: { $gt: new Date() },
        });
        if (!user) {
            return res.status(400).send({
                msg: "Verification link is invalid or expired",
                status: false,
            });
        }

        user.isEmailVerified = true;
        user.emailVerificationTokenHash = undefined;
        user.emailVerificationExpires = undefined;
        await user.save();

        res.status(200).send({ msg: "Email verified successfully", status: true });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: list all users
router.get("/all", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { role, search } = req.query;
        const filter = {};
        if (role && ["user", "staff", "admin"].includes(role)) {
            filter.role = role;
        }
        if (search && String(search).trim()) {
            const regex = new RegExp(String(search).trim(), "i");
            filter.$or = [{ name: regex }, { email: regex }, { number: regex }];
        }

        const users = await userModel
            .find(filter)
            .select("-password -resetPasswordTokenHash -emailVerificationTokenHash")
            .sort({ createdAt: -1 });
        res.status(200).send(users);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: create a staff account directly
router.post("/staff", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { name, number, email, password, gender, age, department, position, shift } = req.body;
        if (!name || !number || !email || !password || !gender || age === undefined) {
            return res.status(400).send({ msg: "All user fields are required", status: false });
        }
        if (typeof password !== "string" || !PASSWORD_REGEX.test(password)) {
            return res.status(400).send({ msg: PASSWORD_POLICY_MESSAGE, status: false });
        }

        const normalizedEmail = String(email).trim().toLowerCase();
        const existing = await userModel.findOne({ email: normalizedEmail });
        if (existing) {
            return res.status(409).send({ msg: "Email already registered", status: false });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        const staffUser = await userModel.create({
            name: String(name).trim(),
            number: String(number).trim(),
            email: normalizedEmail,
            password: hashedPassword,
            gender,
            age: Number(age),
            role: "staff",
            isEmailVerified: true,
        });

        const staffProfile = await StaffProfile.create({
            userId: staffUser._id,
            department: department || "front_desk",
            position: position || "Hotel Staff",
            shift: shift || "morning",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "STAFF_CREATED",
            resourceType: "user",
            resourceId: staffUser._id,
            details: { email: staffUser.email, department: staffProfile.department },
            req,
        });

        res.status(201).send({
            msg: "Staff account created successfully",
            status: true,
            user: formatUserResponse(staffUser),
            staffProfile,
        });
    } catch (error) {
        if (error.name === "ValidationError") {
            return res.status(400).send({ msg: error.message, status: false });
        }
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: update user role
router.patch("/:id/role", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { role } = req.body;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid user id", status: false });
        }
        if (!["user", "staff", "admin"].includes(role)) {
            return res.status(400).send({ msg: "Invalid role", status: false });
        }

        const user = await userModel.findById(id);
        if (!user) {
            return res.status(404).send({ msg: "User not found", status: false });
        }

        const primaryAdminEmail = getPrimaryAdminEmail();
        if (user.email === primaryAdminEmail && role !== "admin") {
            return res.status(400).send({
                msg: `Primary admin (${primaryAdminEmail}) role cannot be changed`,
                status: false,
            });
        }
        if (role === "admin" && user.email !== primaryAdminEmail) {
            return res.status(403).send({
                msg: `Only ${primaryAdminEmail} is allowed to hold the admin role`,
                status: false,
            });
        }

        const previousRole = user.role;
        user.role = role;
        await user.save();

        if (role === "staff") {
            await StaffProfile.findOneAndUpdate(
                { userId: user._id },
                { $setOnInsert: { userId: user._id, department: "front_desk", position: "Staff Member" } },
                { upsert: true, new: true }
            );
        }

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "USER_ROLE_UPDATED",
            resourceType: "user",
            resourceId: user._id,
            details: { previousRole, newRole: role },
            req,
        });

        res.status(200).send({
            msg: "User role updated successfully",
            status: true,
            user: formatUserResponse(user),
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Admin: activate/deactivate user account
router.patch("/:id/status", verifyToken, requireAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { isActive } = req.body;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid user id", status: false });
        }
        if (String(id) === String(req.user.id) && isActive === false) {
            return res.status(400).send({ msg: "Cannot deactivate your own admin account", status: false });
        }

        const userToCheck = await userModel.findById(id).select("email");
        if (!userToCheck) {
            return res.status(404).send({ msg: "User not found", status: false });
        }
        if (userToCheck.email === getPrimaryAdminEmail() && isActive === false) {
            return res.status(400).send({
                msg: "Primary admin account cannot be deactivated",
                status: false,
            });
        }

        const user = await userModel.findByIdAndUpdate(
            id,
            { isActive: Boolean(isActive) },
            { new: true }
        );

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: user.isActive ? "USER_ACTIVATED" : "USER_DEACTIVATED",
            resourceType: "user",
            resourceId: user._id,
            req,
        });

        res.status(200).send({
            msg: `Account ${user.isActive ? "activated" : "deactivated"}`,
            status: true,
            user: formatUserResponse(user),
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Forgot Password - send reset link via email
router.post("/forgot-password", authLimiter, async (req, res) => {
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
        user.resetPasswordTokenHash = hashToken(rawToken);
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
            resetPasswordTokenHash: hashToken(token),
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

        await logActivity({
            actorId: user._id,
            actorRole: user.role,
            action: "PASSWORD_RESET",
            resourceType: "user",
            resourceId: user._id,
            req,
        });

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