const jwt = require("jsonwebtoken");
const userModel = require("../models/userModel");

function getPrimaryAdminEmail() {
    return (process.env.PRIMARY_ADMIN_EMAIL || "sahu.vaishnavi200@gmail.com" || "yuvraj.nikhil.yashoda@hmail.com")
        .trim()
        .toLowerCase();
}

const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).send({ msg: "Unauthorized: missing token", status: false });
    }

    const token = authHeader.split(" ")[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // { id, role, email }
        next();
    } catch (error) {
        return res.status(401).send({ msg: "Unauthorized: invalid or expired token", status: false });
    }
};

const requireRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return res.status(403).send({
                msg: `Forbidden: requires role (${allowedRoles.join(" or ")})`,
                status: false,
            });
        }
        next();
    };
};

const requireAdmin = async (req, res, next) => {
    if (!req.user || req.user.role !== "admin") {
        return res.status(403).send({
            msg: "Forbidden: requires primary admin access",
            status: false,
        });
    }

    try {
        const primaryAdminEmail = getPrimaryAdminEmail();
        const dbUser = await userModel
            .findById(req.user.id)
            .select("email role isActive");
        if (
            !dbUser ||
            dbUser.isActive === false ||
            dbUser.role !== "admin" ||
            dbUser.email !== primaryAdminEmail
        ) {
            return res.status(403).send({
                msg: `Forbidden: only ${primaryAdminEmail} is authorized for admin actions`,
                status: false,
            });
        }
        next();
    } catch (error) {
        next(error);
    }
};

const requireStaff = requireRoles("staff", "admin");

module.exports = {
    verifyToken,
    requireAdmin,
    requirePrimaryAdmin: requireAdmin,
    requireStaff,
    requireRoles,
    getPrimaryAdminEmail,
};