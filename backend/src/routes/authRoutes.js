import { Router } from "express";
import { googleAuth, login, me, register, registerCustomer } from "../controllers/authController.js";
import { forgotPassword, resetPassword } from "../controllers/passwordResetController.js";
import { passwordResetLimit } from "../middleware/passwordResetLimit.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { forgotPasswordRules, googleAuthRules, loginRules, registerRules, resetPasswordRules } from "../validators/authValidators.js";

const router = Router();
router.post("/register", registerRules, validate, register);
router.post("/register/customer", registerRules, validate, registerCustomer);
router.post("/login", loginRules, validate, login);
router.post("/google", googleAuthRules, validate, googleAuth);
router.post("/forgot-password", passwordResetLimit({ max: 40 }), forgotPasswordRules, validate, forgotPassword);
router.post("/reset-password", passwordResetLimit(), resetPasswordRules, validate, resetPassword);
router.get("/me", authenticate, me);
export default router;
