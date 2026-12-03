const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");

const router = express.Router();

// Register User
router.post("/SignUp", async (req, res) => {
    try {
        const { name, number, email, password, gender, age } = req.body;

        if (!name || !number || !email || !password || !gender || age === undefined) {
            return res
                .status(400)
                .send({ msg: "All fields are required", status: false });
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

module.exports = router;