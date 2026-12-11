const test = require("node:test");
const assert = require("node:assert/strict");

const { calculateStayPricing } = require("../utils/pricingHelper");
const {
    sanitizeObject,
    securityHeaders,
    createRateLimiter,
} = require("../middlewares/securityMiddleware");

test("calculateStayPricing computes base nightly pricing correctly", () => {
    const room = { price: 150, seasonalPricing: [] };
    const res = calculateStayPricing(room, "2026-06-01", "2026-06-04");
    assert.equal(res.totalDays, 3);
    assert.equal(res.totalAmount, 450);
    assert.deepEqual(res.seasonalLabels, []);
});

test("calculateStayPricing applies seasonal pricing per overlapping night", () => {
    const room = {
        price: 100,
        seasonalPricing: [
            {
                label: "Summer Peak",
                startDate: "2026-07-02",
                endDate: "2026-07-04",
                pricePerNight: 200,
            },
        ],
    };
    // Nights: Jul 1 ($100), Jul 2 ($200), Jul 3 ($200) -> 3 nights = $500
    const res = calculateStayPricing(room, "2026-07-01", "2026-07-04");
    assert.equal(res.totalDays, 3);
    assert.equal(res.totalAmount, 500);
    assert.deepEqual(res.seasonalLabels, ["Summer Peak"]);
});

test("calculateStayPricing rejects invalid or reversed date ranges", () => {
    const room = { price: 120 };
    assert.ok(calculateStayPricing(room, "2026-06-05", "2026-06-05").error);
    assert.ok(calculateStayPricing(room, "2026-06-06", "2026-06-05").error);
    assert.ok(calculateStayPricing(room, "not-a-date", "2026-06-05").error);
});

test("sanitizeObject strips MongoDB operator and dotted keys recursively", () => {
    const dirty = {
        email: "guest@example.com",
        $ne: "hack",
        nested: {
            $gt: "",
            "profile.role": "admin",
            safe: "ok",
        },
        items: [{ $where: "1==1", label: "valid" }],
    };

    const clean = sanitizeObject(dirty);
    assert.equal(clean.email, "guest@example.com");
    assert.equal("$ne" in clean, false);
    assert.equal("$gt" in clean.nested, false);
    assert.equal("profile.role" in clean.nested, false);
    assert.equal(clean.nested.safe, "ok");
    assert.equal("$where" in clean.items[0], false);
    assert.equal(clean.items[0].label, "valid");
});

test("securityHeaders sets defensive headers and removes X-Powered-By", () => {
    const headers = {};
    const removed = [];
    const res = {
        setHeader: (k, v) => {
            headers[k] = v;
        },
        removeHeader: (k) => {
            removed.push(k);
        },
    };
    let nextCalled = false;
    securityHeaders({}, res, () => {
        nextCalled = true;
    });

    assert.equal(nextCalled, true);
    assert.equal(headers["X-Content-Type-Options"], "nosniff");
    assert.equal(headers["X-Frame-Options"], "DENY");
    assert.ok(removed.includes("X-Powered-By"));
});

test("createRateLimiter blocks requests exceeding max within window", () => {
    const limiter = createRateLimiter({ windowMs: 60_000, max: 2 });
    const req = { ip: "127.0.0.1", baseUrl: "/user", path: "/Login" };
    let statusCode = 200;
    let body = null;
    const res = {
        setHeader: () => {},
        status: (code) => {
            statusCode = code;
            return {
                send: (payload) => {
                    body = payload;
                },
            };
        },
    };

    let passes = 0;
    limiter(req, res, () => {
        passes += 1;
    });
    limiter(req, res, () => {
        passes += 1;
    });
    limiter(req, res, () => {
        passes += 1;
    });

    assert.equal(passes, 2);
    assert.equal(statusCode, 429);
    assert.equal(body.status, false);
});
