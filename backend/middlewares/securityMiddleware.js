const rateBuckets = new Map();

/**
 * Sets baseline HTTP security headers without external dependencies.
 */
function securityHeaders(req, res, next) {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("X-XSS-Protection", "0");
    res.removeHeader("X-Powered-By");
    next();
}

/**
 * Recursively removes MongoDB operator keys ($...) and dotted keys to mitigate NoSQL injection.
 */
function sanitizeObject(value) {
    if (Array.isArray(value)) {
        return value.map(sanitizeObject);
    }
    if (value && typeof value === "object" && !(value instanceof Date)) {
        const clean = {};
        for (const [key, val] of Object.entries(value)) {
            if (key.startsWith("$") || key.includes(".")) {
                continue;
            }
            clean[key] = sanitizeObject(val);
        }
        return clean;
    }
    return value;
}

function sanitizeRequest(req, res, next) {
    if (req.body && typeof req.body === "object") {
        req.body = sanitizeObject(req.body);
    }
    if (req.params && typeof req.params === "object") {
        for (const key of Object.keys(req.params)) {
            if (typeof req.params[key] === "string") {
                req.params[key] = req.params[key].replace(/\0/g, "");
            }
        }
    }
    if (req.query && typeof req.query === "object") {
        for (const key of Object.keys(req.query)) {
            if (key.startsWith("$") || key.includes(".")) {
                delete req.query[key];
            }
        }
    }
    next();
}

/**
 * Lightweight sliding-window rate limiter factory for sensitive endpoints.
 */
function createRateLimiter({ windowMs = 15 * 60 * 1000, max = 50, message = "Too many requests, please try again later" } = {}) {
    return (req, res, next) => {
        const key = `${req.ip || "unknown"}:${req.baseUrl}${req.path}`;
        const now = Date.now();
        const entry = rateBuckets.get(key);

        if (!entry || now > entry.resetAt) {
            rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
            return next();
        }

        if (entry.count >= max) {
            const retryAfterSec = Math.ceil((entry.resetAt - now) / 1000);
            res.setHeader("Retry-After", String(Math.max(retryAfterSec, 1)));
            return res.status(429).send({ msg: message, status: false });
        }

        entry.count += 1;
        return next();
    };
}

module.exports = {
    securityHeaders,
    sanitizeObject,
    sanitizeRequest,
    createRateLimiter,
};
