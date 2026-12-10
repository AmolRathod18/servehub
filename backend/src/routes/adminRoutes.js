import { Router } from "express";
import { approveProvider, getProvider, getStats, listProviders, rejectProvider } from "../controllers/adminController.js";
import {
  archiveAdminCategory,
  createAdminCategory,
  listAdminCategories,
  updateAdminCategory,
  updateProviderFeatured
} from "../controllers/catalogController.js";
import { getPrivateFile } from "../controllers/providerController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import {
  categoryIdRules,
  createCategoryRules,
  featuredRules,
  providerIdRules,
  updateCategoryRules
} from "../validators/catalogValidators.js";
import { rejectionRules } from "../validators/providerValidators.js";
import {
  cancelAdminBooking,
  getAdminBooking,
  listAllBookings,
  resolveAdminBookingDispute
} from "../controllers/bookingController.js";
import { listAdminServices, updateAdminService } from "../controllers/adminServiceController.js";
import { adminBookingListRules, bookingIdRules, cancellationRules, disputeResolutionRules, serviceIdRules, updateBookableServiceRules } from "../validators/bookingValidators.js";

const router = Router();
router.use(authenticate, authorize("admin"));
router.get("/dashboard/stats", getStats);
router.get("/bookings", adminBookingListRules, validate, listAllBookings);
router.get("/bookings/:id", bookingIdRules, validate, getAdminBooking);
router.patch("/bookings/:id/cancel", bookingIdRules, cancellationRules, validate, cancelAdminBooking);
router.patch("/bookings/:id/resolve-dispute", bookingIdRules, disputeResolutionRules, validate, resolveAdminBookingDispute);
router.get("/services", listAdminServices);
router.patch("/services/:id", serviceIdRules, updateBookableServiceRules, validate, updateAdminService);
router.get("/categories", listAdminCategories);
router.post("/categories", createCategoryRules, validate, createAdminCategory);
router.patch("/categories/:id", updateCategoryRules, validate, updateAdminCategory);
router.delete("/categories/:id", categoryIdRules, validate, archiveAdminCategory);
router.get("/providers", listProviders);
router.get("/providers/:id", getProvider);
router.get("/providers/:providerId/files/:filename", getPrivateFile);
router.patch("/providers/:id/approve", approveProvider);
router.patch("/providers/:id/reject", rejectionRules, validate, rejectProvider);
router.patch("/providers/:id/feature", providerIdRules, featuredRules, validate, updateProviderFeatured);
export default router;
