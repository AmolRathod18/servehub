import assert from "node:assert/strict";
import { once } from "node:events";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import Booking from "../models/Booking.js";
import BookingSlot from "../models/BookingSlot.js";
import Notification from "../models/Notification.js";
import Provider from "../models/Provider.js";
import ServiceCatalogItem from "../models/ServiceCatalogItem.js";
import ServiceCategory from "../models/ServiceCategory.js";
import User from "../models/User.js";

test("simultaneous requests for the same slot create exactly one booking", {
  skip: process.env.RUN_BOOKING_INTEGRATION !== "1" && "Requires a local MongoDB replica set on port 27017",
  timeout: 30_000
}, async (t) => {
  const dbName = "servehub_booking_test_" + randomUUID().replaceAll("-", "");
  const previousSecret = process.env.JWT_SECRET;
  const previousUploadDir = process.env.UPLOAD_DIR;
  const jwtSecret = randomBytes(32).toString("hex");
  const uploadDir = await mkdtemp(join(tmpdir(), "servehub-booking-test-"));
  let server;

  t.after(async () => {
    try {
      if (server) {
        server.closeAllConnections();
        await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
      }
      if (mongoose.connection.readyState === 1 && mongoose.connection.name === dbName) {
        await mongoose.connection.dropDatabase();
      }
    } finally {
      try {
        await mongoose.disconnect();
      } finally {
        if (previousSecret === undefined) delete process.env.JWT_SECRET;
        else process.env.JWT_SECRET = previousSecret;
        if (previousUploadDir === undefined) delete process.env.UPLOAD_DIR;
        else process.env.UPLOAD_DIR = previousUploadDir;
        await rm(uploadDir, { recursive: true, force: true });
      }
    }
  });

  // Never load .env or use the application's database.
  process.env.JWT_SECRET = jwtSecret;
  process.env.UPLOAD_DIR = uploadDir;
  await mongoose.connect("mongodb://127.0.0.1:27017/?directConnection=true", {
    dbName, serverSelectionTimeoutMS: 5_000
  });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  assert.ok(hello.setName && hello.isWritablePrimary, "Start a local MongoDB replica-set primary first");
  await Promise.all([Booking, BookingSlot, Notification, Provider, ServiceCatalogItem, ServiceCategory, User].map((model) => model.init()));

  const [owner, firstCustomer, secondCustomer] = await User.create([
    { name: "Test Provider", email: "provider@example.test", passwordHash: "unused", role: "provider" },
    { name: "First Customer", email: "first@example.test", passwordHash: "unused", role: "customer" },
    { name: "Second Customer", email: "second@example.test", passwordHash: "unused", role: "customer" }
  ]);
  const startsAt = new Date();
  startsAt.setUTCDate(startsAt.getUTCDate() + 7);
  startsAt.setUTCHours(10, 0, 0, 0);
  const category = await ServiceCategory.create({
    name: "Cleaning", slug: "cleaning", description: "Test category", imageUrl: "/test.png"
  });
  const service = await ServiceCatalogItem.create({
    title: "Test Cleaning", slug: "test-cleaning", category: category._id,
    description: "Test service", imageUrl: "/test.png", bookable: true, bookingDurationMinutes: 60
  });
  const provider = await Provider.create({
    userId: owner._id, applicationStatus: "Approved", publicListingEnabled: true,
    serviceCategories: [category.name], timeZone: "UTC",
    weeklyAvailability: [{ dayOfWeek: startsAt.getUTCDay(), intervals: [{ startTime: "09:00", endTime: "12:00" }] }]
  });

  const { default: app } = await import("../app.js");
  server = app.listen(0, "127.0.0.1");
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/customer/bookings";
  const request = async (customer) => {
    const token = jwt.sign({ sub: String(customer._id) }, jwtSecret, { expiresIn: "5m" });
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + token },
      body: JSON.stringify({ providerId: provider._id, serviceId: service._id, startsAt, serviceAddress: "123 Test Street" })
    });
    return { status: response.status, body: await response.json() };
  };

  const outcomes = await Promise.all([request(firstCustomer), request(secondCustomer)]);
  assert.deepEqual(outcomes.map(({ status }) => status).sort((a, b) => a - b), [201, 409], JSON.stringify(outcomes));
  assert.match(outcomes.find(({ status }) => status === 409).body.message, /time slot.*(?:no longer available|just booked)/i);

  const savedBookings = await Booking.find({ providerId: provider._id, startsAt }).lean();
  assert.equal(savedBookings.length, 1);
  assert.equal(String(savedBookings[0]._id), outcomes.find(({ status }) => status === 201).body.booking.id);
  assert.equal(await BookingSlot.countDocuments({ bookingId: savedBookings[0]._id }), 2);
  assert.equal(await Notification.countDocuments({ bookingId: savedBookings[0]._id }), 1);
});