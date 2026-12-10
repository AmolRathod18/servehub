import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import User from "../models/User.js";
import Provider from "../models/Provider.js";
import { authenticateWithGoogle } from "../services/googleAuthService.js";

function createToken(user) {
  return jwt.sign({ sub: user.id, role: user.role, ver: user.authVersion ?? 0 }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d"
  });
}

function userResponse(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function register(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();
    if (await User.exists({ email })) return res.status(409).json({ message: "An account with this email already exists" });
    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({ name: req.body.name.trim(), email, phone: req.body.phone.trim(), passwordHash, role: "provider" });
    await Provider.create({ userId: user.id, phone: req.body.phone.trim() });
    res.status(201).json({ token: createToken(user), user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export async function registerCustomer(req, res, next) {
  try {
    const email = req.body.email.toLowerCase().trim();
    if (await User.exists({ email })) return res.status(409).json({ message: "An account with this email already exists" });
    const passwordHash = await bcrypt.hash(req.body.password, 12);
    const user = await User.create({
      name: req.body.name.trim(),
      email,
      phone: req.body.phone.trim(),
      passwordHash,
      role: "customer"
    });
    res.status(201).json({ token: createToken(user), user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export async function login(req, res, next) {
  try {
    const user = await User.findOne({ email: req.body.email.toLowerCase().trim() }).select("+passwordHash");
    if (!user || !(await bcrypt.compare(req.body.password, user.passwordHash))) {
      return res.status(401).json({ message: "Email or password is incorrect" });
    }
    res.json({ token: createToken(user), user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export async function googleAuth(req, res, next) {
  try {
    const user = await authenticateWithGoogle({
      credential: req.body.credential,
      role: req.body.role
    });
    res.json({ token: createToken(user), user: userResponse(user) });
  } catch (error) {
    next(error);
  }
}

export function me(req, res) {
  res.json({ user: userResponse(req.user) });
}
