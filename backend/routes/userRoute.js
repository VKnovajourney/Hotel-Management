const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");

const router = express.Router();

// Register User
router.post("/SignUp", async (req, res) => {
    try {
        const { name, number, email, password, gender, age, role } = req.body;

        const existingUser = await userModel.findOne({ email });
        if (existingUser) {
            return res
                .status(400)
                .send({ msg: "Email already registered", status: false });
        }

        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        const newUser = await userModel.create({
            name,
            number,
            email,
            password: hashedPassword,
            gender,
            age,
            role: role || "user",
        });

        res.status(200).send({ msg: "User registered successfully", user: newUser });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error" });
    }
});

// Login User
router.post("/Login", async (req, res) => {
    try {
        const { email, password } = req.body;

        const user = await userModel.findOne({ email });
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
        res.status(500).send({ msg: "Internal server error" });
    }
});

module.exports = router;