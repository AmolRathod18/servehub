import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import multer from "multer";

const defaultUploadDirectory = fileURLToPath(new URL("../../uploads", import.meta.url));
const uploadDirectory = path.resolve(process.env.UPLOAD_DIR || defaultUploadDirectory);
fs.mkdirSync(uploadDirectory, { recursive: true });

// Each durable blob fits comfortably within MongoDB's 16 MiB BSON document limit.
const configuredMaxMb = Number(process.env.MAX_FILE_SIZE_MB);
const maxUploadBytes = Math.floor(Math.min(configuredMaxMb > 0 ? configuredMaxMb : 5, 10) * 1024 * 1024);
const allowedTypes = new Set(["image/jpeg", "image/png", "image/webp", "application/pdf"]);

const storage = multer.diskStorage({
  destination: (_req, _file, callback) => callback(null, uploadDirectory),
  filename: (_req, file, callback) => {
    const extension = path.extname(file.originalname).toLowerCase();
    callback(null, `${crypto.randomUUID()}${extension}`);
  }
});

export const upload = multer({
  storage,
  limits: { fileSize: maxUploadBytes, files: 5 },
  fileFilter: (_req, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      return callback(new Error("Only JPEG, PNG, WebP, and PDF files are allowed"));
    }
    callback(null, true);
  }
});

export { maxUploadBytes, uploadDirectory };
