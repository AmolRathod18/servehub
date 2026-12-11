import fs from "node:fs/promises";
import mongoose from "mongoose";
import Provider from "../models/Provider.js";
import ServiceCategory from "../models/ServiceCategory.js";
import ServiceCatalogItem from "../models/ServiceCatalogItem.js";
import User from "../models/User.js";
import { durableUploadsEnabled, getDurableUpload, legacyUploadPath } from "../services/uploadStorage.js";
import {
  buildPublicProviderLocationFilter,
  buildLocationSuggestion,
  parseCatalogPagination,
  serializePublicProvider
} from "../services/catalogQueryService.js";
import { slugify } from "../services/catalogService.js";

function escapedRegex(value) {
  return String(value || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function paginationResponse(page, limit, total) {
  return { page, limit, total, pages: Math.ceil(total / limit) };
}

export async function listPublicCategories(_req, res, next) {
  try {
    const categories = await ServiceCategory.find({ active: true, isPublic: true })
      .sort({ featured: -1, sortOrder: 1, name: 1 })
      .select("name slug description imageUrl featured sortOrder");
    res.json({ categories });
  } catch (error) {
    next(error);
  }
}

export async function getPublicCategory(req, res, next) {
  try {
    const category = await ServiceCategory.findOne({
      slug: req.params.slug,
      active: true,
      isPublic: true
    }).select("name slug description imageUrl featured sortOrder");
    if (!category) return res.status(404).json({ message: "Category not found" });
    res.json({ category });
  } catch (error) {
    next(error);
  }
}

export async function listPublicServices(req, res, next) {
  try {
    const { page, limit } = parseCatalogPagination(req.query, 12);
    const categoryFilter = req.query.category
      ? await ServiceCategory.findOne({ slug: req.query.category, active: true, isPublic: true }).select("_id")
      : null;
    if (req.query.category && !categoryFilter) return res.status(404).json({ message: "Category not found" });

    const publicCategories = await ServiceCategory.find({ active: true, isPublic: true }).select("_id");
    const filter = {
      active: true,
      category: categoryFilter?._id || { $in: publicCategories.map(({ _id }) => _id) }
    };
    const search = escapedRegex(req.query.query);
    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } }
      ];
    }

    const sorts = {
      featured: { featured: -1, sortOrder: 1, title: 1 },
      name_asc: { title: 1 },
      name_desc: { title: -1 },
      newest: { createdAt: -1 },
      price_asc: { startingPrice: 1, title: 1 }
    };
    const sort = sorts[req.query.sort] || sorts.featured;
    const [services, total] = await Promise.all([
      ServiceCatalogItem.find(filter).populate({
        path: "category",
        match: { active: true, isPublic: true },
        select: "name slug"
      }).sort(sort).skip((page - 1) * limit).limit(limit),
      ServiceCatalogItem.countDocuments(filter)
    ]);
    const visibleServices = services.filter((service) => service.category);
    res.json({
      services: visibleServices,
      pagination: paginationResponse(page, limit, total)
    });
  } catch (error) {
    next(error);
  }
}

export async function getPublicService(req, res, next) {
  try {
    const service = await ServiceCatalogItem.findOne({ slug: req.params.slug, active: true })
      .populate({ path: "category", match: { active: true, isPublic: true }, select: "name slug description imageUrl" });
    if (!service?.category) return res.status(404).json({ message: "Service not found" });
    res.json({ service });
  } catch (error) {
    next(error);
  }
}

export async function searchPublicCatalog(req, res, next) {
  try {
    const search = escapedRegex(req.query.q);
    const [categories, services] = await Promise.all([
      ServiceCategory.find({
        active: true,
        isPublic: true,
        $or: [{ name: { $regex: search, $options: "i" } }, { description: { $regex: search, $options: "i" } }]
      }).sort({ featured: -1, sortOrder: 1 }).limit(5).select("name slug imageUrl"),
      ServiceCatalogItem.find({
        active: true,
        $or: [{ title: { $regex: search, $options: "i" } }, { description: { $regex: search, $options: "i" } }]
      }).populate({
        path: "category",
        match: { active: true, isPublic: true },
        select: "name slug"
      }).sort({ featured: -1, sortOrder: 1 }).limit(8).select("title slug imageUrl category")
    ]);
    res.json({
      categories,
      services: services.filter((service) => service.category)
    });
  } catch (error) {
    next(error);
  }
}

async function selectedCatalogCategory(categorySlug, serviceSlug) {
  if (!categorySlug && !serviceSlug) return null;
  const filter = { active: true, isPublic: true };
  if (categorySlug) filter.slug = categorySlug;
  if (serviceSlug) {
    const service = await ServiceCatalogItem.findOne({ slug: serviceSlug, active: true }).select("category");
    if (!service) return null;
    filter._id = service.category;
  }
  return ServiceCategory.findOne(filter).select("name");
}

export async function listPublicLocations(req, res, next) {
  try {
    const { q, category, serviceSlug } = req.query;
    const match = {
      applicationStatus: "Approved",
      publicListingEnabled: true,
      ...buildPublicProviderLocationFilter(q, { prefix: true })
    };
    if (category || serviceSlug) {
      const selected = await selectedCatalogCategory(category, serviceSlug);
      if (!selected) return res.json({ locations: [] });
      match.serviceCategories = selected.name;
    }
    const rows = await Provider.aggregate([
      { $match: match },
      { $match: { city: { $type: "string", $ne: "" } } },
      { $group: {
        _id: { city: "$city", state: "$state", country: "$country" },
        serviceLocation: { $first: "$serviceLocation" }
      } },
      { $sort: { "_id.city": 1, "_id.state": 1 } },
      { $limit: 12 },
      { $project: { _id: 0, city: "$_id.city", state: "$_id.state", country: "$_id.country", serviceLocation: 1 } }
    ]);
    const seen = new Set();
    const locations = rows.map((row) => buildLocationSuggestion(q, row)).filter((row) => {
      if (!row?.value || seen.has(row.value.toLowerCase())) return false;
      seen.add(row.value.toLowerCase());
      return true;
    });
    res.json({ locations });
  } catch (error) {
    next(error);
  }
}

async function getMatchingUserIds(search) {
  if (!search) return null;
  const users = await User.find({ name: { $regex: escapedRegex(search), $options: "i" } }).select("_id");
  return users.map(({ _id }) => _id);
}

export async function listPublicProviders(req, res, next) {
  try {
    const { page, limit } = parseCatalogPagination(req.query, 12);
    const filter = { applicationStatus: "Approved", publicListingEnabled: true };
    if (req.query.featured === "true") filter.isFeatured = true;
    const { category, serviceSlug } = req.query;
    if (category || serviceSlug) {
      const selected = await selectedCatalogCategory(category, serviceSlug);
      if (!selected) return res.status(404).json({ message: "The selected service or category is no longer available." });
      filter.serviceCategories = selected.name;
    }
    Object.assign(filter, buildPublicProviderLocationFilter(req.query.location));
    const matchingUserIds = await getMatchingUserIds(req.query.query);
    if (matchingUserIds) filter.userId = { $in: matchingUserIds };

    const sort = req.query.sort === "experience_desc"
      ? { experience: -1, reviewedAt: -1 }
      : { reviewedAt: -1, createdAt: -1 };
    const [providers, total] = await Promise.all([
      Provider.find(filter).populate("userId", "name").sort(sort).skip((page - 1) * limit).limit(limit),
      Provider.countDocuments(filter)
    ]);
    res.json({
      providers: providers.map(serializePublicProvider),
      pagination: paginationResponse(page, limit, total)
    });
  } catch (error) {
    next(error);
  }
}

export async function getPublicProvider(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Professional not found" });
    const provider = await Provider.findOne({
      _id: req.params.id,
      applicationStatus: "Approved",
      publicListingEnabled: true
    }).populate("userId", "name");
    if (!provider) return res.status(404).json({ message: "Professional not found" });
    res.json({ provider: serializePublicProvider(provider) });
  } catch (error) {
    next(error);
  }
}

export async function getPublicProviderPhoto(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Photo not found" });
    const provider = await Provider.findOne({
      _id: req.params.id,
      applicationStatus: "Approved",
      publicListingEnabled: true
    }).select("profilePhoto");
    if (!provider?.profilePhoto || !provider.profilePhoto.mimetype.startsWith("image/")) {
      return res.status(404).json({ message: "Photo not found" });
    }

    res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
    const content = durableUploadsEnabled() ? await getDurableUpload(provider._id, provider.profilePhoto, "photo") : null;
    if (content) {
      res.type(provider.profilePhoto.mimetype);
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(content);
    }
    const photoPath = legacyUploadPath(provider.profilePhoto.filename);
    try {
      await fs.access(photoPath);
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      res.setHeader("Cache-Control", "no-store");
      return res.status(404).json({ message: "Photo not found" });
    }

    res.type(provider.profilePhoto.mimetype);
    res.setHeader("Cache-Control", "public, max-age=300");
    res.sendFile(photoPath, (error) => {
      if (error && !res.headersSent) {
        res.setHeader("Cache-Control", "no-store");
        res.status(error.statusCode === 404 ? 404 : 500).json({ message: "Unable to read profile photo" });
      }
    });
  } catch (error) {
    next(error);
  }
}

export async function listAdminCategories(_req, res, next) {
  try {
    const categories = await ServiceCategory.find().sort({ sortOrder: 1, name: 1 });
    res.json({ categories });
  } catch (error) {
    next(error);
  }
}

export async function createAdminCategory(req, res, next) {
  try {
    const name = req.body.name.trim();
    const slug = slugify(name);
    if (!slug) return res.status(400).json({ message: "Category name must include letters or numbers" });
    const category = await ServiceCategory.create({
      name,
      slug,
      description: req.body.description.trim(),
      imageUrl: req.body.imageUrl,
      featured: req.body.featured === true || req.body.featured === "true",
      sortOrder: Number(req.body.sortOrder) || 0,
      active: true,
      isPublic: true
    });
    res.status(201).json({ category });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ message: "A category with this name already exists" });
    next(error);
  }
}

export async function updateAdminCategory(req, res, next) {
  try {
    const allowedFields = ["description", "imageUrl", "active", "featured", "sortOrder"];
    const updates = {};
    for (const field of allowedFields) {
      if (Object.hasOwn(req.body, field)) updates[field] = field === "sortOrder" ? Number(req.body[field]) : req.body[field];
    }
    const category = await ServiceCategory.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    });
    if (!category) return res.status(404).json({ message: "Category not found" });
    res.json({ category });
  } catch (error) {
    next(error);
  }
}

export async function archiveAdminCategory(req, res, next) {
  try {
    const category = await ServiceCategory.findByIdAndUpdate(
      req.params.id,
      { active: false, featured: false },
      { new: true }
    );
    if (!category) return res.status(404).json({ message: "Category not found" });
    res.json({ category, message: "Category archived; existing provider profiles are unchanged" });
  } catch (error) {
    next(error);
  }
}

export async function updateProviderFeatured(req, res, next) {
  try {
    const { featured } = req.body;
    const provider = await Provider.findById(req.params.id);
    if (!provider) return res.status(404).json({ message: "Provider not found" });
    if (provider.applicationStatus !== "Approved" || !provider.publicListingEnabled) {
      return res.status(409).json({ message: "Only approved public profiles can be featured" });
    }
    provider.isFeatured = featured;
    await provider.save();
    await provider.populate("userId", "name email");
    res.json({ provider });
  } catch (error) {
    next(error);
  }
}
