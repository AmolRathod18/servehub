import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true
    },
    emailVerifiedAt: { type: Date, select: false },
    googleId: { type: String, trim: true, unique: true, sparse: true, select: false },
    phone: { type: String, trim: true, default: "", maxlength: 30 },
    passwordHash: { type: String, required: true, select: false },
    authVersion: { type: Number, default: 0 },
    passwordResetTokenHash: { type: String, select: false, index: { sparse: true } },
    passwordResetExpiresAt: { type: Date, select: false },
    passwordResetRequestedAt: { type: Date, select: false },
    role: { type: String, enum: ["customer", "provider", "admin"], default: "provider", required: true }
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
