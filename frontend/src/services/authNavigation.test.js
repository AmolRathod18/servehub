import test from "node:test";
import assert from "node:assert/strict";
import { getAuthDestination } from "./authNavigation.js";

test("authenticated users go to their role dashboard", () => {
  assert.equal(getAuthDestination("customer"), "/customer/bookings");
  assert.equal(getAuthDestination("provider"), "/provider");
  assert.equal(getAuthDestination("admin"), "/admin");
});

test("authenticated users may return to a protected route for their own role", () => {
  assert.equal(getAuthDestination("provider", "/provider/bookings"), "/provider/bookings");
  assert.equal(getAuthDestination("customer", "/customer/bookings?status=upcoming"), "/customer/bookings?status=upcoming");
});

test("a requested route cannot redirect an account into another role's workspace", () => {
  assert.equal(getAuthDestination("customer", "/admin"), "/customer/bookings");
  assert.equal(getAuthDestination("provider", "/customer/bookings"), "/provider");
  assert.equal(getAuthDestination("unknown", "/admin"), "/");
});
