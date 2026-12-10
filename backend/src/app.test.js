import test from "node:test";
import assert from "node:assert/strict";
import { once } from "node:events";
import app from "./app.js";

async function createServer(t) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

test("health endpoint responds without a database connection", async (t) => {
  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { status: "ok", service: "servehub-api" });
});

test("CORS allows production, local, and ServeHub Vercel preview origins", async (t) => {
  const baseUrl = await createServer(t);

  for (const origin of [
    "https://servehub-dusky.vercel.app",
    "http://localhost:5173",
    "https://servehub-bozazz503-amol-rathods-projects-bb1b402c.vercel.app"
  ]) {
    const response = await fetch(`${baseUrl}/api/health`, { headers: { Origin: origin } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), origin);
    assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  }
});

test("CORS preflight allows API methods and authorization headers", async (t) => {
  const baseUrl = await createServer(t);
  const origin = "https://servehub-bozazz503-amol-rathods-projects-bb1b402c.vercel.app";
  const response = await fetch(`${baseUrl}/api/providers/me`, {
    method: "OPTIONS",
    headers: {
      Origin: origin,
      "Access-Control-Request-Method": "PATCH",
      "Access-Control-Request-Headers": "authorization,content-type"
    }
  });

  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), origin);
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  assert.deepEqual(
    response.headers.get("access-control-allow-methods").split(",").map((method) => method.trim()),
    ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
  );
  assert.deepEqual(
    response.headers.get("access-control-allow-headers").toLowerCase().split(",").map((header) => header.trim()).sort(),
    ["authorization", "content-type"]
  );
});

test("CORS does not grant access to unlisted browser origins", async (t) => {
  const baseUrl = await createServer(t);

  for (const origin of [
    "https://untrusted.example",
    "https://servehub-preview-other-team.vercel.app"
  ]) {
    const response = await fetch(`${baseUrl}/api/health`, { headers: { Origin: origin } });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("access-control-allow-origin"), null);
  }
});

test("protected customer, provider, admin, and notification routes reject requests without a JWT", async (t) => {
  const baseUrl = await createServer(t);
  const [customerResponse, completionResponse, issueResponse, reviewResponse, providerResponse, adminResponse, notificationsResponse] = await Promise.all([
    fetch(`${baseUrl}/api/customer/bookings`),
    fetch(`${baseUrl}/api/customer/bookings/507f1f77bcf86cd799439011/confirm-completion`, { method: "PATCH" }),
    fetch(`${baseUrl}/api/customer/bookings/507f1f77bcf86cd799439011/report-issue`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ remarks: "Example issue" })
    }),
    fetch(`${baseUrl}/api/customer/bookings/507f1f77bcf86cd799439011/review`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ rating: 5, review: "Great service" })
    }),
    fetch(`${baseUrl}/api/providers/me`),
    fetch(`${baseUrl}/api/admin/dashboard/stats`),
    fetch(`${baseUrl}/api/notifications`)
  ]);
  assert.equal(customerResponse.status, 401);
  assert.equal(completionResponse.status, 401);
  assert.equal(issueResponse.status, 401);
  assert.equal(reviewResponse.status, 401);
  assert.equal(providerResponse.status, 401);
  assert.equal(adminResponse.status, 401);
  assert.equal(notificationsResponse.status, 401);
});

test("provider registration requires a phone number before account creation", async (t) => {
  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Jordan Lee",
      email: "jordan@example.com",
      password: "ReplaceWith8CharsOrMore"
    })
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.ok(body.errors.some((error) => error.field === "phone"));
});

test("customer registration requires a phone number before account creation", async (t) => {
  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/auth/register/customer`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Jordan Lee",
      email: "jordan@example.com",
      password: "ReplaceWith8CharsOrMore"
    })
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.ok(body.errors.some((error) => error.field === "phone"));
});

test("Google authentication validates credentials and only allows customer or provider roles", async (t) => {
  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/auth/google`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ credential: "short", role: "admin" })
  });
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.ok(body.errors.some((error) => error.field === "credential"));
  assert.ok(body.errors.some((error) => error.field === "role"));
});


test("only admins can resolve a disputed booking, with a private note and two notifications", async (t) => {
  const { default: mongoose } = await import("mongoose");
  const { default: jwt } = await import("jsonwebtoken");
  const { default: Booking } = await import("./models/Booking.js");
  const { default: Notification } = await import("./models/Notification.js");
  const { default: Provider } = await import("./models/Provider.js");
  const { default: User } = await import("./models/User.js");
  const { serializeBooking } = await import("./services/bookingService.js");
  const id = "507f1f77bcf86cd799439011";
  const adminId = "507f1f77bcf86cd799439012";
  const customerId = "507f1f77bcf86cd799439013";
  const providerUserId = "507f1f77bcf86cd799439014";
  const secret = "dispute-route-test-only-signing-secret";
  const previousSecret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  t.after(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });

  const booking = {
    _id: id, bookingCode: "SH-TEST", status: "Disputed", statusHistory: [],
    issueRemarks: "Service issue", customerId, providerId: "507f1f77bcf86cd799439015",
    save: async () => {}
  };
  const populated = () => ({
    ...booking,
    customerId: { _id: customerId, name: "Test Customer" },
    providerId: { _id: booking.providerId, userId: { _id: providerUserId, name: "Test Provider" } }
  });
  const session = { withTransaction: async (callback) => callback(), endSession: async () => {} };
  t.mock.method(mongoose, "startSession", async () => session);
  t.mock.method(User, "findById", async (id) => ({ _id: id, role: id === adminId ? "admin" : "customer" }));
  t.mock.method(Booking, "findOne", () => ({ session: async () => booking }));
  t.mock.method(Booking, "findById", () => {
    const query = { populate: () => query, session: async () => populated() };
    return query;
  });
  t.mock.method(Provider, "findById", () => ({ select: () => ({ session: async () => ({ userId: providerUserId }) }) }));
  const notifications = t.mock.method(Notification, "insertMany", async () => {});
  const baseUrl = await createServer(t);
  const resolve = (actor, note) => fetch(baseUrl + "/api/admin/bookings/" + id + "/resolve-dispute", {
    method: "PATCH",
    headers: {
      Authorization: "Bearer " + jwt.sign({ sub: actor }, secret),
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ note })
  });

  assert.equal((await resolve(customerId, "Do not allow")).status, 403);
  assert.equal((await resolve(adminId, { invalid: "shape" })).status, 400);
  assert.equal((await resolve(adminId, "  ")).status, 400);
  assert.equal((await resolve(adminId, "x".repeat(501))).status, 400);
  assert.equal(booking.status, "Disputed");

  const response = await resolve(adminId, "  Reviewed and closed.  ");
  assert.equal(response.status, 200);
  const result = (await response.json()).booking;
  assert.equal(result.status, "Resolved");
  assert.equal(result.issueRemarks, "Service issue");
  assert.equal(result.statusHistory[0].actor, "Administrator");
  assert.equal(result.statusHistory[0].note, "Reviewed and closed.");
  assert.equal(booking.statusHistory[0].actorId, adminId);
  assert.equal((await serializeBooking(populated(), "customer")).statusHistory[0].note, "");
  assert.equal((await serializeBooking(populated(), "provider")).statusHistory[0].note, "");

  assert.equal((await resolve(adminId, "Try to close again")).status, 409);
  assert.equal(notifications.mock.callCount(), 1);
  const [entries] = notifications.mock.calls[0].arguments;
  assert.deepEqual(entries.map(({ recipientId }) => recipientId).sort(), [customerId, providerUserId].sort());
  assert.ok(entries.every(({ type, message }) => type === "booking_dispute_resolved" && !message.includes("Reviewed and closed.")));
});

test("booking deep links validate the ID and keep customer and provider queries scoped", async (t) => {
  const { default: jwt } = await import("jsonwebtoken");
  const { default: Booking } = await import("./models/Booking.js");
  const { default: Provider } = await import("./models/Provider.js");
  const { default: User } = await import("./models/User.js");
  const secret = "booking-deep-link-test-only-signing-secret";
  const previous = process.env.JWT_SECRET;
  process.env.JWT_SECRET = secret;
  t.after(() => { if (previous === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = previous; });
  const id = "507f1f77bcf86cd799439011";
  const customer = "507f1f77bcf86cd799439012";
  const providerUser = "507f1f77bcf86cd799439013";
  const provider = "507f1f77bcf86cd799439014";
  const admin = "507f1f77bcf86cd799439015";
  const roles = new Map([[customer, "customer"], [providerUser, "provider"], [admin, "admin"]]);
  t.mock.method(User, "findById", async (subject) => ({ _id: subject, role: roles.get(subject) }));
  t.mock.method(Provider, "findOne", (filter) => {
    assert.deepEqual(filter, { userId: providerUser });
    return { select: async () => ({ _id: provider }) };
  });
  const lookups = [];
  t.mock.method(Booking, "find", (filter) => {
    lookups.push(filter);
    const query = { sort: () => query, skip: () => query, limit: () => query, populate: (key) => typeof key === "string" ? [] : query };
    return query;
  });
  t.mock.method(Booking, "countDocuments", async () => 0);

  const base = await createServer(t);
  const call = (path, user, query) => fetch(base + path + "?" + query, {
    headers: { Authorization: "Bearer " + jwt.sign({ sub: user }, secret) }
  });
  assert.equal((await call("/api/customer/bookings", customer, "bookingId=invalid")).status, 400);
  assert.equal((await call("/api/customer/bookings", customer, "bookingId=" + id + "&bookingId=" + id)).status, 400);
  for (const [path, user, scope] of [
    ["/api/customer/bookings", customer, { customerId: customer }],
    ["/api/providers/me/bookings", providerUser, { providerId: provider }],
    ["/api/admin/bookings", admin, {}]
  ]) {
    const response = await call(path, user, "bookingId=" + id);
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).bookings, []);
    assert.deepEqual(lookups.at(-1), { ...scope, _id: id });
  }
  assert.equal(lookups.length, 3);
});
