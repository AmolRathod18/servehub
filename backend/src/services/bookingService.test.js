import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import Notification from "../models/Notification.js";
import {
  canCustomerCancelBooking,
  canCustomerConfirmCompletion,
  canCustomerReviewBooking,
  isAllowedBookingTransition,
  isAutoConfirmationDue,
  isCompletionReminderDue
} from "./bookingService.js";

test("booking statuses only allow the documented forward transitions", () => {
  assert.equal(isAllowedBookingTransition("Pending", "Accepted"), true);
  assert.equal(isAllowedBookingTransition("Pending", "Rejected"), true);
  assert.equal(isAllowedBookingTransition("Pending", "Cancelled"), true);
  assert.equal(isAllowedBookingTransition("Accepted", "Awaiting Customer Confirmation"), true);
  assert.equal(isAllowedBookingTransition("Accepted", "Cancelled"), true);
  assert.equal(isAllowedBookingTransition("Accepted", "Completed"), false);
  assert.equal(isAllowedBookingTransition("Awaiting Customer Confirmation", "Completed"), true);
  assert.equal(isAllowedBookingTransition("Awaiting Customer Confirmation", "Auto Confirmed"), true);
  assert.equal(isAllowedBookingTransition("Awaiting Customer Confirmation", "Disputed"), true);
  assert.equal(isAllowedBookingTransition("Awaiting Customer Confirmation", "Cancelled"), false);
  assert.equal(isAllowedBookingTransition("Rejected", "Accepted"), false);
  assert.equal(isAllowedBookingTransition("Cancelled", "Completed"), false);
  assert.equal(isAllowedBookingTransition("Completed", "Cancelled"), false);
  assert.equal(isAllowedBookingTransition("Disputed", "Completed"), false);
  assert.equal(isAllowedBookingTransition("Disputed", "Resolved"), true);
  assert.equal(isAllowedBookingTransition("Accepted", "Resolved"), false);
  assert.equal(isAllowedBookingTransition("Resolved", "Resolved"), false);
});

test("customer cancellation follows the pending and 24-hour accepted-booking rules", () => {
  const now = new Date("2030-01-01T00:00:00.000Z");
  assert.equal(canCustomerCancelBooking({ status: "Pending", startsAt: new Date("2030-01-01T01:00:00Z") }, now), true);
  assert.equal(canCustomerCancelBooking({ status: "Accepted", startsAt: new Date("2030-01-02T00:00:00Z") }, now), true);
  assert.equal(canCustomerCancelBooking({ status: "Accepted", startsAt: new Date("2030-01-01T23:59:59Z") }, now), false);
  assert.equal(canCustomerCancelBooking({ status: "Completed", startsAt: new Date("2030-01-02T00:00:00Z") }, now), false);
});

test("completion confirmation is available only before the persisted response deadline", () => {
  const now = new Date("2030-01-01T12:00:00.000Z");
  const booking = {
    status: "Awaiting Customer Confirmation",
    completionConfirmationDueAt: new Date("2030-01-02T12:00:00.000Z"),
    completionReminderSentAt: null
  };

  assert.equal(canCustomerConfirmCompletion(booking, now), true);
  assert.equal(isCompletionReminderDue(booking, new Date("2030-01-02T00:00:00.000Z")), true);
  assert.equal(isCompletionReminderDue(booking, new Date("2030-01-01T23:59:59.999Z")), false);
  assert.equal(isCompletionReminderDue({ ...booking, completionReminderSentAt: now }, new Date("2030-01-02T00:00:00.000Z")), false);
  assert.equal(isAutoConfirmationDue(booking, now), false);
  assert.equal(canCustomerConfirmCompletion(booking, booking.completionConfirmationDueAt), false);
  assert.equal(isAutoConfirmationDue(booking, booking.completionConfirmationDueAt), true);
  assert.equal(canCustomerConfirmCompletion({ ...booking, status: "Completed" }, now), false);
});

test("customer reviews are limited to completed bookings and can only be submitted once", () => {
  assert.equal(canCustomerReviewBooking({ status: "Completed", customerReviewedAt: null }), true);
  assert.equal(canCustomerReviewBooking({ status: "Auto Confirmed", customerReviewedAt: null }), true);
  assert.equal(canCustomerReviewBooking({ status: "Disputed", customerReviewedAt: null }), false);
  assert.equal(canCustomerReviewBooking({ status: "Awaiting Customer Confirmation", customerReviewedAt: null }), false);
  assert.equal(canCustomerReviewBooking({ status: "Completed", customerReviewedAt: new Date() }), false);
});

test("booking and notification schemas accept system auto-confirmation and dispute records", () => {
  const bookingData = {
    bookingCode: "SH-20300101-12345678",
    customerId: new mongoose.Types.ObjectId(),
    providerId: new mongoose.Types.ObjectId(),
    serviceId: new mongoose.Types.ObjectId(),
    serviceName: "Home cleaning",
    categoryName: "Home Cleaning",
    startsAt: new Date("2030-01-01T10:00:00Z"),
    endsAt: new Date("2030-01-01T11:00:00Z"),
    timeZone: "UTC",
    serviceAddress: "10 Main Street",
    statusHistory: [{ status: "Auto Confirmed", actorType: "system", note: "Automatically confirmed" }]
  };
  const systemBooking = new Booking(bookingData);
  const missingUserActor = new Booking({
    ...bookingData,
    statusHistory: [{ status: "Completed", actorType: "user" }]
  });

  assert.equal(systemBooking.validateSync(), undefined);
  assert.ok(missingUserActor.validateSync().errors["statusHistory.0.actorId"]);
  assert.ok(Booking.schema.path("status").enumValues.includes("Awaiting Customer Confirmation"));
  assert.ok(Booking.schema.path("status").enumValues.includes("Disputed"));
  assert.ok(Notification.schema.path("type").enumValues.includes("booking_completion_reminder"));
  assert.ok(Notification.schema.path("type").enumValues.includes("booking_auto_confirmed"));
});
