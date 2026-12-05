import { body } from "express-validator";
import { SERVICE_CATEGORIES } from "../models/Provider.js";

export const profileRules = [
  body("phone").optional().trim().isLength({ max: 30 }),
  body("address").optional().trim().isLength({ max: 300 }),
  body("city").optional().trim().isLength({ max: 100 }),
  body("state").optional().trim().isLength({ max: 100 }),
  body("serviceCategories").optional().isArray().withMessage("Service categories must be a list"),
  body("serviceCategories.*").optional().isIn(SERVICE_CATEGORIES).withMessage("Choose a valid service category"),
  body("skills").optional().isArray().withMessage("Skills must be a list"),
  body("experience").optional().isInt({ min: 0, max: 80 }).withMessage("Experience must be between 0 and 80 years"),
  body("description").optional().trim().isLength({ max: 1500 }),
  body("serviceLocation").optional().trim().isLength({ max: 300 }),
  body("workExperience").optional().isArray().withMessage("Work experience must be a list")
];

export const rejectionRules = [
  body("remarks").trim().isLength({ min: 5, max: 1000 }).withMessage("Rejection remarks must be 5–1000 characters")
];
