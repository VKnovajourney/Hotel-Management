const jwt = require("jsonwebtoken");

const verifyToken = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).send({ msg: "Unauthorized: missing token", status: false });
    }

    const token = authHeader.split(" ")[1];
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded; // { id, role }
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

const requireAdmin = requireRoles("admin");
const requireStaff = requireRoles("staff", "admin");

module.exports = { verifyToken, requireAdmin, requireStaff, requireRoles };