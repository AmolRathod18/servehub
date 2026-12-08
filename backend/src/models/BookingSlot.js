import mongoose from "mongoose";

const bookingSlotSchema = new mongoose.Schema({
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true },
  startsAt: { type: Date, required: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true }
}, { timestamps: true });

bookingSlotSchema.index({ providerId: 1, startsAt: 1 }, { unique: true });
bookingSlotSchema.index({ bookingId: 1 });

export default mongoose.model("BookingSlot", bookingSlotSchema);
