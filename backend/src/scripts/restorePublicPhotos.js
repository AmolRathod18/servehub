import { parseArgs } from "node:util";
import mongoose from "mongoose";
import "../config/env.js";
import Provider from "../models/Provider.js";
import StoredUpload from "../models/StoredUpload.js";
import { getDurableUpload, legacyUploadPath, readUploadBytes, storedUploadFilter } from "../services/uploadStorage.js";

class RestoreError extends Error {}

const { values } = parseArgs({
  options: {
    "source-dir": { type: "string" },
    "provider-id": { type: "string", multiple: true },
    "expect-db": { type: "string" },
    apply: { type: "boolean", default: false }
  }
});

function matchesImageType(buffer, type) {
  if (type === "image/jpeg") return buffer.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]));
  if (type === "image/png") return buffer.subarray(0, 8).equals(Buffer.from("89504e470d0a1a0a", "hex"));
  if (type === "image/webp") return buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP";
  return false;
}

async function run() {
  const ids = [...new Set(values["provider-id"] || [])];
  if (!ids.length || ids.length > 20 || ids.some((id) => !mongoose.isObjectIdOrHexString(id))
    || !values["source-dir"] || !values["expect-db"] || !process.env.MONGODB_URI) {
    throw new RestoreError("MONGODB_URI, --expect-db, --source-dir, and 1–20 explicit --provider-id values are required.");
  }
  await mongoose.connect(process.env.MONGODB_URI);
  if (mongoose.connection.name !== values["expect-db"]) throw new RestoreError("The connected database did not match --expect-db.");

  let unavailable = 0;
  for (const [index, id] of ids.entries()) {
    const prefix = "Provider " + (index + 1) + ":";
    const provider = await Provider.findOne({ _id: id, applicationStatus: "Approved", publicListingEnabled: true }).select("profilePhoto");
    if (!provider?.profilePhoto) {
      console.log(prefix, "skipped; no approved public profile photo");
      unavailable++;
      continue;
    }
    const photo = provider.profilePhoto;
    const key = storedUploadFilter(provider._id, photo, "photo");
    const existing = await getDurableUpload(provider._id, photo, "photo");
    if (existing) {
      console.log(prefix, "already present and readable");
      continue;
    }
    let content;
    try {
      content = await readUploadBytes(photo, legacyUploadPath(photo.filename, values["source-dir"]));
      if (!matchesImageType(content, photo.mimetype)) throw new Error("Image type does not match");
    } catch {
      console.log(prefix, "skipped; missing source file, or size or image type did not match");
      unavailable++;
      continue;
    }
    if (values.apply) {
      await mongoose.connection.transaction(async (session) => {
        const current = await Provider.findOne({
          _id: provider._id, applicationStatus: "Approved", publicListingEnabled: true,
          "profilePhoto.filename": photo.filename, "profilePhoto.mimetype": photo.mimetype, "profilePhoto.size": photo.size
        }).session(session);
        if (!current) throw new RestoreError("A profile or its file reference changed; no replacement was applied for it.");
        await StoredUpload.updateOne(key, { $setOnInsert: { ...key, content } }, { session, upsert: true, timestamps: false });
      });
      const verified = await getDurableUpload(provider._id, photo, "photo");
      if (!verified?.equals(content)) throw new RestoreError("Restored bytes did not match the source.");
    }
    console.log(prefix, values.apply ? "restored and matched byte-for-byte" : "ready to restore (dry run)");
  }

  if (unavailable) process.exitCode = 2;
}

try {
  await run();
} catch (error) {
  // Do not print database URLs, keys, BSON payloads, personal names, or file paths.
  console.error("Photo restore stopped:", error.name, error.code || "");
  if (error instanceof RestoreError) console.error(error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
