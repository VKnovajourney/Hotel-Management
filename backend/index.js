const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
require("dotenv").config();

const connectDB = require("./config");
const userRoute = require("./routes/userRoute");
const roomRoute = require("./routes/roomRoute");
const bookingRoute = require("./routes/bookingRoute");

const app = express();
const PORT = process.env.PORT || 8000;

const uploadsDir = process.env.VERCEL
    ? path.join("/tmp", "uploads")
    : path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use(express.json());
app.use(cors());
app.use("/uploads", express.static(uploadsDir));

app.get("/", (req, res) => {
    res.status(200).send({ msg: "HotelPro API is running", status: true });
});

app.use(async (req, res, next) => {
    if (!process.env.JWT_SECRET) {
        return res.status(500).send({
            msg: "Server misconfiguration: missing JWT_SECRET",
            status: false,
        });
    }
    try {
        await connectDB();
        next();
    } catch (err) {
        next(err);
    }
});

app.use("/user", userRoute);
app.use("/room", roomRoute);
app.use("/booking", bookingRoute);

// 404 handler
app.use((req, res) => {
    res.status(404).send({ msg: "Route not found", status: false });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error(err);
    if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
        return res.status(400).send({ msg: "Invalid JSON payload", status: false });
    }
    if (err.name === "MulterError") {
        return res.status(400).send({ msg: err.message, status: false });
    }
    const statusCode = err.statusCode || err.status || 500;
    res.status(statusCode).send({
        msg: err.message || "Internal server error",
        status: false,
    });
});

if (require.main === module) {
    if (!process.env.JWT_SECRET) {
        console.error("Missing JWT_SECRET environment variable");
        process.exit(1);
    }

    connectDB()
        .then(() => {
            app.listen(PORT, () => {
                console.log(`Server is running on http://localhost:${PORT}`);
            });
        })
        .catch((err) => {
            console.error("Server startup failed:", err);
            process.exit(1);
        });
}

module.exports = app;