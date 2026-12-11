const fs = require("fs");
const path = require("path");
const { put } = require("@vercel/blob");

function getUploadsDir() {
    return process.env.VERCEL
        ? path.join("/tmp", "uploads")
        : path.join(__dirname, "..", "uploads");
}

function buildSafeFilename(originalname = "room.jpg") {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(originalname).toLowerCase() || ".jpg";
    return `room-${uniqueSuffix}${ext}`;
}

/**
 * Persists uploaded room images to Vercel Blob when BLOB_READ_WRITE_TOKEN is set,
 * otherwise writes to local uploads directory for development.
 */
async function storeRoomImages(files = [], req = null) {
    if (!Array.isArray(files) || files.length === 0) {
        return [];
    }

    const hasBlobToken = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
    const uploadsDir = getUploadsDir();
    if (!hasBlobToken && !fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
    }

    const urls = [];
    for (const file of files) {
        const filename = buildSafeFilename(file.originalname);
        if (hasBlobToken) {
            const blob = await put(`rooms/${filename}`, file.buffer, {
                access: "public",
                contentType: file.mimetype || "image/jpeg",
            });
            urls.push(blob.url);
        } else {
            const targetPath = path.join(uploadsDir, filename);
            await fs.promises.writeFile(targetPath, file.buffer);
            const baseUrl = req
                ? `${req.protocol}://${req.get("host")}`
                : "";
            urls.push(`${baseUrl}/uploads/${filename}`);
        }
    }

    return urls;
}

module.exports = { storeRoomImages, getUploadsDir };
