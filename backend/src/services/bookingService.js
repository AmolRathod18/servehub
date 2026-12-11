import { queueEmailNotification } from "./emailNotifications.js";
import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import BookingSlot from "../models/BookingSlot.js";
import Notification from "../models/Notification.js";
import Provider from "../models/Provider.js";
import ServiceCatalogItem from "../models/ServiceCatalogItem.js";
import ServiceCategory from "../models/ServiceCategory.js";
import User from "../models/User.js";
import { getAvailableSlotStarts, getDateInTimeZone, getReservationSlots, zonedLocalTimeToDate } from "./availabilityService.js";

const allowedTransitions = {
  Pending: ["Accepted", "Rejected", "Cancelled"],
  Accepted: ["Cancelled", "Awaiting Customer Confirmation"],
  "Awaiting Customer Confirmation": ["Completed", "Auto Confirmed", "Disputed"],
  Rejected: [],
  Cancelled: [],
  Disputed: [],
  "Auto Confirmed": [],
  Completed: []
};

const CUSTOMER_CANCELLATION_CUTOFF_MS = 24 * 60 * 60 * 1000;
export const COMPLETION_CONFIRMATION_WINDOW_MS = 24 * 60 * 60 * 1000;
export const COMPLETION_REMINDER_DELAY_MS = 12 * 60 * 60 * 1000;

export function isAllowedBookingTransition(currentStatus, nextStatus) {
  return Boolean(allowedTransitions[currentStatus]?.includes(nextStatus));
}

export function canCustomerCancelBooking(booking, now = new Date()) {
  if (booking.status === "Pending") return true;
  return booking.status === "Accepted" && booking.startsAt.getTime() - now.getTime() >= CUSTOMER_CANCELLATION_CUTOFF_MS;
}

export function canCustomerConfirmCompletion(booking, now = new Date()) {
  return booking.status === "Awaiting Customer Confirmation" &&
    booking.completionConfirmationDueAt instanceof Date &&
    booking.completionConfirmationDueAt > now;
}

export function isCompletionReminderDue(booking, now = new Date()) {
  return booking.status === "Awaiting Customer Confirmation" &&
    !booking.completionReminderSentAt &&
    booking.completionConfirmationDueAt instanceof Date &&
    booking.completionConfirmationDueAt.getTime() - now.getTime() <= COMPLETION_CONFIRMATION_WINDOW_MS - COMPLETION_REMINDER_DELAY_MS &&
    booking.completionConfirmationDueAt > now;
}

export function isAutoConfirmationDue(booking, now = new Date()) {
  return booking.status === "Awaiting Customer Confirmation" &&
    booking.completionConfirmationDueAt instanceof Date &&
    booking.completionConfirmationDueAt <= now;
}

export function canCustomerReviewBooking(booking) {
  return ["Completed", "Auto Confirmed"].includes(booking.status) && !booking.customerReviewedAt;
}

export async function withTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
}

export async function findEligibleProvider(providerId, session) {
  return Provider.findOne({
    _id: providerId,
    applicationStatus: "Approved",
    publicListingEnabled: true
  }).session(session || null);
}

export async function findBookableService(provider, serviceId, session) {
  const service = await ServiceCatalogItem.findOne({
    _id: serviceId,
    active: true,
    bookable: true
  }).populate({
    path: "category",
    match: { active: true, isPublic: true },
    select: "name"
  }).session(session || null);

  if (!service?.category || !provider.serviceCategories.includes(service.category.name)) return null;
  return service;
}

export async function getAvailableSlots(provider, service, date, session) {
  const dayStart = zonedLocalTimeToDate(date, "00:00", provider.timeZone);
  const nextDate = new Date(`${date}T12:00:00Z`);
  nextDate.setUTCDate(nextDate.getUTCDate() + 1);
  const nextDateString = nextDate.toISOString().slice(0, 10);
  const dayEnd = zonedLocalTimeToDate(nextDateString, "00:00", provider.timeZone);
  if (!dayStart || !dayEnd) return [];

  const reservations = await BookingSlot.find({
    providerId: provider._id,
    startsAt: { $gte: dayStart, $lt: dayEnd }
  }).select("startsAt").session(session || null);
  return getAvailableSlotStarts({
    date,
    provider,
    durationMinutes: service.bookingDurationMinutes,
    occupiedSlots: reservations.map(({ startsAt }) => startsAt)
  });
}

export async function reserveBookingSlots(booking, session) {
  const reservations = getReservationSlots(booking.startsAt, booking.endsAt - booking.startsAt);
  await BookingSlot.insertMany(reservations.map((startsAt) => ({
    providerId: booking.providerId,
    startsAt,
    bookingId: booking._id
  })), { session, ordered: true });
}

export async function addNotifications({ booking, recipients, type, title, message, session }) {
  const uniqueRecipients = [...new Set(recipients.map((recipient) => String(recipient)))];
  if (!uniqueRecipients.length) return;
  await Notification.insertMany(uniqueRecipients.map((recipientId) => ({
    recipientId,
    bookingId: booking._id,
    type,
    title,
    message
  })), { session, ordered: true });
  const emailRecipients = type === "booking_created" ? [...uniqueRecipients, booking.customerId] : uniqueRecipients;
  await queueEmailNotification({ type, recipients: emailRecipients, reference: booking.bookingCode, session });
}

export async function serializeBooking(booking, viewerRole) {
  const providerId = booking.providerId?._id || booking.providerId;
  const customerId = booking.customerId?._id || booking.customerId;
  let provider = booking.providerId;
  let customer = booking.customerId;

  if (!provider?.userId?.name) {
    provider = await Provider.findById(providerId).select("userId phone city state country serviceLocation")
      .populate("userId", "name").lean();
  }
  if (!customer?.name) customer = await User.findById(customerId).select("name email phone").lean();

  const providerUserId = provider?.userId?._id || provider?.userId;
  const statusHistory = (booking.statusHistory || []).map(({ status, actorId, actorType, note, at }) => ({
    status,
    actor: actorType === "system"
      ? "System"
      : String(actorId) === String(customerId)
        ? "Customer"
        : String(actorId) === String(providerUserId)
          ? "Provider"
          : "Administrator",
    note,
    at
  }));
  const result = {
    id: String(booking._id),
    bookingCode: booking.bookingCode,
    status: booking.status,
    serviceName: booking.serviceName,
    categoryName: booking.categoryName,
    startsAt: booking.startsAt,
    endsAt: booking.endsAt,
    timeZone: booking.timeZone,
    serviceAddress: booking.serviceAddress,
    instructions: booking.instructions,
    cancellationReason: booking.cancellationReason,
    statusHistory,
    acceptedAt: booking.acceptedAt,
    rejectedAt: booking.rejectedAt,
    cancelledAt: booking.cancelledAt,
    completionRequestedAt: booking.completionRequestedAt,
    completionRequestedBy: booking.completionRequestedBy ? provider?.userId?.name || "Provider" : null,
    completionConfirmationDueAt: booking.completionConfirmationDueAt,
    completionReminderSentAt: booking.completionReminderSentAt,
    completionConfirmedAt: booking.completionConfirmedAt,
    completionConfirmedBy: booking.completionConfirmedBy ? customer?.name || "Customer" : null,
    autoConfirmedAt: booking.autoConfirmedAt,
    issueReportedAt: booking.issueReportedAt,
    issueReportedBy: booking.issueReportedBy ? customer?.name || "Customer" : null,
    issueRemarks: booking.issueRemarks,
    completedAt: booking.completedAt,
    customerRating: booking.customerRating,
    customerReview: booking.customerReview,
    customerReviewedAt: booking.customerReviewedAt,
    createdAt: booking.createdAt,
    updatedAt: booking.updatedAt,
    provider: {
      id: String(provider?._id || providerId),
      name: provider?.userId?.name || "Verified professional",
      city: provider?.city || "",
      state: provider?.state || "",
      country: provider?.country || "",
      serviceLocation: provider?.serviceLocation || ""
    }
  };

  if (viewerRole === "provider" || viewerRole === "admin") {
    result.customer = {
      id: String(customer?._id || customerId),
      name: customer?.name || "Customer",
      email: customer?.email || "",
      phone: customer?.phone || ""
    };
  }
  if (viewerRole === "customer" || viewerRole === "admin") {
    result.provider.phone = booking.acceptedAt || viewerRole === "admin" ? provider?.phone || "" : "";
  }
  return result;
}

export async function populateBooking(bookingId, session) {
  return Booking.findById(bookingId)
    .populate({
      path: "providerId",
      select: "userId phone city state country serviceLocation",
      populate: { path: "userId", select: "name" }
    })
    .populate("customerId", "name email phone")
    .session(session || null);
}

export function getBookingDate(provider, startsAt) {
  return getDateInTimeZone(startsAt, provider.timeZone);
}

export function isAvailableStart(slots, startsAt) {
  return slots.some((slot) => slot.startsAt.getTime() === startsAt.getTime());
}

export async function transitionBooking({
  booking,
  nextStatus,
  actorId = null,
  actorType = "user",
  reason = "",
  issueRemarks = "",
  recipients,
  type,
  title,
  message,
  now = new Date(),
  session
}) {
  if (!isAllowedBookingTransition(booking.status, nextStatus)) {
    const error = new Error(`A ${booking.status.toLowerCase()} booking cannot be changed to ${nextStatus.toLowerCase()}`);
    error.status = 409;
    throw error;
  }
  if (nextStatus === "Accepted" && booking.startsAt <= now) {
    const error = new Error("A past booking request cannot be accepted");
    error.status = 409;
    throw error;
  }

  booking.status = nextStatus;
  booking.statusHistory.push({
    status: nextStatus,
    actorId,
    actorType,
    note: reason || (issueRemarks ? "Customer reported an issue" : ""),
    at: now
  });
  if (nextStatus === "Accepted") booking.acceptedAt = now;
  if (nextStatus === "Rejected") booking.rejectedAt = now;
  if (nextStatus === "Cancelled") {
    booking.cancelledAt = now;
    booking.cancellationReason = reason;
  }
  if (nextStatus === "Awaiting Customer Confirmation") {
    booking.completionRequestedAt = now;
    booking.completionRequestedBy = actorId;
    booking.completionConfirmationDueAt = new Date(now.getTime() + COMPLETION_CONFIRMATION_WINDOW_MS);
    booking.completionReminderSentAt = null;
  }
  if (nextStatus === "Completed") {
    booking.completedAt = now;
    booking.completionConfirmedAt = now;
    booking.completionConfirmedBy = actorId;
  }
  if (nextStatus === "Auto Confirmed") {
    booking.completedAt = now;
    booking.autoConfirmedAt = now;
  }
  if (nextStatus === "Disputed") {
    booking.issueReportedAt = now;
    booking.issueReportedBy = actorId;
    booking.issueRemarks = issueRemarks;
  }
  await booking.save({ session });

  if (["Rejected", "Cancelled", "Awaiting Customer Confirmation", "Completed", "Auto Confirmed", "Disputed"].includes(nextStatus)) {
    await BookingSlot.deleteMany({ bookingId: booking._id }, { session });
  }
  await addNotifications({ booking, recipients, type, title, message, session });
}
