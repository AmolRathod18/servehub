import { notificationEmailConfig, queueApplicationEmail } from "../services/emailNotifications.js";
import { withTransaction } from "../services/bookingService.js";

import Provider from "../models/Provider.js";
import Booking from "../models/Booking.js";
import ServiceCategory from "../models/ServiceCategory.js";
import User from "../models/User.js";
import { getSubmissionIssues } from "../services/applicationService.js";
import { buildLocationFilter } from "../services/providerQueryService.js";

export async function getStats(_req, res, next) {
  try {
    const [total, statuses, bookingStatuses] = await Promise.all([
      Provider.countDocuments(),
      Provider.aggregate([{ $group: { _id: "$applicationStatus", count: { $sum: 1 } } }]),
      Booking.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }])
    ]);
    const counts = Object.fromEntries(statuses.map(({ _id, count }) => [_id, count]));
    const bookingCounts = Object.fromEntries(bookingStatuses.map(({ _id, count }) => [_id, count]));
    res.json({
      totalProviders: total,
      pendingApplications: counts.Pending || 0,
      approvedProviders: counts.Approved || 0,
      rejectedApplications: counts.Rejected || 0,
      draftProfiles: counts.Draft || 0,
      totalBookings: bookingStatuses.reduce((sum, { count }) => sum + count, 0),
      pendingBookings: bookingCounts.Pending || 0,
      acceptedBookings: bookingCounts.Accepted || 0,
      awaitingCustomerConfirmation: bookingCounts["Awaiting Customer Confirmation"] || 0,
      completedBookings: (bookingCounts.Completed || 0) + (bookingCounts["Auto Confirmed"] || 0),
      disputedBookings: bookingCounts.Disputed || 0,
      closedBookings: (bookingCounts.Rejected || 0) + (bookingCounts.Cancelled || 0)
    });
  } catch (error) {
    next(error);
  }
}

export async function listProviders(req, res, next) {
  try {
    const page = Math.max(1, Number.parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, Number.parseInt(req.query.limit, 10) || 10));
    const filter = {};
    if (req.query.status && !["Draft", "Pending", "Approved", "Rejected"].includes(req.query.status)) {
      return res.status(400).json({ message: "Invalid application status filter" });
    }
    const category = String(req.query.category || "").trim();
    if (category) {
      if (category.length > 80 || !(await ServiceCategory.exists({ name: category }))) {
        return res.status(400).json({ message: "Invalid service category filter" });
      }
    }
    const location = String(req.query.location || "").trim();
    if (location.length > 100) {
      return res.status(400).json({ message: "Location filter must be 100 characters or fewer" });
    }
    if (req.query.status) filter.applicationStatus = req.query.status;
    if (category) filter.serviceCategories = category;
    Object.assign(filter, buildLocationFilter(location));
    const search = String(req.query.search || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const userFilter = search
      ? { $or: [{ name: { $regex: search, $options: "i" } }, { email: { $regex: search, $options: "i" } }] }
      : null;
    const matchingUsers = userFilter ? await User.find(userFilter).select("_id") : null;
    if (matchingUsers) filter.userId = { $in: matchingUsers.map((user) => user._id) };

    const [providers, total] = await Promise.all([
      Provider.find(filter).populate("userId", "name email").populate("reviewedBy", "name email")
        .sort({ submittedAt: -1, updatedAt: -1 }).skip((page - 1) * limit).limit(limit),
      Provider.countDocuments(filter)
    ]);
    res.json({ providers, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
  } catch (error) {
    next(error);
  }
}

export async function getProvider(req, res, next) {
  try {
    const provider = await Provider.findById(req.params.id)
      .populate("userId", "name email createdAt")
      .populate("reviewedBy", "name email")
      .populate("reviewHistory.reviewedBy", "name email");
    if (!provider) return res.status(404).json({ message: "Provider not found" });
    res.json({ provider });
  } catch (error) {
    next(error);
  }
}

export async function approveProvider(req, res, next) {
  try {
    const update = async (session) => {
      const provider = await Provider.findById(req.params.id).session(session || null);
      if (!provider) return { status: 404, body: { message: "Provider not found" } };
      if (provider.applicationStatus !== "Pending") return { status: 409, body: { message: "Only pending applications can be approved" } };
      const issues = getSubmissionIssues(provider);
      if (issues.length) return { status: 400, body: { message: "Application is incomplete", errors: issues } };
      provider.applicationStatus = "Approved";
      provider.rejectionRemarks = "";
      provider.reviewedAt = new Date();
      provider.reviewedBy = req.user.id;
      provider.reviewHistory.push({ action: "Approved", remarks: "", reviewedAt: provider.reviewedAt, reviewedBy: req.user.id });
      await provider.save({ session });
      if (session) await queueApplicationEmail({ provider, type: "application_approved", session });
      return { status: 200, body: { provider } };
    };
    const { status, body } = notificationEmailConfig() ? await withTransaction(update) : await update();
    res.status(status).json(body);
  } catch (error) {
    next(error);
  }
}

export async function rejectProvider(req, res, next) {
  try {
    const update = async (session) => {
      const provider = await Provider.findById(req.params.id).session(session || null);
      if (!provider) return { status: 404, body: { message: "Provider not found" } };
      if (provider.applicationStatus !== "Pending") return { status: 409, body: { message: "Only pending applications can be rejected" } };
      provider.applicationStatus = "Rejected";
      provider.rejectionRemarks = req.body.remarks.trim();
      provider.reviewedAt = new Date();
      provider.reviewedBy = req.user.id;
      provider.reviewHistory.push({
        action: "Rejected",
        remarks: provider.rejectionRemarks,
        reviewedAt: provider.reviewedAt,
        reviewedBy: req.user.id
      });
      await provider.save({ session });
      if (session) await queueApplicationEmail({ provider, type: "application_rejected", session });
      return { status: 200, body: { provider } };
    };
    const { status, body } = notificationEmailConfig() ? await withTransaction(update) : await update();
    res.status(status).json(body);
  } catch (error) {
    next(error);
  }
}
