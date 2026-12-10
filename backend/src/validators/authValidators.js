import { body } from "express-validator";

export const registerRules = [
  body("name").trim().isLength({ min: 2, max: 100 }).withMessage("Name must be 2–100 characters"),
  body("email").trim().isEmail().withMessage("Enter a valid email address"),
  body("phone").trim().isLength({ min: 7, max: 30 }).withMessage("Enter a valid phone number"),
  body("password").isLength({ min: 8, max: 72 }).withMessage("Password must be at least 8 characters")
];

export const loginRules = [
  body("email").trim().isEmail().withMessage("Enter a valid email address"),
  body("password").notEmpty().withMessage("Password is required")
];

export const googleAuthRules = [
  body("credential").isString().isLength({ min: 50, max: 8192 }).withMessage("A valid Google credential is required"),
  body("role").optional().isIn(["customer", "provider"]).withMessage("Choose customer or provider")
];

export const forgotPasswordRules = [
  body("email").isString().bail().trim().isEmail().isLength({ max: 254 }).withMessage("Enter a valid email address")
];

export const resetPasswordRules = [
  body("token").isString().bail().matches(/^[a-f0-9]{64}$/).withMessage("This reset link is invalid or has expired. Request a new one."),
  body("password").isString().withMessage("Enter a new password").bail().isLength({ min: 8 }).withMessage("Use at least 8 characters").bail().custom((value) => Buffer.byteLength(value, "utf8") <= 72)
    .withMessage("Choose a password at least 8 characters long and at most 72 bytes")
];
