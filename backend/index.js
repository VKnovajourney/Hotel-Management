const express = require("express");
const cors = require("cors");
require("dotenv").config();

const connectDB = require("./config");
const userRoute = require("./routes/userRoute");
const roomRoute = require("./routes/roomRoute");

const app = express();
const PORT = process.env.PORT || 8000;

app.use(express.json());
app.use(cors());

app.use("/user", userRoute);
app.use("/room", roomRoute);

connectDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
});