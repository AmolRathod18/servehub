import assert from "node:assert/strict";
import test from "node:test";
import {
  acceptsSessionVersion, createPasswordResetService, resetLifetimeMinutes, resetMailConfig, sendResetEmail
} from "./passwordResetService.js";
import { createPasswordResetController } from "../controllers/passwordResetController.js";
import { passwordResetLimit } from "../middleware/passwordResetLimit.js";

const mailConfig = { origin: "https://servehub.example.test", from: "ServeHub <reset@example.test>", key: "fixture-key" };

function matches(user, filter) {
  return Object.entries(filter).every(([field, expected]) => {
    if (field === "$and") return expected.every((part) => matches(user, part));
    if (field === "$or") return expected.some((part) => matches(user, part));
    const current = user[field];
    if (expected && typeof expected === "object") {
      if (expected.$in) return expected.$in.includes(current);
      if (Object.hasOwn(expected, "$exists")) return Object.hasOwn(user, field) === expected.$exists;
      if (expected.$lte) return current <= expected.$lte;
      if (expected.$gt) return current > expected.$gt;
    }
    return current === expected;
  });
}

function mockDatabase(users) {
  const get = (filter) => users.find((user) => matches(user, filter));
  function update(user, change) {
    if (!user) return { modifiedCount: 0 };
    for (const [name, delta] of Object.entries(change.$inc || {})) user[name] = (user[name] || 0) + delta;
    for (const name of Object.keys(change.$unset || {})) delete user[name];
    Object.assign(user, change.$set);
    return { modifiedCount: 1 };
  }
  return {
    findOneAndUpdate: async (filter, change) => {
      const user = get(filter);
      if (!user) return null;
      update(user, change);
      return { _id: user._id, email: user.email };
    },
    findOne: (filter) => ({ select: async () => {
      const user = get(filter);
      return user ? { _id: user._id } : null;
    } }),
    updateOne: async (filter, change) => update(get(filter), change)
  };
}

const fixture = (role = "customer") => ({ _id: "test-id", role, email: "owner@example.test", passwordHash: "old-hash" });
const tokenIn = (mail) => new URLSearchParams(new URL(mail.link).hash.slice(1)).get("token");

test("reset mail uses only a configured origin and stays disabled without credentials", () => {
  const env = { PASSWORD_RESET_WEB_ORIGIN: mailConfig.origin, PASSWORD_RESET_FROM: mailConfig.from, RESEND_API_KEY: "fixture-key" };
  assert.deepEqual(resetMailConfig(env), mailConfig);
  assert.equal(resetMailConfig({ ...env, PASSWORD_RESET_WEB_ORIGIN: "https://servehub.example.test/other" }), null);
  assert.equal(resetMailConfig({ ...env, PASSWORD_RESET_WEB_ORIGIN: "http://localhost:5173", NODE_ENV: "production" }), null);
  assert.equal(resetMailConfig({ ...env, PASSWORD_RESET_WEB_ORIGIN: "http://localhost:5173" }).origin, "http://localhost:5173");
  assert.equal(resetMailConfig({ ...env, RESEND_API_KEY: "" }), null);
});

test("outbound email is plain text, targets the configured mail API, and contains the reset link", async () => {
  let request;
  await sendResetEmail({ email: "owner@example.test", link: "https://servehub.example.test/reset-password#token=fixture" }, mailConfig, async (url, opts) => {
    request = { url, ...opts };
    return { ok: true };
  });
  assert.equal(request.url, "https://api.resend.com/emails");
  assert.equal(request.redirect, "error");
  const payload = JSON.parse(request.body);
  assert.deepEqual(payload.to, ["owner@example.test"]);
  assert.match(payload.text, /reset-password#token=fixture/);
});

test("only public accounts are eligible; repeat requests do not invalidate a current link", async () => {
  const sent = [];
  const customer = fixture();
  const admin = { ...fixture("admin"), _id: "admin", email: "admin@example.test" };
  const service = createPasswordResetService({ UserModel: mockDatabase([customer, admin]), mailer: async (mail) => { sent.push(mail); } });
  await Promise.all([service.issue("OWNER@example.test", mailConfig), service.issue(customer.email, mailConfig)]);
  await service.issue(admin.email, mailConfig);
  await service.issue("unknown@example.test", mailConfig);
  assert.equal(sent.length, 1);
  const link = new URL(sent[0].link);
  assert.equal(link.origin, mailConfig.origin);
  assert.equal(link.search, "");
  assert.match(tokenIn(sent[0]), /^[a-f0-9]{64}$/);
  assert.notEqual(customer.passwordResetTokenHash, tokenIn(sent[0]));
  assert.equal(customer.passwordHash, "old-hash");
  assert.equal(admin.passwordResetTokenHash, undefined);
});

test("password reset is atomic, consumes the link, and invalidates older sessions", async () => {
  const user = fixture("provider");
  const sent = [];
  const service = createPasswordResetService({
    UserModel: mockDatabase([user]),
    mailer: async (mail) => { sent.push(mail); },
    hashPassword: async () => "new-test-hash"
  });
  await service.issue(user.email, mailConfig);
  const token = tokenIn(sent[0]);
  assert.ok(acceptsSessionVersion(user, {}));
  const results = await Promise.all([service.reset(token, "sample-first-pass"), service.reset(token, "sample-second-pass")]);
  assert.equal(results.filter((result) => result.success).length, 1);
  assert.equal((await service.reset(token, "sample-third-pass")).success, false);
  assert.equal(user.passwordHash, "new-test-hash");
  assert.equal(user.passwordResetTokenHash, undefined);
  assert.ok(!acceptsSessionVersion(user, {}));
  assert.ok(acceptsSessionVersion(user, { ver: 1 }));
});

test("expired links fail and a failed email can be requested again after cooldown", async () => {
  const user = fixture();
  const sent = [];
  let time = 1_000_000;
  const service = createPasswordResetService({
    UserModel: mockDatabase([user]), clock: () => time,
    mailer: async (mail) => {
      sent.push(mail);
      if (sent.length === 1) throw new Error("fixture provider timeout");
    }
  });
  await assert.rejects(service.issue(user.email, mailConfig));
  assert.equal(user.passwordResetTokenHash, undefined);
  await service.issue(user.email, mailConfig);
  assert.equal(sent.length, 1);
  time += 61_000;
  await service.issue(user.email, mailConfig);
  assert.equal(sent.length, 2);
  time += resetLifetimeMinutes * 60_000;
  assert.equal((await service.reset(tokenIn(sent[1]), "sample-pass")).success, false);
  assert.equal(user.passwordHash, "old-hash");
});

function captureResponse() {
  return {
    headers: {},
    set(key, value) { this.headers[key] = value; return this; },
    status(code) { this.code = code; return this; },
    json(data) { this.body = data; return this; }
  };
}

test("request confirmation is generic and asynchronous; missing mail setup is explicit", async () => {
  const scheduled = [];
  const controller = createPasswordResetController({
    getConfig: () => mailConfig, service: { issue: async (email) => { scheduled.push(email); } }
  });
  const known = captureResponse(), unknown = captureResponse(), offline = captureResponse();
  controller.forgotPassword({ body: { email: "known@example.test" } }, known);
  controller.forgotPassword({ body: { email: "unknown@example.test" } }, unknown);
  assert.equal(known.code, 202);
  assert.deepEqual(known.body, unknown.body);
  assert.deepEqual(scheduled, []);
  await new Promise(setImmediate);
  assert.equal(scheduled.length, 2);
  createPasswordResetController({ getConfig: () => null }).forgotPassword({ body: {} }, offline);
  assert.equal(offline.code, 503);
});

test("reset throttling limits repeated requests and resets at the window boundary", () => {
  let time = 0;
  const limit = passwordResetLimit({ max: 1, windowMs: 1000, clock: () => time });
  let allowed = 0;
  const request = { ip: "127.0.0.1" };
  const first = captureResponse(), second = captureResponse();
  limit(request, first, () => { allowed++; });
  limit(request, second, () => { allowed++; });
  assert.equal(allowed, 1);
  assert.equal(second.code, 429);
  assert.equal(second.headers["Retry-After"], "1");
  assert.equal(first.headers["Cache-Control"], "no-store");
  time = 1000;
  limit(request, captureResponse(), () => { allowed++; });
  assert.equal(allowed, 2);
});
