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

test("password recovery routes validate inputs and do not claim mail delivery without a sender", async (t) => {
  const previous = process.env.RESEND_API_KEY;
  delete process.env.RESEND_API_KEY;
  t.after(() => {
    if (previous === undefined) delete process.env.RESEND_API_KEY;
    else process.env.RESEND_API_KEY = previous;
  });
  const baseUrl = await createServer(t);
  const post = (path, body) => fetch(baseUrl + path, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body)
  });

  const invalidEmail = await post("/api/auth/forgot-password", { email: "not-an-email" });
  assert.equal(invalidEmail.status, 400);
  assert.equal(invalidEmail.headers.get("cache-control"), "no-store");
  assert.equal((await invalidEmail.json()).errors[0].field, "email");

  const unavailable = await post("/api/auth/forgot-password", { email: "fixture@example.test" });
  assert.equal(unavailable.status, 503);
  assert.match((await unavailable.json()).message, /temporarily unavailable/);

  const invalidToken = await post("/api/auth/reset-password", { token: "incomplete-link", password: "example-password" });
  assert.equal(invalidToken.status, 400);
  assert.equal(invalidToken.headers.get("cache-control"), "no-store");
  const invalidTokenBody = await invalidToken.json();
  assert.equal(invalidTokenBody.errors[0].field, "token");
  assert.ok(!JSON.stringify(invalidTokenBody).includes("incomplete-link"));
});
