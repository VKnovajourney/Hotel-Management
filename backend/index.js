const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const connectDB = require("./config");
const { securityHeaders, sanitizeRequest } = require("./middlewares/securityMiddleware");
const userRoute = require("./routes/userRoute");
const roomRoute = require("./routes/roomRoute");
const bookingRoute = require("./routes/bookingRoute");
const paymentRoute = require("./routes/paymentRoute");
const reviewRoute = require("./routes/reviewRoute");
const notificationRoute = require("./routes/notificationRoute");
const serviceRoute = require("./routes/serviceRoute");
const hotelRoute = require("./routes/hotelRoute");
const adminRoute = require("./routes/adminRoute");

const app = express();
const PORT = process.env.PORT || 8000;

const uploadsDir = process.env.VERCEL
    ? path.join("/tmp", "uploads")
    : path.join(__dirname, "uploads");
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

app.use(securityHeaders);
app.use(express.json({ limit: "2mb" }));
app.use(sanitizeRequest);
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
app.use("/payment", paymentRoute);
app.use("/review", reviewRoute);
app.use("/notification", notificationRoute);
app.use("/service", serviceRoute);
app.use("/hotel", hotelRoute);
app.use("/admin", adminRoute);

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