import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
  type: {
    type: String,
    enum: [
      "booking_created",
      "booking_accepted",
      "booking_rejected",
      "booking_cancelled",
      "booking_completed",
      "booking_completion_confirmation_requested",
      "booking_completion_reminder",
      "booking_completion_confirmed",
      "booking_completion_disputed",
      "booking_dispute_resolved",
      "booking_auto_confirmed"
    ],
    required: true
  },
  title: { type: String, required: true, trim: true, maxlength: 120 },
  message: { type: String, required: true, trim: true, maxlength: 300 },
  readAt: { type: Date, default: null, index: true }
}, { timestamps: true });

notificationSchema.index({ recipientId: 1, createdAt: -1 });

export default mongoose.model("Notification", notificationSchema);
