import { Router } from "express";
import {
  cancelCustomerBooking,
  confirmCustomerBookingCompletion,
  createCustomerBooking,
  listCustomerBookings,
  reportCustomerBookingIssue,
  reviewCustomerBooking
} from "../controllers/bookingController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  bookingIdRules,
  bookingListRules,
  cancellationRules,
  completionIssueRules,
  createBookingRules,
  customerReviewRules
} from "../validators/bookingValidators.js";

const router = Router();
router.use(authenticate, authorize("customer"));
router.post("/bookings", createBookingRules, validate, createCustomerBooking);
router.get("/bookings", bookingListRules, validate, listCustomerBookings);
router.patch("/bookings/:id/cancel", bookingIdRules, cancellationRules, validate, cancelCustomerBooking);
router.patch("/bookings/:id/confirm-completion", bookingIdRules, validate, confirmCustomerBookingCompletion);
router.patch("/bookings/:id/report-issue", bookingIdRules, completionIssueRules, validate, reportCustomerBookingIssue);
router.post("/bookings/:id/review", bookingIdRules, customerReviewRules, validate, reviewCustomerBooking);
export default router;
