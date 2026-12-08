import { Router } from "express";
import {
  getPublicCategory,
  getPublicProvider,
  getPublicProviderPhoto,
  getPublicService,
  listPublicCategories,
  listPublicLocations,
  listPublicProviders,
  listPublicServices,
  searchPublicCatalog
} from "../controllers/catalogController.js";
import { validate } from "../middleware/validate.js";
import { listAvailableSlots, listBookableServices } from "../controllers/bookingController.js";
import {
  catalogQueryRules,
  categorySlugRules,
  locationQueryRules,
  providerIdRules,
  providerQueryRules,
  searchQueryRules,
  serviceSlugRules
} from "../validators/catalogValidators.js";
import { bookingOptionsRules } from "../validators/bookingValidators.js";

const router = Router();

router.get("/categories", listPublicCategories);
router.get("/categories/:slug", categorySlugRules, validate, getPublicCategory);
router.get("/services", catalogQueryRules, validate, listPublicServices);
router.get("/services/:slug", serviceSlugRules, validate, getPublicService);
router.get("/search", searchQueryRules, validate, searchPublicCatalog);
router.get("/locations", locationQueryRules, validate, listPublicLocations);
router.get("/providers", providerQueryRules, validate, listPublicProviders);
router.get("/providers/:id/booking-services", providerIdRules, validate, listBookableServices);
router.get("/providers/:id/availability", bookingOptionsRules, validate, listAvailableSlots);
router.get("/providers/:id/photo", providerIdRules, validate, getPublicProviderPhoto);
router.get("/providers/:id", providerIdRules, validate, getPublicProvider);

export default router;
