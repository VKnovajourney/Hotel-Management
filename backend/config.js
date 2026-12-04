const mongoose = require("mongoose");
require("dotenv").config();

let cachedPromise = null;

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!process.env.MONGO_URI) {
    throw new Error("Missing MONGO_URI environment variable");
  }

  if (!cachedPromise) {
    cachedPromise = mongoose
      .connect(process.env.MONGO_URI)
      .then((conn) => {
        console.log("Connected to MongoDB successfully!");
        return conn;
      })
      .catch((error) => {
        cachedPromise = null;
        console.error("MongoDB connection failed:", error.message);
        throw error;
      });
  }

  return cachedPromise;
};

module.exports = connectDB;