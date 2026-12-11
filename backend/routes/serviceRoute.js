const express = require("express");
const mongoose = require("mongoose");
const ServiceRequest = require("../models/serviceRequestModel");
const { verifyToken, requireStaff } = require("../middlewares/authMiddleware");
const { createNotification } = require("../utils/notificationHelper");
const { logActivity } = require("../utils/auditLogger");

const router = express.Router();

// Create a guest service / housekeeping / support request
router.post("/", verifyToken, async (req, res) => {
    try {
        const { bookingId, roomId, category = "support", title, description, priority = "medium" } = req.body;
        if (!title || !description) {
            return res.status(400).send({ msg: "Title and description are required", status: false });
        }
        if (!["housekeeping", "room_service", "maintenance", "support"].includes(category)) {
            return res.status(400).send({ msg: "Invalid service category", status: false });
        }

        const request = await ServiceRequest.create({
            userId: req.user.id,
            bookingId: bookingId && mongoose.Types.ObjectId.isValid(bookingId) ? bookingId : undefined,
            roomId: roomId && mongoose.Types.ObjectId.isValid(roomId) ? roomId : undefined,
            category,
            title: String(title).trim(),
            description: String(description).trim(),
            priority: ["low", "medium", "high"].includes(priority) ? priority : "medium",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "SERVICE_REQUEST_CREATED",
            resourceType: "serviceRequest",
            resourceId: request._id,
            details: { category, priority: request.priority },
            req,
        });

        res.status(201).send({
            msg: "Service request submitted",
            status: true,
            request,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Guest: get my service requests
router.get("/my", verifyToken, async (req, res) => {
    try {
        const requests = await ServiceRequest.find({ userId: req.user.id })
            .populate("roomId", "roomNumber roomType")
            .populate("assignedStaffId", "name email")
            .sort({ createdAt: -1 });
        res.status(200).send(requests);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: get all service requests
router.get("/all", verifyToken, requireStaff, async (req, res) => {
    try {
        const { status, category } = req.query;
        const filter = {};
        if (status) filter.status = status;
        if (category) filter.category = category;

        const requests = await ServiceRequest.find(filter)
            .populate("userId", "name email number")
            .populate("roomId", "roomNumber roomType")
            .populate("assignedStaffId", "name email")
            .sort({ createdAt: -1 });
        res.status(200).send(requests);
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

// Staff/Admin: update status, assign staff, or add response notes
router.patch("/:id", verifyToken, requireStaff, async (req, res) => {
    try {
        const { id } = req.params;
        if (!mongoose.Types.ObjectId.isValid(id)) {
            return res.status(400).send({ msg: "Invalid service request id", status: false });
        }

        const request = await ServiceRequest.findById(id);
        if (!request) {
            return res.status(404).send({ msg: "Service request not found", status: false });
        }

        const { status, assignedStaffId, staffNotes } = req.body;
        if (status) {
            if (!["open", "in_progress", "resolved", "closed"].includes(status)) {
                return res.status(400).send({ msg: "Invalid status", status: false });
            }
            request.status = status;
            if (status === "resolved" || status === "closed") {
                request.resolvedAt = new Date();
            }
        }
        if (assignedStaffId && mongoose.Types.ObjectId.isValid(assignedStaffId)) {
            request.assignedStaffId = assignedStaffId;
        } else if (!request.assignedStaffId) {
            request.assignedStaffId = req.user.id;
        }
        if (staffNotes !== undefined) {
            request.staffNotes = String(staffNotes).trim();
        }

        await request.save();

        await createNotification({
            userId: request.userId,
            type: "service",
            title: `Service Request: ${request.status.replace("_", " ")}`,
            message: `${request.title}${request.staffNotes ? ` — ${request.staffNotes}` : ""}`,
            link: "/guest-dashboard",
        });

        await logActivity({
            actorId: req.user.id,
            actorRole: req.user.role,
            action: "SERVICE_REQUEST_UPDATED",
            resourceType: "serviceRequest",
            resourceId: request._id,
            details: { status: request.status },
            req,
        });

        const populated = await ServiceRequest.findById(request._id)
            .populate("userId", "name email number")
            .populate("roomId", "roomNumber roomType")
            .populate("assignedStaffId", "name email");

        res.status(200).send({
            msg: "Service request updated",
            status: true,
            request: populated,
        });
    } catch (error) {
        console.error(error);
        res.status(500).send({ msg: "Internal server error", status: false });
    }
});

module.exports = router;
