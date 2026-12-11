import mongoose from "mongoose";

const schema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  type: { type: String, required: true },
  reference: { type: String, default: "" },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, required: true },
  expiresAt: { type: Date, required: true },
  finishedAt: Date,
  outcome: { type: String, enum: ["accepted", "skipped", "failed", "attempted"] }
}, { timestamps: true });

schema.index({ nextAttemptAt: 1 }, { partialFilterExpression: { nextAttemptAt: { $type: "date" } } });
schema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model("EmailNotification", schema);
