import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import mongoose from "mongoose";
import Provider from "../models/Provider.js";
import StoredUpload from "../models/StoredUpload.js";
import { uploadFiles } from "./providerController.js";

test("the durable write uses one transaction and doesn't replace the photo on a blob failure", async (t) => {
  const oldMode = process.env.UPLOAD_STORAGE;
  process.env.UPLOAD_STORAGE = "mongo";
  const transaction = mongoose.connection.transaction;
  const findOne = Provider.findOne;
  const saveBlob = StoredUpload.prototype.save;
  const deleteBlob = StoredUpload.deleteOne;
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "servehub-synthetic-upload-"));
  t.after(async () => {
    if (oldMode === undefined) delete process.env.UPLOAD_STORAGE;
    else process.env.UPLOAD_STORAGE = oldMode;
    mongoose.connection.transaction = transaction;
    Provider.findOne = findOne;
    StoredUpload.prototype.save = saveBlob;
    StoredUpload.deleteOne = deleteBlob;
    await fs.rm(folder, { recursive: true, force: true });
  });
  const content = Buffer.from("synthetic image");
  const owner = new mongoose.Types.ObjectId();
  const id = new mongoose.Types.ObjectId();
  const session = {};
  let fail = true;
  let calls = [];
  const provider = {
    _id: id,
    applicationStatus: "Approved",
    profilePhoto: { filename: "older-test-photo.jpg", mimetype: "image/jpeg" },
    documents: [],
    async save(options) { assert.equal(options.session, session); calls.push("profile saved"); }
  };
  mongoose.connection.transaction = async (callback) => {
    calls.push("begin");
    const result = await callback(session);
    calls.push("commit");
    return result;
  };
  Provider.findOne = (filter) => ({
    async session(value) { assert.deepEqual(filter, { userId: owner }); assert.equal(value, session); return provider; }
  });
  StoredUpload.prototype.save = async function(options) {
    assert.equal(options.session, session);
    assert.ok(this.providerId.equals(id));
    assert.equal(this.kind, "photo");
    assert.ok(this.content.equals(content));
    calls.push("write photo bytes");
    if (fail) throw new Error("simulated blob write failure");
  };
  StoredUpload.deleteOne = async (filter, options) => {
    assert.equal(options.session, session);
    assert.equal(filter._id, "older-test-photo.jpg");
    calls.push("delete previous photo");
  };
  const photo = {
    filename: "new-photo.jpg", originalname: "new-photo.jpg", size: content.length,
    path: path.join(folder, "new-photo.jpg"), mimetype: "image/jpeg"
  };
  const req = { user: { id: owner }, files: { profilePhoto: [photo] }, body: {} };

  await fs.writeFile(photo.path, content);
  let failure;
  const res = { status(code) { assert.equal(code, 201); return this; }, json(data) { return data; } };
  await uploadFiles(req, res, (error) => { failure = error; });
  assert.match(failure?.message, /simulated blob write failure/);
  assert.equal(provider.profilePhoto.filename, "older-test-photo.jpg");
  assert.deepEqual(calls, ["begin", "write photo bytes"]);
  await assert.rejects(fs.stat(photo.path), { code: "ENOENT" });

  fail = false;
  calls = [];
  await fs.writeFile(photo.path, content);
  const result = await uploadFiles(req, res, (error) => { throw error; });
  assert.equal(result.profilePhoto.filename, "new-photo.jpg");
  assert.deepEqual(calls, ["begin", "write photo bytes", "profile saved", "delete previous photo", "commit"]);
  await assert.rejects(fs.stat(photo.path), { code: "ENOENT" });
});
