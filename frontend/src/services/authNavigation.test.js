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

test("customers return to the exact public provider they were booking", () => {
  const pathname = "/professionals/507f1f77bcf86cd799439011";
  assert.equal(getAuthDestination("customer", { pathname }), pathname);
  assert.equal(getAuthDestination("provider", { pathname }), "/provider");
});

test("redirects retain a safe query and anchor without redirecting to sign-in", () => {
  const from = { pathname: "/customer/bookings", search: "?booking=507f1f77bcf86cd799439011", hash: "#details" };
  assert.equal(getAuthDestination("customer", from), from.pathname + from.search + from.hash);
  assert.equal(getAuthDestination("admin", "/admin/login"), "/admin");
  assert.equal(getAuthDestination("provider", "/services"), "/provider");
  assert.equal(getAuthDestination("customer", "https://example.org/customer/bookings"), "/customer/bookings");
});
