import { body, param, query } from "express-validator";
import { validateWeeklyAvailability } from "../services/availabilityService.js";

export const bookingOptionsRules = [
  param("id").isMongoId().withMessage("Enter a valid professional"),
  query("serviceId").isMongoId().withMessage("Choose a valid service"),
  query("date").matches(/^\d{4}-\d{2}-\d{2}$/).withMessage("Choose a valid service date")
];

export const createBookingRules = [
  body("providerId").isMongoId().withMessage("Choose a valid professional"),
  body("serviceId").isMongoId().withMessage("Choose a valid service"),
  body("startsAt").isISO8601({ strict: true }).withMessage("Choose a valid time slot"),
  body("serviceAddress").trim().isLength({ min: 5, max: 500 }).withMessage("Enter a service location between 5 and 500 characters"),
  body("instructions").optional().trim().isLength({ max: 2000 }).withMessage("Instructions must be 2,000 characters or fewer")
];

export const availabilityRules = [
  body("timeZone").isString().trim().isLength({ min: 1, max: 100 }).withMessage("Choose a time zone"),
  body("weeklyAvailability").custom((weeklyAvailability, { req }) => {
    const error = validateWeeklyAvailability(req.body.timeZone, weeklyAvailability);
    if (error) throw new Error(error);
    return true;
  })
];

export const bookingIdRules = [
  param("id").isMongoId().withMessage("Enter a valid booking")
];

export const cancellationRules = [
  body("reason").optional().trim().isLength({ max: 500 }).withMessage("Cancellation reason must be 500 characters or fewer")
];

export const rejectionBookingRules = [
  body("reason").trim().isLength({ min: 3, max: 500 }).withMessage("Enter a reason between 3 and 500 characters")
];

export const completionIssueRules = [
  body("remarks").trim().isLength({ min: 3, max: 2000 }).withMessage("Describe the issue in 3 to 2,000 characters")
];

export const disputeResolutionRules = [
  body("note").isString().bail().trim().isLength({ min: 3, max: 500 })
    .withMessage("Enter a resolution note between 3 and 500 characters")
];

export const customerReviewRules = [
  body("rating").isInt({ min: 1, max: 5 }).withMessage("Choose a rating from 1 to 5"),
  body("review").trim().isLength({ min: 3, max: 2000 }).withMessage("Write a review between 3 and 2,000 characters")
];

export const bookingListRules = [
  query("bookingId").optional().isString().bail().isMongoId().withMessage("Choose a valid booking"),
  query("status").optional().isIn([
    "Pending",
    "Accepted",
    "Rejected",
    "Cancelled",
    "Awaiting Customer Confirmation",
    "Completed",
    "Auto Confirmed",
    "Disputed",
    "Resolved"
  ]).withMessage("Choose a valid booking status"),
  query("upcoming").optional().isBoolean().withMessage("Upcoming must be true or false"),
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive number"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be between 1 and 50")
];

export const adminBookingListRules = [
  ...bookingListRules,
  query("search").optional().trim().isLength({ max: 100 }).withMessage("Search text must be 100 characters or fewer"),
  query("from").optional().isISO8601({ strict: true }).withMessage("Enter a valid start date"),
  query("to").optional().isISO8601({ strict: true }).bail().custom((to, { req }) => !req.query.from || to >= req.query.from)
    .withMessage("End date must be on or after the start date")
];

export const serviceIdRules = [
  param("id").isMongoId().withMessage("Enter a valid service")
];

export const updateBookableServiceRules = [
  param("id").isMongoId().withMessage("Enter a valid service"),
  body("bookable").optional().isBoolean().withMessage("Bookable must be true or false"),
  body("bookingDurationMinutes").optional().isInt({ min: 30, max: 480 }).custom((value) => value % 30 === 0)
    .withMessage("Booking duration must be in 30-minute increments from 30 minutes to 8 hours")
];
