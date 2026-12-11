import EmailNotification from "../models/EmailNotification.js";
import User from "../models/User.js";
import Booking from "../models/Booking.js";
import { emailJsAllowsRecipient, emailJsDemoConfig, isEmailJsDemoSelected, sendEmailJsDemo } from "./emailJsDemo.js";

const routes = {
  customer: "/customer/bookings", provider: "/provider/bookings", admin: "/admin/bookings"
};
const updates = {
  booking_created: {
    customer: ["Booking request received", "Your booking request was sent. You’ll receive an update when the provider responds."],
    provider: ["New booking request", "A customer requested a service. Sign in to review the request."]
  },
  booking_accepted: { customer: ["Booking confirmed", "The provider accepted your request. Sign in for the appointment details."] },
  booking_rejected: { customer: ["Booking request declined", "The provider declined your request. Sign in for details or to find another provider."] },
  booking_cancelled: {
    customer: ["Booking cancelled", "An appointment was cancelled. Sign in for the latest booking details."],
    provider: ["Booking cancelled", "An appointment was cancelled. Sign in for the latest booking details."]
  },
  booking_completion_confirmation_requested: {
    customer: ["Please confirm your service", "The provider marked your service as finished. Sign in to confirm or report an issue before the deadline."]
  },
  booking_completion_confirmed: {
    provider: ["Service completion confirmed", "The customer confirmed that the service was completed."]
  },
  booking_completion_disputed: {
    provider: ["A service issue was reported", "The customer reported an issue. Sign in to check the booking."],
    admin: ["Booking issue needs review", "A customer reported a service issue. Sign in to review the disputed booking.", "/admin/bookings?status=Disputed"]
  },
  booking_auto_confirmed: {
    customer: ["Booking automatically confirmed", "The response window ended and the booking was marked complete."],
    provider: ["Booking automatically confirmed", "The response window ended and the booking was marked complete."]
  },
  application_submitted: {
    provider: ["Application received", "Your provider application is awaiting review. Sign in to check the status.", "/provider"],
    admin: ["New provider application", "A provider application is ready for review.", "/admin/providers?status=Pending"]
  },
  application_approved: {
    provider: ["Provider application approved", "Your application was approved. Sign in to set up your listing and availability.", "/provider"]
  },
  application_rejected: {
    provider: ["Provider application needs changes", "Sign in to review the feedback and update your application.", "/provider"]
  }
};

const ageLimit = 12 * 60 * 60_000; // Shorter than Resend's 24-hour idempotency window.
const maxAttempts = 5;
const reviewableStatus = {
  booking_created: "Pending",
  booking_completion_confirmation_requested: "Awaiting Customer Confirmation",
  booking_completion_disputed: "Disputed"
};

export function notificationEmailConfig(env = process.env) {
  if (env.NOTIFICATION_EMAIL_ENABLED !== "true") return null;
  try {
    const url = new URL(env.NOTIFICATION_EMAIL_WEB_ORIGIN || env.PASSWORD_RESET_WEB_ORIGIN || "");
    if (url.protocol !== "https:" && !(env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname))) return null;
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (isEmailJsDemoSelected(env)) return emailJsDemoConfig("notification", url.origin, env);
    const from = (env.NOTIFICATION_EMAIL_FROM || env.PASSWORD_RESET_FROM || "").trim();
    const key = env.RESEND_API_KEY?.trim();
    return from && key ? { origin: url.origin, from, key } : null;
  } catch {
    return null;
  }
}

export function formatNotificationEmail({ type, reference }, role, origin) {
  const template = updates[type]?.[role];
  if (!Array.isArray(template)) return null;
  const [subject, body, path = routes[role]] = template;
  const ref = /^SH-\d{8}-[A-F0-9]{8}$/.test(reference ?? "") ? `\nBooking reference: ${reference}\n` : "";
  return { subject: `ServeHub: ${subject}`, text: `${body}\n${ref}\nOpen ServeHub: ${new URL(path, origin)}\n\nThis is an automated ServeHub update.` };
}

export function makeEmailQueue({ Model = EmailNotification, config = notificationEmailConfig, clock = Date.now } = {}) {
  return async function queueEmail({ type, recipients, reference = "", session }) {
    if (!config() || !Object.hasOwn(updates, type)) return;
    const unique = [...new Set(recipients.filter(Boolean).map(String))];
    if (!unique.length) return;
    const now = clock();
    await Model.insertMany(unique.map(recipientId => ({
      recipientId, type, reference, nextAttemptAt: new Date(now), expiresAt: new Date(now + ageLimit)
    })), { session });
  };
}
export const queueEmailNotification = makeEmailQueue();

export async function queueApplicationEmail({ provider, type, session }) {
  if (!notificationEmailConfig()) return;
  const admins = type === "application_submitted"
    ? await User.find({ role: "admin" }).select("_id").session(session).lean()
    : [];
  await queueEmailNotification({ type, recipients: [provider.userId, ...admins.map(admin => admin._id)], session });
}

export async function sendNotificationEmail({ email, message, id }, config, fetcher = fetch) {
  if (config.transport === "emailjs-demo") {
    return sendEmailJsDemo({ email, params: { subject: `[DEMO] ${message.subject}`, message: message.text } }, config, fetcher);
  }
  const { from, key } = config;
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `servehub-notification/${id}` },
    body: JSON.stringify({ from, to: [email], ...message })
  });
  if (response.body) await response.body.cancel().catch(() => {});
  if (!response.ok) {
    const error = new Error(`Notification email provider returned HTTP ${response.status}`);
    error.permanent = response.status >= 400 && response.status < 500 && ![408, 409, 429].includes(response.status);
    throw error;
  }
}

export function createEmailProcessor({ Model = EmailNotification, UserModel = User, BookingModel = Booking, mailer = sendNotificationEmail, clock = Date.now, logger = console } = {}) {
  return async function processOne(config) {
    if (!config) return false;
    const now = new Date(clock());
    const lease = new Date(now.getTime() + 45_000);
    const job = await Model.findOneAndUpdate(
      { nextAttemptAt: { $type: "date", $lte: now }, expiresAt: { $gt: now }, attempts: { $lt: maxAttempts } },
      { $inc: { attempts: 1 }, $set: { nextAttemptAt: lease } },
      { new: true, sort: { nextAttemptAt: 1, _id: 1 } }
    ).lean();
    if (!job) return false;

    const filter = { _id: job._id, attempts: job.attempts, nextAttemptAt: lease };
    const finish = (outcome, selector = filter) => Model.updateOne(selector, {
      $set: { outcome, finishedAt: new Date(clock()) }, $unset: { nextAttemptAt: 1 }
    });
    const demo = config.transport === "emailjs-demo";
    let deliveryFilter;
    try {
      const user = await UserModel.findById(job.recipientId).select("email role +googleId +emailVerifiedAt").lean();
      // Public sign-up does not prove mailbox ownership. Linked Google sign-ins
      // and redeemed password resets do; admin addresses are provisioned by operators.
      const verified = user?.role === "admin" || Boolean(user?.googleId || user?.emailVerifiedAt);
      const message = user?.email && verified && formatNotificationEmail(job, user.role, config.origin);
      if (!message || !emailJsAllowsRecipient(user.email, config)) {
        await finish("skipped");
        return true;
      }
      const expected = reviewableStatus[job.type];
      if (expected && !await BookingModel.exists({ bookingCode: job.reference, status: expected })) {
        await finish("skipped");
        return true;
      }
      if (demo) {
        // EmailJS has no documented idempotency key. Record that the attempt has
        // started before dispatch so a timeout or worker restart cannot send twice.
        const recorded = await finish("attempted");
        if (recorded.modifiedCount !== 1) return true;
        deliveryFilter = { _id: job._id, attempts: job.attempts, outcome: "attempted" };
      }
      await mailer({ email: user.email, message, id: String(job._id) }, config);
    } catch (error) {
      if (demo || error.permanent || job.attempts >= maxAttempts) {
        logger.warn("ServeHub notification email failed; see delivery provider for details.");
        await finish("failed", deliveryFilter);
      } else {
        const delay = 30_000 * 2 ** (job.attempts - 1);
        await Model.updateOne(filter, { $set: { nextAttemptAt: new Date(clock() + delay) } });
      }
      return true;
    }
    await finish("accepted", deliveryFilter);
    return true;
  };
}

export function startEmailNotificationWorker() {
  const config = notificationEmailConfig();
  if (!config) {
    if (process.env.NOTIFICATION_EMAIL_ENABLED === "true") console.warn("ServeHub notification email is missing its sender, key, or web origin.");
    return () => {};
  }
  const processOne = createEmailProcessor();
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      // Small sequential batches avoid bursts against the mail provider.
      for (let i = 0; i < 20 && await processOne(config); i++) {
        await new Promise(resolve => setTimeout(resolve, config.transport === "emailjs-demo" ? 1_100 : 550));
      }
    } catch {
      console.error("ServeHub notification email worker could not process the queue.");
    } finally {
      running = false;
    }
  };
  void run();
  const timer = setInterval(run, 15_000);
  timer.unref();
  return () => clearInterval(timer);
}
