import fs from "node:fs/promises";
import path from "node:path";
import Provider, { DOCUMENT_TYPES } from "../models/Provider.js";
import ServiceCategory from "../models/ServiceCategory.js";
import { uploadDirectory } from "../middleware/upload.js";
import {
  canSubmitApplication,
  getSubmissionIssues,
  isProfileEditable,
  serializeFile
} from "../services/applicationService.js";

const allowedProfileFields = [
  "phone", "dateOfBirth", "address", "country", "city", "state", "serviceCategories", "skills", "experience",
  "workExperience", "description", "serviceLocation"
];

async function findMine(userId) {
  const provider = await Provider.findOne({ userId });
  if (!provider) {
    const error = new Error("Provider profile not found");
    error.status = 404;
    throw error;
  }
  return provider;
}

export async function getMyProfile(req, res, next) {
  try {
    const provider = await findMine(req.user.id);
    res.json({ provider: { ...provider.toObject(), user: { name: req.user.name, email: req.user.email } } });
  } catch (error) {
    next(error);
  }
}

export async function updateMyProfile(req, res, next) {
  try {
    const provider = await findMine(req.user.id);
    if (!isProfileEditable(provider.applicationStatus)) {
      return res.status(409).json({ message: "This application cannot be edited in its current status" });
    }
    if (Array.isArray(req.body.serviceCategories)) {
      const activeCategories = await ServiceCategory.find({
        name: { $in: req.body.serviceCategories },
        active: true
      }).select("name");
      const allowedCategories = new Set([
        ...activeCategories.map(({ name }) => name),
        ...provider.serviceCategories
      ]);
      if (req.body.serviceCategories.some((category) => !allowedCategories.has(category))) {
        return res.status(400).json({ message: "Choose an active service category" });
      }
    }
    for (const field of allowedProfileFields) {
      if (Object.hasOwn(req.body, field)) provider[field] = req.body[field];
    }
    await provider.save();
    res.json({ provider });
  } catch (error) {
    next(error);
  }
}

export async function updatePublicListing(req, res, next) {
  try {
    const provider = await findMine(req.user.id);
    provider.publicListingEnabled = req.body.enabled;
    if (!provider.publicListingEnabled) provider.isFeatured = false;
    await provider.save();
    res.json({
      publicListingEnabled: provider.publicListingEnabled,
      applicationStatus: provider.applicationStatus
    });
  } catch (error) {
    next(error);
  }
}

export async function uploadFiles(req, res, next) {
  try {
    const provider = await findMine(req.user.id);
    const incomingFiles = (req.files?.profilePhoto || []).concat(req.files?.documents || []);
    if (!incomingFiles.length) return res.status(400).json({ message: "Choose a profile photo or identity document to upload" });
    if (!isProfileEditable(provider.applicationStatus)) {
      await Promise.all(incomingFiles.map((file) => fs.unlink(file.path)));
      return res.status(409).json({ message: "Files cannot be changed in this application status" });
    }
    const photo = req.files?.profilePhoto?.[0];
    const documents = req.files?.documents || [];
    const documentType = req.body.documentType || "identity";
    if (documents.length && !DOCUMENT_TYPES.includes(documentType)) {
      await Promise.all(incomingFiles.map((file) => fs.unlink(file.path)));
      return res.status(400).json({ message: "Choose a valid document type" });
    }
    if (provider.documents.length + documents.length > 4) {
      await Promise.all(incomingFiles.map((file) => fs.unlink(file.path)));
      return res.status(400).json({ message: "You can upload a maximum of four identity documents" });
    }
    if (photo) {
      if (!photo.mimetype.startsWith("image/")) {
        await Promise.all(incomingFiles.map((file) => fs.unlink(file.path)));
        return res.status(400).json({ message: "Profile photo must be an image" });
      }
      const previousPhoto = provider.profilePhoto?.filename;
      provider.profilePhoto = serializeFile(photo);
      for (const file of documents) provider.documents.push(serializeFile(file, documentType));
      try {
        await provider.save();
      } catch (error) {
        await Promise.all(incomingFiles.map((file) => fs.unlink(file.path).catch(() => {})));
        throw error;
      }
      if (previousPhoto) await fs.unlink(path.join(uploadDirectory, previousPhoto)).catch(() => {});
      return res.status(201).json({ profilePhoto: provider.profilePhoto, documents: provider.documents });
    }
    for (const file of documents) provider.documents.push(serializeFile(file, documentType));
    try {
      await provider.save();
    } catch (error) {
      await Promise.all(incomingFiles.map((file) => fs.unlink(file.path).catch(() => {})));
      throw error;
    }
    res.status(201).json({
      profilePhoto: provider.profilePhoto,
      documents: provider.documents
    });
  } catch (error) {
    next(error);
  }
}

export async function getPrivateFile(req, res, next) {
  try {
    const provider = req.user.role === "provider"
      ? await Provider.findOne({ userId: req.user.id })
      : await Provider.findById(req.params.providerId);
    if (!provider) return res.status(404).json({ message: "Provider not found" });
    const files = [provider.profilePhoto, ...provider.documents].filter(Boolean);
    if (!files.some((file) => file.filename === req.params.filename)) {
      return res.status(404).json({ message: "File not found" });
    }
    const file = files.find((item) => item.filename === req.params.filename);
    res.type(file.mimetype);
    res.setHeader("Content-Disposition", "inline");
    res.sendFile(path.join(uploadDirectory, path.basename(req.params.filename)), (error) => {
      if (error && !res.headersSent) res.status(error.statusCode === 404 ? 404 : 500).json({ message: "Unable to read uploaded file" });
    });
  } catch (error) {
    next(error);
  }
}

export async function submitApplication(req, res, next) {
  try {
    const provider = await findMine(req.user.id);
    if (!canSubmitApplication(provider.applicationStatus)) {
      return res.status(409).json({ message: "This application cannot be submitted in its current status" });
    }
    const issues = getSubmissionIssues(provider);
    if (issues.length) return res.status(400).json({ message: "Complete your profile before submitting", errors: issues });
    provider.applicationStatus = "Pending";
    provider.rejectionRemarks = "";
    provider.reviewedAt = null;
    provider.reviewedBy = null;
    provider.submittedAt = new Date();
    await provider.save();
    res.json({ provider });
  } catch (error) {
    next(error);
  }
}

export async function getStatus(req, res, next) {
  try {
    const provider = await findMine(req.user.id);
    res.json({
      applicationStatus: provider.applicationStatus,
      rejectionRemarks: provider.rejectionRemarks,
      submittedAt: provider.submittedAt,
      reviewedAt: provider.reviewedAt
    });
  } catch (error) {
    next(error);
  }
}
