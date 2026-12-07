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

test("provider and admin routes reject requests without a JWT", async (t) => {
  const baseUrl = await createServer(t);
  const [providerResponse, adminResponse] = await Promise.all([
    fetch(`${baseUrl}/api/providers/me`),
    fetch(`${baseUrl}/api/admin/dashboard/stats`)
  ]);
  assert.equal(providerResponse.status, 401);
  assert.equal(adminResponse.status, 401);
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
