const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const jwt = require("jsonwebtoken");

process.env.JWT_SECRET = process.env.JWT_SECRET || "hotelpro-test-jwt-secret";

// Stub ./config before requiring ../index so HTTP tests run offline without MongoDB Atlas
const configPath = require.resolve("../config");
require.cache[configPath] = {
    id: configPath,
    filename: configPath,
    loaded: true,
    exports: async () => ({ readyState: 1 }),
};

const app = require("../index");
const bookingModel = require("../models/bookingModel");
const roomModel = require("../models/roomModel");
const userModel = require("../models/userModel");

let server;
let baseUrl;

function signToken(role, id = "507f1f77bcf86cd799439011") {
    return jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: "1h" });
}

function makeFindByIdStub(mapById) {
    return (id) => {
        const doc = mapById[String(id)] || null;
        const p = Promise.resolve(doc);
        p.select = async () => doc;
        return p;
    };
}

test.before(async () => {
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
    if (server) {
        await new Promise((resolve) => server.close(resolve));
    }
});

test("GET / returns API status and defensive security headers", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    const body = await res.json();
    assert.equal(body.status, true);
    assert.match(body.msg, /HotelPro API/i);
});

test("GET /nonexistent returns 404 JSON", async () => {
    const res = await fetch(`${baseUrl}/does-not-exist`);
    assert.equal(res.status, 404);
    const body = await res.json();
    assert.equal(body.status, false);
});

test("Protected endpoints enforce JWT and primary admin (admin@example.com) access", async () => {
    const origFindById = userModel.findById;
    const primaryAdminId = "507f1f77bcf86cd799439011";
    const otherAdminId = "507f1f77bcf86cd799439022";
    const targetUserId = "507f1f77bcf86cd799439033";

    userModel.findById = makeFindByIdStub({
        [primaryAdminId]: {
            _id: primaryAdminId,
            email: "admin@example.com",
            role: "admin",
            isActive: true,
        },
        [otherAdminId]: {
            _id: otherAdminId,
            email: "other@example.com",
            role: "admin",
            isActive: true,
        },
        [targetUserId]: {
            _id: targetUserId,
            email: "guest@example.com",
            role: "user",
            isActive: true,
        },
    });

    try {
        // Missing token -> 401
        const noAuth = await fetch(`${baseUrl}/user/profile`);
        assert.equal(noAuth.status, 401);

        // Guest ("user") blocked from staff/admin routes -> 403
        const userToken = signToken("user");
        const userBookings = await fetch(`${baseUrl}/booking/allbookings`, {
            headers: { Authorization: `Bearer ${userToken}` },
        });
        assert.equal(userBookings.status, 403);

        // Staff blocked from admin-only health/staff-create routes -> 403
        const staffToken = signToken("staff");
        const staffHealth = await fetch(`${baseUrl}/admin/health`, {
            headers: { Authorization: `Bearer ${staffToken}` },
        });
        assert.equal(staffHealth.status, 403);

        // Non-primary admin email blocked even with admin role -> 403
        const otherAdminToken = signToken("admin", otherAdminId);
        const otherAdminHealth = await fetch(`${baseUrl}/admin/health`, {
            headers: { Authorization: `Bearer ${otherAdminToken}` },
        });
        assert.equal(otherAdminHealth.status, 403);

        const otherStaffCreate = await fetch(`${baseUrl}/user/staff`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${otherAdminToken}`,
            },
            body: JSON.stringify({}),
        });
        assert.equal(otherStaffCreate.status, 403);

        // Primary admin (admin@example.com) allowed on /admin/health -> 200
        const adminToken = signToken("admin", primaryAdminId);
        const adminHealth = await fetch(`${baseUrl}/admin/health`, {
            headers: { Authorization: `Bearer ${adminToken}` },
        });
        assert.equal(adminHealth.status, 200);
        const healthJson = await adminHealth.json();
        assert.equal(healthJson.status, true);
        assert.equal(typeof healthJson.uptimeSeconds, "number");

        // Primary admin cannot promote another email to admin -> 403
        const promoteOther = await fetch(`${baseUrl}/user/${targetUserId}/role`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${adminToken}`,
            },
            body: JSON.stringify({ role: "admin" }),
        });
        assert.equal(promoteOther.status, 403);
    } finally {
        userModel.findById = origFindById;
    }
});

test("Staff role can access /booking/allbookings", async () => {
    const origFind = bookingModel.find;
    bookingModel.find = () => ({
        populate() {
            return this;
        },
        sort: async () => [{ _id: "b1", status: "booked" }],
    });

    try {
        const staffToken = signToken("staff");
        const res = await fetch(`${baseUrl}/booking/allbookings`, {
            headers: { Authorization: `Bearer ${staffToken}` },
        });
        assert.equal(res.status, 200);
        const data = await res.json();
        assert.equal(Array.isArray(data), true);
        assert.equal(data[0]._id, "b1");
    } finally {
        bookingModel.find = origFind;
    }
});

test("POST /user/SignUp validates required fields and password strength", async () => {
    const missingRes = await fetch(`${baseUrl}/user/SignUp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "a@b.com" }),
    });
    assert.equal(missingRes.status, 400);

    const weakRes = await fetch(`${baseUrl}/user/SignUp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: "Guest",
            number: "1234567890",
            email: "guest@example.com",
            password: "weak",
            gender: "Male",
            age: 25,
        }),
    });
    assert.equal(weakRes.status, 400);
    const weakJson = await weakRes.json();
    assert.match(weakJson.msg, /at least 8 characters/i);
});

test("POST /booking/bookroom rejects reversed date ranges", async () => {
    const origFindById = roomModel.findById;
    roomModel.findById = async () => ({
        _id: "507f1f77bcf86cd799439012",
        roomNumber: "101",
        price: 150,
        maxCount: 2,
        isAvailable: true,
        seasonalPricing: [],
    });

    try {
        const userToken = signToken("user");
        const res = await fetch(`${baseUrl}/booking/bookroom`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${userToken}`,
            },
            body: JSON.stringify({
                roomId: "507f1f77bcf86cd799439012",
                fromDate: "2026-08-10",
                toDate: "2026-08-08",
            }),
        });
        assert.equal(res.status, 400);
        const body = await res.json();
        assert.match(body.msg, /after check-in/i);
    } finally {
        roomModel.findById = origFindById;
    }
});

test("POST /payment/checkout and POST /review validate inputs", async () => {
    const userToken = signToken("user");

    const badPay = await fetch(`${baseUrl}/payment/checkout`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({ bookingId: "invalid-id" }),
    });
    assert.equal(badPay.status, 400);

    const badReview = await fetch(`${baseUrl}/review`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({
            roomId: "507f1f77bcf86cd799439012",
            rating: 6,
            comment: "Too high rating",
        }),
    });
    assert.equal(badReview.status, 400);
});

test("Staff and Admin can access room/category management while Guests cannot", async () => {
    const userToken = signToken("user");
    const staffToken = signToken("staff");

    const userAddRoom = await fetch(`${baseUrl}/room/addroom`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${userToken}`,
        },
        body: JSON.stringify({}),
    });
    assert.equal(userAddRoom.status, 403);

    // Staff passes RBAC on /room/addroom (returns 400 validation error on empty payload, not 403)
    const staffAddRoom = await fetch(`${baseUrl}/room/addroom`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({}),
    });
    assert.equal(staffAddRoom.status, 400);

    // Staff passes RBAC on /hotel/categories (returns 400 validation error on empty payload, not 403)
    const staffAddCat = await fetch(`${baseUrl}/hotel/categories`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${staffToken}`,
        },
        body: JSON.stringify({}),
    });
    assert.equal(staffAddCat.status, 400);
});
