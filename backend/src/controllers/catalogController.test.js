import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import app from "../app.js";
import Provider from "../models/Provider.js";
import StoredUpload from "../models/StoredUpload.js";
import { uploadDirectory } from "../middleware/upload.js";

const providerId = "507f1f77bcf86cd799439011";
const frontendOrigin = "https://servehub-dusky.vercel.app";

async function createServer(t) {
  const server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  }));
  return `http://127.0.0.1:${server.address().port}`;
}

function stubPublicProviderPhoto(t, photo) {
  const originalFindOne = Provider.findOne;
  Provider.findOne = (filter) => ({
    select: async () => {
      assert.deepEqual(filter, {
        _id: providerId,
        applicationStatus: "Approved",
        publicListingEnabled: true
      });
      return { profilePhoto: photo };
    }
  });
  t.after(() => {
    Provider.findOne = originalFindOne;
  });
}

test("public profile photos allow cross-origin display without weakening global CORP", async (t) => {
  const filename = `test-profile-${randomUUID()}.png`;
  const photoPath = path.join(uploadDirectory, filename);
  const content = Buffer.from("profile image fixture");
  await fs.writeFile(photoPath, content);
  t.after(() => fs.rm(photoPath, { force: true }));
  stubPublicProviderPhoto(t, { filename, mimetype: "image/png" });

  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/public/providers/${providerId}/photo`, {
    headers: { Origin: frontendOrigin }
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.equal(response.headers.get("access-control-allow-origin"), frontendOrigin);
  assert.match(response.headers.get("content-type"), /^image\/png/);
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), content);

  const healthResponse = await fetch(`${baseUrl}/api/health`);
  assert.equal(healthResponse.headers.get("cross-origin-resource-policy"), "same-origin");
});

test("a missing public profile photo returns an uncached 404", async (t) => {
  const filename = `missing-profile-${randomUUID()}.jpg`;
  stubPublicProviderPhoto(t, { filename, mimetype: "image/jpeg" });

  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/public/providers/${providerId}/photo`, {
    headers: { Origin: frontendOrigin }
  });

  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { message: "Photo not found" });
});

test("provider verification documents remain behind authentication", async (t) => {
  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/providers/files/private-document.pdf`);

  assert.equal(response.status, 401);
});

test("durable public photo lookup is scoped to the current provider and photo kind", async (t) => {
  const previousMode = process.env.UPLOAD_STORAGE;
  const findOne = StoredUpload.findOne;
  t.after(() => {
    if (previousMode === undefined) delete process.env.UPLOAD_STORAGE;
    else process.env.UPLOAD_STORAGE = previousMode;
    StoredUpload.findOne = findOne;
  });
  process.env.UPLOAD_STORAGE = "mongo";
  const filename = `durable-fixture-${randomUUID()}.jpg`;
  const mimetype = "image/jpeg";
  const content = Buffer.from("fixture photo bytes");
  stubPublicProviderPhoto(t, { filename, mimetype, size: content.length });
  // Mongoose includes _id in the real selected provider record.
  const findProvider = Provider.findOne;
  Provider.findOne = (filter) => ({
    select: async (fields) => ({ ...await findProvider(filter).select(fields), _id: providerId })
  });
  StoredUpload.findOne = (filter) => ({
    select: async (fields) => {
      assert.deepEqual(filter, { _id: filename, providerId, kind: "photo", mimetype });
      assert.equal(fields, "+content");
      return { content };
    }
  });

  const baseUrl = await createServer(t);
  const response = await fetch(`${baseUrl}/api/public/providers/${providerId}/photo`, {
    headers: { Origin: frontendOrigin }
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), content);
});
