import crypto from "node:crypto";
import Booking from "../models/Booking.js";
import Provider from "../models/Provider.js";
import ServiceCatalogItem from "../models/ServiceCatalogItem.js";
import ServiceCategory from "../models/ServiceCategory.js";
import User from "../models/User.js";
import { isDateWithinBookingWindow } from "../services/availabilityService.js";
import {
  addNotifications,
  canCustomerCancelBooking,
  canCustomerConfirmCompletion,
  canCustomerReviewBooking,
  findEligibleProvider,
  findBookableService,
  getAvailableSlots,
  getBookingDate,
  isAvailableStart,
  populateBooking,
  reserveBookingSlots,
  serializeBooking,
  transitionBooking,
  withTransaction
} from "../services/bookingService.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function pagination(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 12));
  return { page, limit };
}

function bookingCode() {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `SH-${date}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
}

function setHttpError(message, status) {
  const error = new Error(message);
  error.status = status;
  return error;
}

async function loadScopedBookings(filter, query) {
  const { page, limit } = pagination(query);
  if (query.bookingId) filter = { ...filter, _id: query.bookingId };
  const [bookings, total] = await Promise.all([
    Booking.find(filter).sort({ startsAt: -1, createdAt: -1 }).skip((page - 1) * limit).limit(limit)
      .populate({
        path: "providerId",
        select: "userId phone city state country serviceLocation",
        populate: { path: "userId", select: "name" }
      })
      .populate("customerId", "name email phone"),
    Booking.countDocuments(filter)
  ]);
  return {
    bookings,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  };
}

async function makeBookingResponse(booking, role) {
  return serializeBooking(booking, role);
}

async function getProviderUserId(providerId, session) {
  const provider = await Provider.findById(providerId).select("userId").session(session || null);
  return provider?.userId;
}

async function getBookingParticipants(booking, session) {
  const providerUserId = await getProviderUserId(booking.providerId, session);
  return [booking.customerId, providerUserId].filter(Boolean);
}

export async function listBookableServices(req, res, next) {
  try {
    const provider = await findEligibleProvider(req.params.id);
    if (!provider) return res.status(404).json({ message: "Professional not found" });
    const categories = await ServiceCategory.find({
      name: { $in: provider.serviceCategories },
      active: true,
      isPublic: true
    }).select("_id name");
    const services = await ServiceCatalogItem.find({
      category: { $in: categories.map(({ _id }) => _id) },
      active: true,
      bookable: true
    }).populate({ path: "category", select: "name" }).sort({ sortOrder: 1, title: 1 });
    res.json({
      timeZone: provider.timeZone,
      services: services.map((service) => ({
        id: String(service._id),
        title: service.title,
        categoryName: service.category.name,
        bookingDurationMinutes: service.bookingDurationMinutes
      }))
    });
  } catch (error) {
    next(error);
  }
}

export async function listAvailableSlots(req, res, next) {
  try {
    const provider = await findEligibleProvider(req.params.id);
    if (!provider) return res.status(404).json({ message: "Professional not found" });
    const service = await findBookableService(provider, req.query.serviceId);
    if (!service) return res.status(404).json({ message: "Bookable service not found for this professional" });
    if (!isDateWithinBookingWindow(req.query.date, provider.timeZone)) {
      return res.status(400).json({ message: "Choose a date from today through the next 90 days" });
    }
    const slots = await getAvailableSlots(provider, service, req.query.date);
    res.json({
      timeZone: provider.timeZone,
      durationMinutes: service.bookingDurationMinutes,
      slots: slots.map(({ startsAt, endsAt }) => ({ startsAt: startsAt.toISOString(), endsAt: endsAt.toISOString() }))
    });
  } catch (error) {
    next(error);
  }
}

export async function getMyAvailability(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id }).select("timeZone weeklyAvailability");
    if (!provider) return res.status(404).json({ message: "Provider profile not found" });
    res.json({ timeZone: provider.timeZone, weeklyAvailability: provider.weeklyAvailability });
  } catch (error) {
    next(error);
  }
}

export async function updateMyAvailability(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id });
    if (!provider) return res.status(404).json({ message: "Provider profile not found" });
    provider.timeZone = req.body.timeZone;
    provider.weeklyAvailability = req.body.weeklyAvailability;
    await provider.save();
    res.json({ timeZone: provider.timeZone, weeklyAvailability: provider.weeklyAvailability });
  } catch (error) {
    next(error);
  }
}

export async function createCustomerBooking(req, res, next) {
  try {
    const startsAt = new Date(req.body.startsAt);
    if (!Number.isFinite(startsAt.getTime()) || startsAt <= new Date()) {
      return res.status(400).json({ message: "Choose a future available time slot" });
    }

    let createdId;
    try {
      await withTransaction(async (session) => {
        const provider = await findEligibleProvider(req.body.providerId, session);
        if (!provider) throw setHttpError("Professional is no longer available for bookings", 409);
        const service = await findBookableService(provider, req.body.serviceId, session);
        if (!service) throw setHttpError("This service is not available from the selected professional", 409);

        const date = getBookingDate(provider, startsAt);
        if (!isDateWithinBookingWindow(date, provider.timeZone)) throw setHttpError("Choose a date from today through the next 90 days", 400);
        const slots = await getAvailableSlots(provider, service, date, session);
        if (!isAvailableStart(slots, startsAt)) throw setHttpError("That time slot is no longer available", 409);

        const booking = new Booking({
          bookingCode: bookingCode(),
          customerId: req.user._id,
          providerId: provider._id,
          serviceId: service._id,
          serviceName: service.title,
          categoryName: service.category.name,
          startsAt,
          endsAt: new Date(startsAt.getTime() + service.bookingDurationMinutes * 60 * 1000),
          timeZone: provider.timeZone,
          serviceAddress: req.body.serviceAddress,
          instructions: req.body.instructions || "",
          status: "Pending",
          statusHistory: [{ status: "Pending", actorId: req.user._id, note: "Booking request submitted" }]
        });
        await booking.save({ session });
        await reserveBookingSlots(booking, session);
        await addNotifications({
          booking,
          recipients: [provider.userId],
          type: "booking_created",
          title: "New booking request",
          message: `New ${service.title} request (${booking.bookingCode})`,
          session
        });
        createdId = booking._id;
      });
    } catch (error) {
      if (error.code === 11000) return res.status(409).json({ message: "That time slot was just booked. Choose another available slot." });
      throw error;
    }
    const booking = await populateBooking(createdId);
    res.status(201).json({ booking: await makeBookingResponse(booking, "customer") });
  } catch (error) {
    next(error);
  }
}

export async function listCustomerBookings(req, res, next) {
  try {
    const filter = { customerId: req.user._id };
    if (req.query.status) filter.status = req.query.status;
    if (req.query.upcoming === "true") {
      filter.status = { $in: ["Pending", "Accepted"] };
      filter.startsAt = { $gte: new Date() };
    }
    const result = await loadScopedBookings(filter, req.query);
    res.json({
      bookings: await Promise.all(result.bookings.map((booking) => makeBookingResponse(booking, "customer"))),
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
}

export async function listProviderBookings(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id }).select("_id");
    if (!provider) return res.status(404).json({ message: "Provider profile not found" });
    const result = await loadScopedBookings({ providerId: provider._id, ...(req.query.status ? { status: req.query.status } : {}) }, req.query);
    res.json({
      bookings: await Promise.all(result.bookings.map((booking) => makeBookingResponse(booking, "provider"))),
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
}

async function listAdminBookings(req) {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.from || req.query.to) {
    filter.startsAt = {};
    if (req.query.from) filter.startsAt.$gte = new Date(`${req.query.from}T00:00:00.000Z`);
    if (req.query.to) filter.startsAt.$lt = new Date(new Date(`${req.query.to}T00:00:00.000Z`).getTime() + DAY_MS);
  }
  if (req.query.search) {
    const search = req.query.search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const users = await User.find({
      $or: [{ name: { $regex: search, $options: "i" } }, { email: { $regex: search, $options: "i" } }]
    }).select("_id");
    const providers = await Provider.find({ userId: { $in: users.map(({ _id }) => _id) } }).select("_id");
    filter.$or = [
      { bookingCode: { $regex: search, $options: "i" } },
      { customerId: { $in: users.map(({ _id }) => _id) } },
      { providerId: { $in: providers.map(({ _id }) => _id) } }
    ];
  }
  return filter;
}

export async function listAllBookings(req, res, next) {
  try {
    const filter = await listAdminBookings(req);
    const result = await loadScopedBookings(filter, req.query);
    res.json({
      bookings: await Promise.all(result.bookings.map((booking) => makeBookingResponse(booking, "admin"))),
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
}

export async function getAdminBooking(req, res, next) {
  try {
    const booking = await populateBooking(req.params.id);
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    res.json({ booking: await makeBookingResponse(booking, "admin") });
  } catch (error) {
    next(error);
  }
}

async function updateBooking(req, res, {
  expectedProviderId,
  nextStatus,
  reason,
  issueRemarks,
  mode,
  recipients: resolveRecipients,
  notification
}) {
  let bookingId;
  await withTransaction(async (session) => {
    const filter = { _id: req.params.id };
    if (mode === "customer") filter.customerId = req.user._id;
    if (mode === "provider") filter.providerId = expectedProviderId;
    const booking = await Booking.findOne(filter).session(session);
    if (!booking) throw setHttpError("Booking not found", 404);
    if (mode === "customer" && nextStatus === "Cancelled" && !canCustomerCancelBooking(booking)) {
      throw setHttpError("Accepted bookings can only be cancelled at least 24 hours before the start time", 409);
    }
    const now = new Date();
    if (mode === "customer" && ["Completed", "Disputed"].includes(nextStatus) && !canCustomerConfirmCompletion(booking, now)) {
      throw setHttpError("The customer completion response window has expired or this booking is no longer awaiting confirmation", 409);
    }
    const recipients = resolveRecipients
      ? await resolveRecipients(booking, session)
      : await getBookingParticipants(booking, session);
    await transitionBooking({
      booking,
      nextStatus,
      actorId: req.user._id,
      reason,
      issueRemarks,
      recipients,
      type: notification?.type || `booking_${nextStatus.toLowerCase().replaceAll(" ", "_")}`,
      title: notification?.title || `Booking ${nextStatus.toLowerCase()}`,
      message: typeof notification?.message === "function"
        ? notification.message(booking)
        : notification?.message || `Booking ${booking.bookingCode} is now ${nextStatus.toLowerCase()}`,
      now,
      session
    });
    bookingId = booking._id;
  });
  const booking = await populateBooking(bookingId);
  const role = mode === "customer" ? "customer" : mode === "provider" ? "provider" : "admin";
  res.json({ booking: await makeBookingResponse(booking, role) });
}

export async function cancelCustomerBooking(req, res, next) {
  try {
    await updateBooking(req, res, { nextStatus: "Cancelled", reason: req.body.reason || "Cancelled by customer", mode: "customer" });
  } catch (error) {
    next(error);
  }
}

export async function reviewCustomerBooking(req, res, next) {
  try {
    const now = new Date();
    const booking = await Booking.findOneAndUpdate(
      {
        _id: req.params.id,
        customerId: req.user._id,
        status: { $in: ["Completed", "Auto Confirmed"] },
        customerReviewedAt: null
      },
      {
        $set: {
          customerRating: Number(req.body.rating),
          customerReview: req.body.review,
          customerReviewedAt: now
        }
      },
      { new: true, runValidators: true }
    );

    if (!booking) {
      const ownedBooking = await Booking.findOne({ _id: req.params.id, customerId: req.user._id })
        .select("status customerReviewedAt");
      if (!ownedBooking) return res.status(404).json({ message: "Booking not found" });
      if (ownedBooking.customerReviewedAt) return res.status(409).json({ message: "A review has already been submitted for this booking" });
      if (!canCustomerReviewBooking(ownedBooking)) {
        return res.status(409).json({ message: "Reviews are available after a booking is completed or auto confirmed" });
      }
      return res.status(409).json({ message: "The review could not be saved. Refresh the booking and try again." });
    }

    const populatedBooking = await populateBooking(booking._id);
    res.status(201).json({ booking: await makeBookingResponse(populatedBooking, "customer") });
  } catch (error) {
    next(error);
  }
}

export async function acceptProviderBooking(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id }).select("_id");
    if (!provider) return res.status(404).json({ message: "Provider profile not found" });
    await updateBooking(req, res, { expectedProviderId: provider._id, nextStatus: "Accepted", mode: "provider" });
  } catch (error) {
    next(error);
  }
}

export async function rejectProviderBooking(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id }).select("_id");
    if (!provider) return res.status(404).json({ message: "Provider profile not found" });
    await updateBooking(req, res, { expectedProviderId: provider._id, nextStatus: "Rejected", reason: req.body.reason, mode: "provider" });
  } catch (error) {
    next(error);
  }
}

export async function cancelProviderBooking(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id }).select("_id");
    if (!provider) return res.status(404).json({ message: "Provider profile not found" });
    await updateBooking(req, res, { expectedProviderId: provider._id, nextStatus: "Cancelled", reason: req.body.reason || "Cancelled by provider", mode: "provider" });
  } catch (error) {
    next(error);
  }
}

export async function completeProviderBooking(req, res, next) {
  try {
    const provider = await Provider.findOne({ userId: req.user._id }).select("_id");
    if (!provider) return res.status(404).json({ message: "Provider profile not found" });
    const now = new Date();
    let bookingId;
    await withTransaction(async (session) => {
      const booking = await Booking.findOne({ _id: req.params.id, providerId: provider._id }).session(session);
      if (!booking) throw setHttpError("Booking not found", 404);
      if (booking.endsAt > now) throw setHttpError("A service can be marked complete after its scheduled end time", 409);
      await transitionBooking({
        booking,
        nextStatus: "Awaiting Customer Confirmation",
        actorId: req.user._id,
        reason: "Provider marked the service as finished",
        recipients: [booking.customerId],
        type: "booking_completion_confirmation_requested",
        title: "Please confirm your service",
        message: `The provider marked booking ${booking.bookingCode} as finished. Confirm it or report an issue within 24 hours.`,
        now,
        session
      });
      bookingId = booking._id;
    });
    const booking = await populateBooking(bookingId);
    res.json({ booking: await makeBookingResponse(booking, "provider") });
  } catch (error) {
    next(error);
  }
}

export async function confirmCustomerBookingCompletion(req, res, next) {
  try {
    await updateBooking(req, res, {
      nextStatus: "Completed",
      mode: "customer",
      recipients: async (booking, session) => [await getProviderUserId(booking.providerId, session)].filter(Boolean),
      notification: {
        type: "booking_completion_confirmed",
        title: "Service completion confirmed",
        message: "The customer confirmed the service completion"
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function reportCustomerBookingIssue(req, res, next) {
  try {
    await updateBooking(req, res, {
      nextStatus: "Disputed",
      mode: "customer",
      issueRemarks: req.body.remarks,
      recipients: async (booking, session) => {
        const [providerUserId, admins] = await Promise.all([
          getProviderUserId(booking.providerId, session),
          User.find({ role: "admin" }).select("_id").session(session).lean()
        ]);
        if (!admins.length) throw setHttpError("No administrator is configured to receive issue reports", 503);
        return [providerUserId, ...admins.map(({ _id }) => _id)].filter(Boolean);
      },
      notification: {
        type: "booking_completion_disputed",
        title: "Service issue reported",
        message: (booking) => `A customer reported an issue with booking ${booking.bookingCode}`
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function resolveAdminBookingDispute(req, res, next) {
  try {
    await updateBooking(req, res, {
      nextStatus: "Resolved",
      reason: req.body.note,
      mode: "admin",
      notification: {
        type: "booking_dispute_resolved",
        title: "Booking dispute resolved",
        message: (booking) => `An administrator resolved the dispute for booking ${booking.bookingCode}.`
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function cancelAdminBooking(req, res, next) {
  try {
    const booking = await Booking.findById(req.params.id).select("_id");
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    await updateBooking(req, res, { nextStatus: "Cancelled", reason: req.body.reason || "Cancelled by administrator", mode: "admin" });
  } catch (error) {
    next(error);
  }
}
