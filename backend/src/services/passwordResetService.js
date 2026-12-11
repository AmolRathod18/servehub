import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import User from "../models/User.js";
import { emailJsAllowsRecipient, emailJsDemoConfig, isEmailJsDemoSelected, sendEmailJsDemo } from "./emailJsDemo.js";

export const resetLifetimeMinutes = 20;
const publicRoles = ["customer", "provider"];
const invalidLink = "This reset link is invalid or has expired. Request a new one.";
const hashToken = (token) => createHash("sha256").update(token).digest("hex");

export function resetMailConfig(env = process.env) {
  try {
    const url = new URL(env.PASSWORD_RESET_WEB_ORIGIN || "");
    const validProtocol = url.protocol === "https:" ||
      (env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname));
    if (!validProtocol || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (isEmailJsDemoSelected(env)) return emailJsDemoConfig("reset", url.origin, env);
    const from = env.PASSWORD_RESET_FROM?.trim();
    const key = env.RESEND_API_KEY?.trim();
    if (!from || !key) return null;
    return { origin: url.origin, from, key };
  } catch {
    return null;
  }
}

export async function sendResetEmail({ email, link }, config, fetcher = fetch) {
  if (config.transport === "emailjs-demo") {
    return sendEmailJsDemo({ email, params: { reset_link: link, expires_minutes: resetLifetimeMinutes } }, config, fetcher);
  }
  const { from, key } = config;
  const response = await fetcher("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(8_000),
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [email],
      subject: "Reset your ServeHub password",
      text: `We received a request to reset your ServeHub password.\n\nOpen this link to choose a new password:\n${link}\n\nThe link expires in ${resetLifetimeMinutes} minutes and can only be used once. If you didn't request this, ignore this email. Your password won't change unless the link is used.`
    })
  });
  // Drain the response without logging addresses, credentials, or links.
  if (response.body) await response.body.cancel().catch(() => {});
  if (!response.ok) throw new Error(`Reset email provider returned HTTP ${response.status}`);
}

export function acceptsSessionVersion(user, payload) {
  return (user.authVersion ?? 0) === (payload.ver ?? 0);
}

export function createPasswordResetService({
  UserModel = User,
  mailer = sendResetEmail,
  clock = Date.now,
  makeToken = () => randomBytes(32).toString("hex"),
  hashPassword = (password) => bcrypt.hash(password, 12)
} = {}) {
  async function issue(email, config) {
    if (!emailJsAllowsRecipient(email, config)) return;
    const issuedAt = clock();
    const token = makeToken();
    const digest = hashToken(token);
    const user = await UserModel.findOneAndUpdate({
      email: String(email).toLowerCase().trim(),
      role: { $in: publicRoles },
      $and: [
        { $or: [{ passwordResetExpiresAt: { $exists: false } }, { passwordResetExpiresAt: { $lte: new Date(issuedAt) } }] },
        { $or: [{ passwordResetRequestedAt: { $exists: false } }, { passwordResetRequestedAt: { $lte: new Date(issuedAt - 60_000) } }] }
      ]
    }, {
      $set: {
        passwordResetTokenHash: digest,
        passwordResetExpiresAt: new Date(issuedAt + resetLifetimeMinutes * 60_000),
        passwordResetRequestedAt: new Date(issuedAt)
      }
    }, { new: true, projection: { email: 1 } });
    if (!user) return;

    const link = new URL("/reset-password", config.origin);
    // A fragment is read by the browser, not sent in requests to the web host.
    link.hash = new URLSearchParams({ token }).toString();
    try {
      await mailer({ email: user.email, link: link.toString() }, config);
    } catch (error) {
      await UserModel.updateOne({ _id: user._id, passwordResetTokenHash: digest }, {
        $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1 }
      });
      throw error;
    }
  }

  async function reset(token, password) {
    const digest = hashToken(token);
    const criteria = () => ({
      role: { $in: publicRoles },
      passwordResetTokenHash: digest,
      passwordResetExpiresAt: { $gt: new Date(clock()) }
    });
    const user = await UserModel.findOne(criteria()).select("_id");
    if (!user) return { success: false, message: invalidLink };

    const passwordHash = await hashPassword(password);
    const result = await UserModel.updateOne({ _id: user._id, ...criteria() }, {
      $set: { passwordHash, emailVerifiedAt: new Date(clock()) },
      $inc: { authVersion: 1 },
      $unset: { passwordResetTokenHash: 1, passwordResetExpiresAt: 1, passwordResetRequestedAt: 1 }
    });
    if (result.modifiedCount !== 1) return { success: false, message: invalidLink };
    return { success: true };
  }
  return { issue, reset };
}

export const passwordResetService = createPasswordResetService();
