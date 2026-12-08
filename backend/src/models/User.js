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
    googleId: { type: String, trim: true, unique: true, sparse: true, select: false },
    phone: { type: String, trim: true, default: "", maxlength: 30 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ["customer", "provider", "admin"], default: "provider", required: true }
  },
  { timestamps: true }
);

export default mongoose.model("User", userSchema);
