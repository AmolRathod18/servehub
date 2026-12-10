import fs from "node:fs/promises";
import path from "node:path";
import StoredUpload from "../models/StoredUpload.js";
import { maxUploadBytes, uploadDirectory } from "../middleware/upload.js";

export function durableUploadsEnabled() {
  const mode = process.env.UPLOAD_STORAGE?.trim();
  if (mode) {
    if (mode !== "mongo" && mode !== "disk") throw new Error("UPLOAD_STORAGE must be mongo or disk");
    return mode === "mongo";
  }
  return process.env.RENDER === "true" && process.env.IS_PULL_REQUEST !== "true";
}

export function legacyUploadPath(filename, directory = uploadDirectory) {
  if (!filename || filename === "." || filename === ".." || /[/\\]/.test(filename)) {
    throw new Error("Invalid stored upload filename");
  }
  return path.join(directory, filename);
}

export async function readUploadBytes(file, filename) {
  const stat = await fs.lstat(filename);
  if (!stat.isFile() || stat.size < 1 || stat.size > maxUploadBytes || stat.size !== file.size) {
    throw Object.assign(new Error("Upload file does not match its stored size or is over the upload limit"), { status: 400 });
  }
  const content = await fs.readFile(filename);
  if (content.length !== stat.size) throw new Error("Upload file changed while reading");
  return content;
}

export function storedUploadFilter(providerId, file, kind) {
  return { _id: file.filename, providerId, kind, mimetype: file.mimetype };
}

export async function storeUpload(providerId, file, kind, session) {
  const content = await readUploadBytes(file, file.path);
  return new StoredUpload({ ...storedUploadFilter(providerId, file, kind), content }).save({ session });
}

export async function getDurableUpload(providerId, file, kind) {
  const blob = await StoredUpload.findOne(storedUploadFilter(providerId, file, kind)).select("+content");
  if (!blob) return null;
  if (!Buffer.isBuffer(blob.content) || (Number.isFinite(file.size) && blob.content.length !== file.size)) {
    throw new Error("Stored upload bytes do not match the profile record");
  }
  return blob.content;
}

export function deleteDurablePhoto(providerId, previousPhoto, session) {
  return StoredUpload.deleteOne(storedUploadFilter(providerId, previousPhoto, "photo"), { session });
}

export async function removeLegacyPhoto(filename) {
  await fs.unlink(legacyUploadPath(filename)).catch((error) => {
    if (error.code !== "ENOENT") throw error;
  });
}
