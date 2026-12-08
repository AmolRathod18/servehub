import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";
import Provider from "../models/Provider.js";

const googleClient = new OAuth2Client();
const GOOGLE_ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);
const TRANSIENT_NETWORK_CODES = new Set(["ECONNRESET", "ETIMEDOUT", "ENOTFOUND", "EAI_AGAIN", "ERR_NETWORK"]);

export class GoogleAuthError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "GoogleAuthError";
    this.status = status;
  }
}

function invalidCredential() {
  return new GoogleAuthError(401, "Google credential is invalid or expired");
}

function isDuplicateKeyError(error) {
  return error?.code === 11000;
}

function isTransientVerificationError(error) {
  return error?.response?.status === 429
    || error?.response?.status >= 500
    || TRANSIENT_NETWORK_CODES.has(error?.code)
    || (error?.name === "GaxiosError" && !error.response);
}

export async function verifyGoogleCredential(
  credential,
  { clientId = process.env.GOOGLE_CLIENT_ID, client = googleClient, now = Date.now() } = {}
) {
  if (!clientId) throw new GoogleAuthError(503, "Google sign-in is not configured");
  if (typeof credential !== "string" || credential.length < 50 || credential.length > 8192) {
    throw invalidCredential();
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    payload = ticket.getPayload();
  } catch (error) {
    if (isTransientVerificationError(error)) {
      throw new GoogleAuthError(503, "Google sign-in is temporarily unavailable");
    }
    throw invalidCredential();
  }

  const audiences = Array.isArray(payload?.aud) ? payload.aud : [payload?.aud];
  if (
    !payload
    || typeof payload.sub !== "string"
    || !payload.sub
    || !audiences.includes(clientId)
    || (audiences.length > 1 && payload.azp !== clientId)
    || !GOOGLE_ISSUERS.has(payload.iss)
    || !Number.isFinite(payload.exp)
    || payload.exp * 1000 <= now
  ) {
    throw invalidCredential();
  }

  if (payload.email_verified !== true) {
    throw new GoogleAuthError(401, "Google account must have a verified email address");
  }

  const email = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw invalidCredential();

  const fallbackName = email.split("@")[0];
  const name = (typeof payload.name === "string" && payload.name.trim()
    ? payload.name.trim()
    : [payload.given_name, payload.family_name]
      .filter((value) => typeof value === "string" && value.trim())
      .join(" ")
      .trim() || fallbackName
  ).slice(0, 100);

  return { sub: payload.sub, email, name };
}

export function createGoogleAuthService({
  UserModel = User,
  ProviderModel = Provider,
  verifyCredential = verifyGoogleCredential,
  hashPassword = (value) => bcrypt.hash(value, 12),
  makeRandomPassword = () => randomBytes(48).toString("base64url")
} = {}) {
  function rejectAdmin(user) {
    if (user.role === "admin") {
      throw new GoogleAuthError(403, "Google sign-in is unavailable for admin accounts");
    }
    return user;
  }

  async function findByEmail(email) {
    const query = UserModel.findOne({ email });
    return typeof query?.select === "function" ? query.select("+googleId") : query;
  }

  async function findGoogleAccount(sub) {
    return UserModel.findOne({ googleId: sub });
  }

  async function linkAccount(user, identity) {
    rejectAdmin(user);
    if (user.googleId && user.googleId !== identity.sub) {
      throw new GoogleAuthError(409, "This email is already linked to another Google account");
    }

    if (!user.googleId) {
      user.googleId = identity.sub;
      try {
        await user.save();
      } catch (error) {
        if (!isDuplicateKeyError(error)) throw error;
        const alreadyLinked = await findGoogleAccount(identity.sub);
        if (alreadyLinked && String(alreadyLinked._id) === String(user._id)) return alreadyLinked;
        throw new GoogleAuthError(409, "This Google account is already linked to another ServeHub account");
      }
    }

    return user;
  }

  async function findAfterDuplicate(identity) {
    const linked = await findGoogleAccount(identity.sub);
    if (linked) return rejectAdmin(linked);

    const matchingEmail = await findByEmail(identity.email);
    if (matchingEmail) return linkAccount(matchingEmail, identity);

    throw new GoogleAuthError(409, "Unable to link this Google account. Please try again");
  }

  return async function authenticateWithGoogle({ credential, role }) {
    const identity = await verifyCredential(credential);
    const linked = await findGoogleAccount(identity.sub);
    if (linked) return rejectAdmin(linked);

    const existing = await findByEmail(identity.email);
    if (existing) return linkAccount(existing, identity);

    if (!["customer", "provider"].includes(role)) {
      throw new GoogleAuthError(400, "Choose whether to create a customer or provider account");
    }

    const passwordHash = await hashPassword(makeRandomPassword());
    let user;
    try {
      user = await UserModel.create({
        name: identity.name,
        email: identity.email,
        phone: "",
        passwordHash,
        googleId: identity.sub,
        role
      });
    } catch (error) {
      if (isDuplicateKeyError(error)) return findAfterDuplicate(identity);
      throw error;
    }

    if (role === "provider") {
      try {
        await ProviderModel.create({ userId: user.id, phone: "" });
      } catch (error) {
        await UserModel.deleteOne({ _id: user._id });
        throw error;
      }
    }

    return user;
  };
}

export const authenticateWithGoogle = createGoogleAuthService();
