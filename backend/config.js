const mongoose = require("mongoose");
const path = require("path");
const dns = require("dns");
require("dotenv").config({ path: path.join(__dirname, ".env") });

let cachedPromise = null;

function ensureSrvDnsFallback(uri) {
  if (!uri || !uri.startsWith("mongodb+srv://")) return;
  const servers = dns.getServers();
  if (
    servers.length === 0 ||
    servers.every((s) => s === "127.0.0.1" || s === "::1")
  ) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }
}

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!process.env.MONGO_URI) {
    throw new Error("Missing MONGO_URI environment variable");
  }

  ensureSrvDnsFallback(process.env.MONGO_URI);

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