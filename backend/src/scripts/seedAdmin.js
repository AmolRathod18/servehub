import "../config/env.js";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import User from "../models/User.js";

try {
  for (const key of ["MONGODB_URI", "ADMIN_EMAIL", "ADMIN_PASSWORD"]) {
    if (!process.env[key]) throw new Error(`${key} is required`);
  }
  if (process.env.ADMIN_PASSWORD.length < 12) throw new Error("ADMIN_PASSWORD must be at least 12 characters");
  await mongoose.connect(process.env.MONGODB_URI);
  const email = process.env.ADMIN_EMAIL.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing && existing.role !== "admin") throw new Error("That email already belongs to a provider account");
  const passwordHash = await bcrypt.hash(process.env.ADMIN_PASSWORD, 12);
  await User.findOneAndUpdate(
    { email },
    { name: process.env.ADMIN_NAME || "ServeHub Admin", email, passwordHash, role: "admin" },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  console.log(`Admin account ready: ${email}`);
} catch (error) {
  console.error(`Admin seed failed: ${error.message}`);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
