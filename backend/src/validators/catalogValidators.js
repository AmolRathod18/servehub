import { body, query, param } from "express-validator";

export const categorySlugRules = [
  param("slug").matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage("Enter a valid category")
];

export const serviceSlugRules = [
  param("slug").matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage("Enter a valid service")
];

export const catalogQueryRules = [
  query("query").optional().trim().isLength({ max: 100 }).withMessage("Search text must be 100 characters or fewer"),
  query("category").optional({ values: "falsy" }).matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage("Choose a valid category"),
  query("location").optional().trim().isLength({ max: 100 }).withMessage("Location must be 100 characters or fewer"),
  query("sort").optional().isIn(["featured", "name_asc", "name_desc", "newest", "price_asc"])
    .withMessage("Choose a valid sort order"),
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive number"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be between 1 and 50")
];

export const providerQueryRules = [
  query("serviceSlug").optional({ values: "falsy" }).matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).isLength({ max: 120 }).withMessage("Choose a valid service"),
  query("query").optional().trim().isLength({ max: 100 }).withMessage("Search text must be 100 characters or fewer"),
  query("category").optional({ values: "falsy" }).matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).withMessage("Choose a valid category"),
  query("location").optional().trim().isLength({ max: 100 }).withMessage("Location must be 100 characters or fewer"),
  query("sort").optional().isIn(["newest", "experience_desc"]).withMessage("Choose a valid sort order"),
  query("featured").optional().isBoolean().withMessage("Featured must be true or false"),
  query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive number"),
  query("limit").optional().isInt({ min: 1, max: 50 }).withMessage("Limit must be between 1 and 50")
];

export const searchQueryRules = [
  query("q").trim().isLength({ min: 1, max: 100 }).withMessage("Enter a search term of 1–100 characters")
];

export const locationQueryRules = [
  query("serviceSlug").optional({ values: "falsy" }).matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).isLength({ max: 120 }).withMessage("Choose a valid service"),
  query("category").optional({ values: "falsy" }).matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).isLength({ max: 120 }).withMessage("Choose a valid category"),
  query("q").optional().trim().isLength({ max: 100 }).withMessage("Location search must be 100 characters or fewer")
];

export const providerIdRules = [
  param("id").isMongoId().withMessage("Enter a valid provider")
];

export const categoryIdRules = [
  param("id").isMongoId().withMessage("Enter a valid category")
];

export const featuredRules = [
  body("featured").isBoolean().withMessage("Featured must be true or false")
];

export const createCategoryRules = [
  body("name").trim().isLength({ min: 2, max: 80 }).withMessage("Category name must be 2–80 characters"),
  body("description").trim().isLength({ min: 10, max: 500 }).withMessage("Description must be 10–500 characters"),
  body("imageUrl").isURL({ protocols: ["https"], require_protocol: true }).withMessage("Use a valid HTTPS image URL"),
  body("featured").optional().isBoolean().withMessage("Featured must be true or false"),
  body("sortOrder").optional().isInt({ min: 0, max: 10000 }).withMessage("Sort order must be a non-negative number")
];

export const updateCategoryRules = [
  param("id").isMongoId().withMessage("Enter a valid category"),
  body("description").optional().trim().isLength({ min: 10, max: 500 }).withMessage("Description must be 10–500 characters"),
  body("imageUrl").optional().isURL({ protocols: ["https"], require_protocol: true }).withMessage("Use a valid HTTPS image URL"),
  body("active").optional().isBoolean().withMessage("Active must be true or false"),
  body("featured").optional().isBoolean().withMessage("Featured must be true or false"),
  body("sortOrder").optional().isInt({ min: 0, max: 10000 }).withMessage("Sort order must be a non-negative number")
];

export const publicListingRules = [
  body("enabled").isBoolean().withMessage("Public listing must be true or false")
];
