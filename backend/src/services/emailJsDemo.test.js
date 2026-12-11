import test from "node:test";
import assert from "node:assert/strict";
import { createPasswordResetService, resetMailConfig, sendResetEmail } from "./passwordResetService.js";
import { createEmailProcessor, notificationEmailConfig, sendNotificationEmail } from "./emailNotifications.js";

const email = "demo@example.test";
const local = "http://localhost:5173";
const env = {
  NODE_ENV: "development",
  MONGODB_URI: "mongodb://127.0.0.1:27017/servehub_email_demo?replicaSet=rs0",
  SERVEHUB_EMAIL_PROVIDER: "emailjs",
  EMAILJS_SERVICE_ID: "test-service",
  EMAILJS_PUBLIC_KEY: "fake-public",
  EMAILJS_PRIVATE_KEY: "fake-private",
  EMAILJS_RESET_TEMPLATE_ID: "reset-1",
  EMAILJS_NOTIFICATION_TEMPLATE_ID: "notify-1",
  EMAILJS_DEMO_RECIPIENTS: email,
  EMAILJS_RESET_HISTORY_DISABLED: "true",
  PASSWORD_RESET_WEB_ORIGIN: local,
  NOTIFICATION_EMAIL_ENABLED: "true"
};

test("EmailJS fails closed outside the local demo or without a private key and allowlist", () => {
  assert.equal(resetMailConfig(env).transport, "emailjs-demo");
  assert.equal(notificationEmailConfig(env).transport, "emailjs-demo");
  for (const change of [
    { NODE_ENV: "production" },
    { PASSWORD_RESET_WEB_ORIGIN: "https://servehub.example.test" },
    { MONGODB_URI: "mongodb+srv://cluster.example.test/servehub_email_demo" },
    { MONGODB_URI: "mongodb://localhost:27017/servehub" },
    { EMAILJS_PRIVATE_KEY: "" },
    { EMAILJS_DEMO_RECIPIENTS: "" },
    { EMAILJS_DEMO_RECIPIENTS: "not-a-mailbox" },
    { EMAILJS_RESET_TEMPLATE_ID: "notify-1" }
  ]) {
    assert.equal(resetMailConfig({ ...env, ...change }), null);
    assert.equal(notificationEmailConfig({ ...env, ...change }), null);
  }
  assert.equal(resetMailConfig({ ...env, EMAILJS_RESET_HISTORY_DISABLED: "false" }), null);
  assert(notificationEmailConfig({ ...env, EMAILJS_RESET_HISTORY_DISABLED: "false" }));
});

test("the real reset sender and notification sender use distinct templates and the allowed inbox", async () => {
  const requests = [];
  const mock = async (url, request) => {
    assert.equal(url, "https://api.emailjs.com/api/v1.0/email/send");
    assert.equal(request.redirect, "error");
    requests.push(JSON.parse(request.body));
    return { ok: true };
  };
  const link = local + "/reset-password#token=fixture";
  await sendResetEmail({ email, link }, resetMailConfig(env), mock);
  await sendNotificationEmail({ email, message: { subject:"ServeHub: Booking confirmed", text:"Fixture message" }, id:"job" }, notificationEmailConfig(env), mock);
  await sendResetEmail({ email:"not-allowed@example.test", link }, resetMailConfig(env), mock);
  assert.equal(requests.length, 2);
  assert.deepEqual(requests[0], { service_id:"test-service", template_id:"reset-1", user_id:"fake-public", accessToken:"fake-private", template_params:{ reset_link:link, expires_minutes:20, to_email:email } });
  assert.equal(requests[1].template_id, "notify-1");
  assert.deepEqual(requests[1].template_params, { subject:"[DEMO] ServeHub: Booking confirmed", message:"Fixture message", to_email:email });
});

test("reset service does not issue any token for an address outside the demo allowlist", async () => {
  const svc = createPasswordResetService({
    UserModel: { findOneAndUpdate: async () => assert.fail("no account lookup expected") },
    makeToken: () => assert.fail("no token should be issued")
  });
  await svc.issue("NotAllowed@example.test", resetMailConfig(env));
});

test("the worker records one EmailJS attempt before sending and does not reschedule a timeout", async () => {
  const calls = [];
  const Model = {
    findOneAndUpdate: () => ({ lean: async () => ({ _id:"job", recipientId:"customer", type:"booking_accepted", attempts:1 }) }),
    updateOne: async (query, update) => { calls.push([query, update]); return { modifiedCount:1 }; }
  };
  const UserModel = { findById: () => ({ select: () => ({ lean: async () => ({ email, role:"customer", googleId:"synthetic" }) }) }) };
  const process = createEmailProcessor({ Model, UserModel, mailer: async () => {
    assert.equal(calls[0][1].$set.outcome, "attempted");
    throw new Error("simulated timeout");
  }, logger:{ warn() {} } });
  assert.equal(await process(notificationEmailConfig(env)), true);
  assert.equal(calls[1][0].outcome, "attempted");
  assert.equal(calls[1][1].$set.outcome, "failed");
  assert.equal(calls[1][1].$unset.nextAttemptAt, 1);
});
