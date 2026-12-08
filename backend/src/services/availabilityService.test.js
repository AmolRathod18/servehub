import test from "node:test";
import assert from "node:assert/strict";
import {
  getAvailableSlotStarts,
  isDateWithinBookingWindow,
  getReservationSlots,
  validateWeeklyAvailability,
  zonedLocalTimeToDate
} from "./availabilityService.js";

test("available starts exclude every slot block occupied by an overlapping booking", () => {
  const provider = {
    timeZone: "Asia/Kolkata",
    weeklyAvailability: [{ dayOfWeek: 1, intervals: [{ startTime: "09:00", endTime: "11:00" }] }]
  };
  const occupiedSlots = [zonedLocalTimeToDate("2030-01-07", "09:30", provider.timeZone)];
  const slots = getAvailableSlotStarts({
    date: "2030-01-07",
    provider,
    durationMinutes: 60,
    occupiedSlots,
    now: new Date("2029-01-01T00:00:00.000Z")
  });

  assert.deepEqual(slots.map(({ startsAt }) => startsAt), [
    zonedLocalTimeToDate("2030-01-07", "10:00", provider.timeZone)
  ]);
});

test("availability rejects invalid time zones, overlapping ranges, and nonexistent daylight-saving times", () => {
  assert.match(validateWeeklyAvailability("Unknown/Zone", []), /time zone/i);
  assert.match(validateWeeklyAvailability("UTC", [{
    dayOfWeek: 1,
    intervals: [{ startTime: "09:00", endTime: "11:00" }, { startTime: "10:30", endTime: "12:00" }]
  }]), /overlap/i);
  assert.equal(zonedLocalTimeToDate("2024-03-10", "02:30", "America/New_York"), null);
});

test("reservation blocks follow the service duration in 30-minute increments", () => {
  const startsAt = new Date("2030-01-07T09:00:00.000Z");
  assert.deepEqual(getReservationSlots(startsAt, 90), [
    startsAt,
    new Date("2030-01-07T09:30:00.000Z"),
    new Date("2030-01-07T10:00:00.000Z")
  ]);
});

test("booking dates are limited to the configured future window in the provider time zone", () => {
  const now = new Date("2030-01-01T10:00:00.000Z");
  assert.equal(isDateWithinBookingWindow("2030-01-01", "Asia/Kolkata", now), true);
  assert.equal(isDateWithinBookingWindow("2030-04-02", "Asia/Kolkata", now), false);
  assert.equal(isDateWithinBookingWindow("2029-12-31", "Asia/Kolkata", now), false);
});
