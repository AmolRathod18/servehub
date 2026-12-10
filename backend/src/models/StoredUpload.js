import mongoose from "mongoose";

// A blob is never returned in a provider document or publicly addressable by key.
const schema = new mongoose.Schema({
  _id: { type: String, required: true },
  providerId: { type: mongoose.Schema.Types.ObjectId, required: true },
  kind: { type: String, enum: ["photo", "document"], required: true },
  mimetype: { type: String, required: true },
  content: { type: Buffer, required: true, select: false }
}, { timestamps: true });

export default mongoose.model("StoredUpload", schema);
