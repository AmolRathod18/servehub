import assert from "node:assert/strict";
import test from "node:test";
import { getBookingNotificationUrl, getFocusedBookingId } from "./bookingLinks.js";

const id = "507f1f77bcf86cd799439011";

test("booking notifications route every role to the exact booking", () => {
  for (const [role, path] of [["admin", "/admin/bookings"], ["customer", "/customer/bookings"], ["provider", "/provider/bookings"]]) {
    assert.equal(getBookingNotificationUrl(role, id), path + "?booking=" + id);
  }
});

test("missing or malformed IDs fall back to the role's booking list", () => {
  assert.equal(getBookingNotificationUrl("customer", ""), "/customer/bookings");
  assert.equal(getBookingNotificationUrl("provider", "../admin"), "/provider/bookings");
  assert.equal(getBookingNotificationUrl("unknown", id), "/");
  assert.equal(getFocusedBookingId(new URLSearchParams("booking=" + id.toUpperCase())), id);
  assert.equal(getFocusedBookingId(new URLSearchParams("booking=not-a-booking")), "");
});
