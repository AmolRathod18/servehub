import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import test from "node:test";

const run = promisify(execFile);
const mongoUri = process.env.SERVEHUB_TEST_MONGO_URI;
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j06sAAAAASUVORK5CYII=", "base64");
const pdf = Buffer.from("%PDF-1.4\nServeHub synthetic private document\n");
const script = fileURLToPath(new URL("../scripts/restorePublicPhotos.js", import.meta.url));

test("durable uploads and photo recovery work without the API's local files", {
  skip: !mongoUri && "Set SERVEHUB_TEST_MONGO_URI to a disposable loopback replica set",
  timeout: 60_000
}, async (t) => {
  const uri = new URL(mongoUri);
  assert.equal(uri.protocol, "mongodb:");
  assert.ok(["127.0.0.1", "localhost"].includes(uri.hostname));
  assert.equal(uri.username, "");
  assert.equal(uri.password, "");
  const db = "servehub_storage_test_" + randomUUID().replaceAll("-", "");
  uri.pathname = "/" + db;
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "servehub-storage-test-"));
  const staging = path.join(folder, "staging");
  process.env.UPLOAD_DIR = staging;
  process.env.UPLOAD_STORAGE = "mongo";
  process.env.JWT_SECRET = "servehub-local-test-key-not-for-deployment";

  const [{ default: mongoose }, { default: jwt }, { default: app }, { default: User }, { default: Provider }, { default: StoredUpload }] = await Promise.all([
    import("mongoose"), import("jsonwebtoken"), import("../app.js"),
    import("../models/User.js"), import("../models/Provider.js"), import("../models/StoredUpload.js")
  ]);
  let server;
  t.after(async () => {
    if (server?.listening) await new Promise((resolve) => server.close(resolve));
    if (mongoose.connection.readyState === 1 && mongoose.connection.name === db) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
    await fs.rm(folder, { recursive: true, force: true });
  });
  await mongoose.connect(uri.href, { serverSelectionTimeoutMS: 3000 });
  await Promise.all([User.init(), Provider.init(), StoredUpload.init()]);
  const [owner, other, admin] = await User.create([
    { name: "Sample Owner", email: "owner@example.test", role: "provider", passwordHash: "not-used" },
    { name: "Sample Other", email: "other@example.test", role: "provider", passwordHash: "not-used" },
    { name: "Sample Admin", email: "admin@example.test", role: "admin", passwordHash: "not-used" }
  ]);
  const provider = await Provider.create({ userId: owner._id, applicationStatus: "Approved", publicListingEnabled: true });
  await Provider.create({ userId: other._id, applicationStatus: "Approved", publicListingEnabled: true });
  const auth = (user) => ({ Authorization: "Bearer " + jwt.sign({ sub: user.id }, process.env.JWT_SECRET) });
  async function startServer() {
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    return "http://127.0.0.1:" + server.address().port + "/api";
  }
  let base = await startServer();
  const form = new FormData();
  form.append("profilePhoto", new Blob([png], { type: "image/png" }), "photo.png");
  form.append("documents", new Blob([pdf], { type: "application/pdf" }), "identity.pdf");
  const upload = await fetch(base + "/providers/upload", { method: "POST", headers: auth(owner), body: form });
  assert.equal(upload.status, 201);
  const { profilePhoto, documents } = await upload.json();
  assert.equal(await StoredUpload.countDocuments(), 2);

  // Start a new API listener and remove the local staging dir before serving.
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(staging, { recursive: true, force: true });
  base = await startServer();
  const publicPhoto = base + "/public/providers/" + provider.id + "/photo";
  const ownDocument = base + "/providers/files/" + documents[0].filename;
  const res = await fetch(publicPhoto, { headers: { Origin: "https://servehub-dusky.vercel.app" } });
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cross-origin-resource-policy"), "cross-origin");
  assert.deepEqual(Buffer.from(await res.arrayBuffer()), png);
  assert.equal((await fetch(publicPhoto, { method: "HEAD" })).status, 200);
  assert.equal((await fetch(ownDocument)).status, 401);
  assert.equal((await fetch(ownDocument, { headers: auth(other) })).status, 404);
  for (const docResponse of [
    await fetch(ownDocument, { headers: auth(owner) }),
    await fetch(base + "/admin/providers/" + provider.id + "/files/" + documents[0].filename, { headers: auth(admin) })
  ]) {
    assert.equal(docResponse.status, 200);
    assert.match(docResponse.headers.get("cache-control"), /private, no-store/);
    assert.deepEqual(Buffer.from(await docResponse.arrayBuffer()), pdf);
  }
  await Provider.findByIdAndUpdate(provider.id, { publicListingEnabled: false });
  assert.equal((await fetch(publicPhoto)).status, 404);
  await Provider.findByIdAndUpdate(provider.id, { publicListingEnabled: true });

  // Drop only the synthetic photo to simulate an ephemeral filesystem loss.
  await StoredUpload.deleteOne({ _id: profilePhoto.filename });
  assert.equal((await fetch(publicPhoto)).status, 404);
  await fs.mkdir(staging, { recursive: true });
  await fs.writeFile(path.join(folder, profilePhoto.filename), png);
  const restoreArgs = [script, "--source-dir", folder, "--expect-db", db, "--provider-id", provider.id];
  const restoreOptions = { env: { ...process.env, MONGODB_URI: uri.href } };
  assert.match((await run(process.execPath, restoreArgs, restoreOptions)).stdout, /ready to restore/);
  assert.equal((await fetch(publicPhoto)).status, 404);
  assert.match((await run(process.execPath, [...restoreArgs, "--apply"], restoreOptions)).stdout, /restored and matched/);
  assert.match((await run(process.execPath, [...restoreArgs, "--apply"], restoreOptions)).stdout, /already present/);
  assert.deepEqual(Buffer.from(await (await fetch(publicPhoto)).arrayBuffer()), png);
  assert.equal(await StoredUpload.countDocuments(), 2);
});
