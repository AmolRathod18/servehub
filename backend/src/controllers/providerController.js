import { notificationEmailConfig, queueApplicationEmail } from "../services/emailNotifications.js";
import { withTransaction } from "../services/bookingService.js";

import fs from "node:fs/promises";
import mongoose from "mongoose";
import Provider, { DOCUMENT_TYPES } from "../models/Provider.js";
import ServiceCategory from "../models/ServiceCategory.js";
import {
  deleteDurablePhoto, durableUploadsEnabled, getDurableUpload, legacyUploadPath, removeLegacyPhoto, storeUpload
} from "../services/uploadStorage.js";
import {
  canSubmitApplication,
  getEditableProfileFields,
  getSubmissionIssues,
  isProfileEditable,
  serializeFile
} from "../services/applicationService.js";

async function findMine(userId, session) {
  const query = Provider.findOne({ userId });
  const provider = await (session ? query.session(session) : query);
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
    const editableFields = getEditableProfileFields(provider.applicationStatus);
    if (!editableFields.length) {
      return res.status(409).json({ message: "This application cannot be edited in its current status" });
    }
    if (editableFields.includes("serviceCategories") && Array.isArray(req.body.serviceCategories)) {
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
    for (const field of editableFields) {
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
  const photo = req.files?.profilePhoto?.[0];
  const documents = req.files?.documents || [];
  const incomingFiles = photo ? [photo, ...documents] : documents;
  const durable = durableUploadsEnabled();
  let saved = false;

  try {
    if (!incomingFiles.length) return res.status(400).json({ message: "Choose a profile photo or identity document to upload" });
    const documentType = req.body.documentType || "identity";
    if (documents.length && !DOCUMENT_TYPES.includes(documentType)) {
      return res.status(400).json({ message: "Choose a valid document type" });
    }
    if (photo && !photo.mimetype.startsWith("image/")) {
      return res.status(400).json({ message: "Profile photo must be an image" });
    }

    async function saveUpload(session) {
      const provider = await findMine(req.user.id, session);
      if (!isProfileEditable(provider.applicationStatus)) {
        throw Object.assign(new Error("Files cannot be changed in this application status"), { status: 409 });
      }
      if (provider.documents.length + documents.length > 4) {
        throw Object.assign(new Error("You can upload a maximum of four identity documents"), { status: 400 });
      }
      // Commit bytes and their access-controlling provider metadata together.
      if (session) {
        if (photo) await storeUpload(provider._id, photo, "photo", session);
        for (const file of documents) await storeUpload(provider._id, file, "document", session);
      }
      const previousPhoto = photo ? provider.profilePhoto : null;
      if (photo) provider.profilePhoto = serializeFile(photo);
      for (const file of documents) provider.documents.push(serializeFile(file, documentType));
      await provider.save(session ? { session } : undefined);
      if (session && previousPhoto) await deleteDurablePhoto(provider._id, previousPhoto, session);
      return { provider, previousPhoto };
    }

    const { provider, previousPhoto } = durable
      ? await mongoose.connection.transaction(saveUpload)
      : await saveUpload();
    saved = true;
    if (previousPhoto) {
      await removeLegacyPhoto(previousPhoto.filename).catch((error) => {
        console.warn("Could not remove a replaced profile photo:", error.code || error.name);
      });
    }
    return res.status(201).json({ profilePhoto: provider.profilePhoto, documents: provider.documents });
  } catch (error) {
    return next(error);
  } finally {
    if (durable || !saved) {
      await Promise.all(incomingFiles.map((file) => fs.unlink(file.path).catch(() => {})));
    }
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
    const kind = provider.profilePhoto?.filename === file.filename ? "photo" : "document";
    const content = durableUploadsEnabled() ? await getDurableUpload(provider._id, file, kind) : null;
    res.type(file.mimetype);
    res.setHeader("Content-Disposition", "inline");
    res.setHeader("Cache-Control", "private, no-store");
    if (content) return res.send(content);
    res.sendFile(legacyUploadPath(file.filename), (error) => {
      if (error && !res.headersSent) res.status(error.statusCode === 404 ? 404 : 500).json({ message: "Unable to read uploaded file" });
    });
  } catch (error) {
    next(error);
  }
}

export async function submitApplication(req, res, next) {
  try {
    const update = async (session) => {
      const provider = await findMine(req.user.id, session);
      if (!canSubmitApplication(provider.applicationStatus)) {
        return { status: 409, body: { message: "This application cannot be submitted in its current status" } };
      }
      const issues = getSubmissionIssues(provider);
      if (issues.length) return { status: 400, body: { message: "Complete your profile before submitting", errors: issues } };
      provider.applicationStatus = "Pending";
      provider.rejectionRemarks = "";
      provider.reviewedAt = null;
      provider.reviewedBy = null;
      provider.submittedAt = new Date();
      await provider.save({ session });
      if (session) await queueApplicationEmail({ provider, type: "application_submitted", session });
      return { status: 200, body: { provider } };
    };
    const { status, body } = notificationEmailConfig() ? await withTransaction(update) : await update();
    res.status(status).json(body);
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
