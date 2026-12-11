import test from "node:test";
import assert from "node:assert/strict";
import { createEmailProcessor, formatNotificationEmail, makeEmailQueue, notificationEmailConfig, sendNotificationEmail } from "./emailNotifications.js";

const origin = "https://servehub.example.test";
const config = { origin, from: "ServeHub <updates@example.test>", key: "test-key" };
const reference = "SH-20261211-DDFF0000";

test("notifications require explicit enablement, valid public origin and mail credentials", () => {
  const env = { NODE_ENV: "production", PASSWORD_RESET_WEB_ORIGIN: origin, PASSWORD_RESET_FROM: config.from, RESEND_API_KEY: config.key };
  assert.equal(notificationEmailConfig(env), null);
  const on = { ...env, NOTIFICATION_EMAIL_ENABLED: "true" };
  assert.deepEqual(notificationEmailConfig(on), config);
  for (const bad of ["http://localhost:5173", origin + "/path", origin + "?x=1", "https://name@servehub.example.test"]) {
    assert.equal(notificationEmailConfig({ ...on, NOTIFICATION_EMAIL_WEB_ORIGIN: bad }), null);
  }
  assert.equal(notificationEmailConfig({ ...on, RESEND_API_KEY: "" }), null);
});

test("all three roles get only appropriate content and private values never appear", () => {
  const fixtures = [
    ["booking_created", "customer", "/customer/bookings", "request received"],
    ["booking_created", "provider", "/provider/bookings", "New booking request"],
    ["booking_accepted", "customer", "/customer/bookings", "Booking confirmed"],
    ["booking_rejected", "customer", "/customer/bookings", "declined"],
    ["booking_cancelled", "provider", "/provider/bookings", "cancelled"],
    ["booking_completion_confirmation_requested", "customer", "/customer/bookings", "confirm your service"],
    ["booking_completion_confirmed", "provider", "/provider/bookings", "completion confirmed"],
    ["booking_completion_disputed", "admin", "/admin/bookings?status=Disputed", "needs review"],
    ["booking_auto_confirmed", "customer", "/customer/bookings", "automatically confirmed"],
    ["application_submitted", "admin", "/admin/providers?status=Pending", "New provider application"],
    ["application_submitted", "provider", "/provider", "Application received"],
    ["application_approved", "provider", "/provider", "application approved"],
    ["application_rejected", "provider", "/provider", "needs changes"]
  ];
  for (const [type, role, path, subject] of fixtures) {
    const message = formatNotificationEmail({type, reference, message: "PRIVATE REMARKS", serviceAddress: "PRIVATE ADDRESS"}, role, origin);
    assert(message.subject.includes(subject));
    assert(message.text.includes(origin + path));
    assert(!message.text.includes("PRIVATE"));
  }
  assert.equal(formatNotificationEmail({type:"application_rejected"}, "admin", origin), null);
  assert.equal(formatNotificationEmail({type:"booking_completion_reminder"}, "customer", origin), null);
  assert.equal(formatNotificationEmail({type:"__proto__"}, "provider", origin), null);
  assert(!formatNotificationEmail({type:"booking_created", reference:"PRIVATE"}, "customer", origin).text.includes("PRIVATE"));
});

test("queue is off by default, ignores unsupported events, deduplicates recipients and uses the caller's transaction", async () => {
  const insertions = [];
  const Model = { insertMany: async (...args) => insertions.push(args) };
  const session = {};
  const event = { type: "booking_created", recipients: ["customer-1", "provider-1", "customer-1", null], reference, session };
  await makeEmailQueue({ Model, config: () => null })(event);
  const queue = makeEmailQueue({ Model, config: () => config, clock: () => 5 });
  await queue({ ...event, type: "booking_completion_reminder" });
  assert.equal(insertions.length, 0);
  await queue(event);
  assert.deepEqual(insertions[0][0].map(row => row.recipientId), ["customer-1", "provider-1"]);
  assert.equal(insertions[0][1].session, session);
  assert.equal(+insertions[0][0][0].expiresAt, 5 + 12 * 60 * 60_000);
});

function processorFixture({ type = "booking_created", role = "provider", attempt = 1, stale = false, verified = true, error = null } = {}) {
  const calls = [];
  const Model = {
    findOneAndUpdate: (query, update, options) => {
      calls.push(["claim", query, update, options]);
      return { lean: async () => ({ _id: "job-1", type, reference, recipientId: "account-1", attempts: attempt }) };
    },
    updateOne: async (...args) => calls.push(["save", ...args])
  };
  const UserModel = { findById: id => {
    assert.equal(id, "account-1");
    return { select: () => ({ lean: async () => ({ email: "test@example.test", role, googleId: verified ? "fixture" : null }) }) };
  }};
  const BookingModel = { exists: async (query) => {
    calls.push(["booking", query]);
    return !stale;
  }};
  const mailer = async (...args) => { calls.push(["mail", ...args]); if (error) throw error; };
  const process = createEmailProcessor({ Model, UserModel, BookingModel, mailer, clock: () => 1000, logger: { warn() {} } });
  return { calls, process };
}

test("worker claims a timed lease, accepts mail to that account and never mails stale tasks or unrelated roles", async () => {
  const a = processorFixture();
  assert.equal(await a.process(null), false);
  assert.equal(a.calls.length, 0);
  assert.equal(await a.process(config), true);
  assert.equal(a.calls[0][2].$inc.attempts, 1);
  assert.equal(+a.calls[0][2].$set.nextAttemptAt, 46_000);
  assert.deepEqual(a.calls[1][1], { bookingCode: reference, status: "Pending" });
  assert.equal(a.calls[2][1].email, "test@example.test");
  assert.equal(a.calls[3][2].$set.outcome, "accepted");
  for (const fixtures of [{ stale: true }, { verified: false }, { type: "booking_accepted", role: "provider" }]) {
    const x = processorFixture(fixtures);
    await x.process(config);
    assert(!x.calls.some(([kind]) => kind === "mail"));
    assert.equal(x.calls.at(-1)[2].$set.outcome, "skipped");
  }
});

test("worker retries temporary failures, stops permanent failures and stops at the retry limit", async () => {
  for (const [attempt, permanent] of [[2, false], [2, true], [5, false]]) {
    const x = processorFixture({ attempt, error: Object.assign(new Error("provider failure"), { permanent }) });
    await x.process(config);
    const [, filter, update] = x.calls.at(-1);
    assert.equal(filter.attempts, attempt);
    if (attempt === 2 && !permanent) assert.equal(+update.$set.nextAttemptAt, 61_000);
    else assert.equal(update.$set.outcome, "failed");
  }
});

test("Resend requests use one recipient, plain text and the same idempotency key on retries", async () => {
  const mail = { email: "test@example.test", message: { subject: "ServeHub test", text: "Message" }, id: "job-1" };
  const mock = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(options.headers["Idempotency-Key"], "servehub-notification/job-1");
    assert.equal(options.redirect, "error");
    assert.deepEqual(JSON.parse(options.body), { from: config.from, to: [mail.email], ...mail.message });
    return { ok: true };
  };
  await sendNotificationEmail(mail, config, mock);
  await sendNotificationEmail(mail, config, mock);
  await assert.rejects(sendNotificationEmail(mail, config, async () => ({ ok: false, status: 429 })), (e) => !e.permanent);
  await assert.rejects(sendNotificationEmail(mail, config, async () => ({ ok: false, status: 403 })), (e) => e.permanent);
});
