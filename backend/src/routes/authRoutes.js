import { Router } from "express";
import { login, me, register, registerCustomer } from "../controllers/authController.js";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { loginRules, registerRules } from "../validators/authValidators.js";

const router = Router();
router.post("/register", registerRules, validate, register);
router.post("/register/customer", registerRules, validate, registerCustomer);
router.post("/login", loginRules, validate, login);
router.get("/me", authenticate, me);
export default router;
