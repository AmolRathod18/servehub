import { Router } from "express";
import { getMyProfile, getPrivateFile, getStatus, submitApplication, updateMyProfile, updatePublicListing, uploadFiles } from "../controllers/providerController.js";
import { publicListingRules } from "../validators/catalogValidators.js";
import { authenticate, authorize } from "../middleware/auth.js";
import { upload } from "../middleware/upload.js";
import { validate } from "../middleware/validate.js";
import { profileRules } from "../validators/providerValidators.js";

const router = Router();
router.use(authenticate, authorize("provider"));
router.get("/me", getMyProfile);
router.put("/me", profileRules, validate, updateMyProfile);
router.patch("/me/public-listing", publicListingRules, validate, updatePublicListing);
router.post("/upload", upload.fields([{ name: "profilePhoto", maxCount: 1 }, { name: "documents", maxCount: 4 }]), uploadFiles);
router.post("/submit", submitApplication);
router.get("/status", getStatus);
router.get("/files/:filename", getPrivateFile);
export default router;
