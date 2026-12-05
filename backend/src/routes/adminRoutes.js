import { Router } from "express";
import { approveProvider, getProvider, getStats, listProviders, rejectProvider } from "../controllers/adminController.js";
import { getPrivateFile } from "../controllers/providerController.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { rejectionRules } from "../validators/providerValidators.js";

const router = Router();
router.use(authenticate, authorize("admin"));
router.get("/dashboard/stats", getStats);
router.get("/providers", listProviders);
router.get("/providers/:id", getProvider);
router.get("/providers/:providerId/files/:filename", getPrivateFile);
router.patch("/providers/:id/approve", approveProvider);
router.patch("/providers/:id/reject", rejectionRules, validate, rejectProvider);
export default router;
