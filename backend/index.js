const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config");
const userRoute = require("./routes/userRoute");
const roomRoute = require("./routes/roomRoute");

const app = express();
const PORT = process.env.PORT || 8000;

// Middleware (express.json() and express.urlencoded() handle body parsing natively)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

// Connect to MongoDB
connectDB();

// Routes
app.use("/user", userRoute);
app.use("/room", roomRoute);

app.listen(PORT, () => {
    console.log(`Server is running on localhost:${PORT}`);
});