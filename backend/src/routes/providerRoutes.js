import { Router } from "express";
import { getMyProfile, getPrivateFile, getStatus, submitApplication, updateMyProfile, updatePublicListing, uploadFiles } from "../controllers/providerController.js";
import { publicListingRules } from "../validators/catalogValidators.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { profileRules } from "../validators/providerValidators.js";
import {
  acceptProviderBooking,
  cancelProviderBooking,
  completeProviderBooking,
  getMyAvailability,
  listProviderBookings,
  rejectProviderBooking,
  updateMyAvailability
} from "../controllers/bookingController.js";
import { bookingIdRules, bookingListRules, availabilityRules, cancellationRules, rejectionBookingRules } from "../validators/bookingValidators.js";

const router = Router();
router.use(authenticate, authorize("provider"));
router.get("/me", getMyProfile);
router.put("/me", profileRules, validate, updateMyProfile);
router.patch("/me/public-listing", publicListingRules, validate, updatePublicListing);
router.post("/upload", upload.fields([{ name: "profilePhoto", maxCount: 1 }, { name: "documents", maxCount: 4 }]), uploadFiles);
router.post("/submit", submitApplication);
router.get("/status", getStatus);
router.get("/me/availability", getMyAvailability);
router.put("/me/availability", availabilityRules, validate, updateMyAvailability);
router.get("/me/bookings", bookingListRules, validate, listProviderBookings);
router.patch("/me/bookings/:id/accept", bookingIdRules, validate, acceptProviderBooking);
router.patch("/me/bookings/:id/reject", bookingIdRules, rejectionBookingRules, validate, rejectProviderBooking);
router.patch("/me/bookings/:id/cancel", bookingIdRules, cancellationRules, validate, cancelProviderBooking);
router.patch("/me/bookings/:id/complete", bookingIdRules, validate, completeProviderBooking);
router.get("/files/:filename", getPrivateFile);
export default router;
