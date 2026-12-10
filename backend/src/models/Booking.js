import mongoose from "mongoose";

export const bookingStatuses = [
  "Pending",
  "Accepted",
  "Rejected",
  "Cancelled",
  "Awaiting Customer Confirmation",
  "Completed",
  "Auto Confirmed",
  "Disputed",
  "Resolved"
];

const statusEventSchema = new mongoose.Schema({
  status: { type: String, enum: bookingStatuses, required: true },
  actorType: { type: String, enum: ["user", "system"], default: "user", required: true },
  actorId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    default: null,
    required() { return this.actorType === "user"; }
  },
  note: { type: String, trim: true, default: "", maxlength: 500 },
  at: { type: Date, default: Date.now }
}, { _id: false });

const bookingSchema = new mongoose.Schema({
  bookingCode: { type: String, required: true, unique: true, index: true },
  customerId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  providerId: { type: mongoose.Schema.Types.ObjectId, ref: "Provider", required: true, index: true },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalogItem", required: true },
  serviceName: { type: String, required: true, trim: true, maxlength: 120 },
  categoryName: { type: String, required: true, trim: true, maxlength: 80 },
  startsAt: { type: Date, required: true, index: true },
  endsAt: { type: Date, required: true },
  timeZone: { type: String, required: true, trim: true, maxlength: 100 },
  serviceAddress: { type: String, required: true, trim: true, maxlength: 500 },
  instructions: { type: String, trim: true, default: "", maxlength: 2000 },
  status: { type: String, enum: bookingStatuses, default: "Pending", required: true, index: true },
  statusHistory: { type: [statusEventSchema], default: [] },
  cancellationReason: { type: String, trim: true, default: "", maxlength: 500 },
  acceptedAt: { type: Date, default: null },
  rejectedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  completionRequestedAt: { type: Date, default: null },
  completionRequestedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  completionConfirmationDueAt: { type: Date, default: null },
  completionReminderSentAt: { type: Date, default: null },
  completionConfirmedAt: { type: Date, default: null },
  completionConfirmedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  autoConfirmedAt: { type: Date, default: null },
  issueReportedAt: { type: Date, default: null },
  issueReportedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  issueRemarks: { type: String, trim: true, default: "", maxlength: 2000 },
  completedAt: { type: Date, default: null },
  customerRating: { type: Number, min: 1, max: 5, default: null },
  customerReview: { type: String, trim: true, default: "", maxlength: 2000 },
  customerReviewedAt: { type: Date, default: null }
}, { timestamps: true });

bookingSchema.index({ customerId: 1, createdAt: -1 });
bookingSchema.index({ providerId: 1, status: 1, startsAt: 1 });
bookingSchema.index({ status: 1, startsAt: 1 });
bookingSchema.index({ status: 1, completionConfirmationDueAt: 1, completionReminderSentAt: 1 });

export default mongoose.model("Booking", bookingSchema);
