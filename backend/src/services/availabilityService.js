const SLOT_MINUTES = 30;
const SLOT_MS = SLOT_MINUTES * 60 * 1000;

export function isValidTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

function getZonedParts(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(date);
  return Object.fromEntries(parts.filter(({ type }) => type !== "literal").map(({ type, value }) => [type, Number(value)]));
}

export function zonedLocalTimeToDate(date, time, timeZone) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time) || !isValidTimeZone(timeZone)) return null;
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  const target = Date.UTC(year, month - 1, day, hour, minute);
  const targetDate = new Date(target);
  if (targetDate.getUTCFullYear() !== year || targetDate.getUTCMonth() !== month - 1 || targetDate.getUTCDate() !== day) return null;

  let candidate = target;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    const parts = getZonedParts(new Date(candidate), timeZone);
    const represented = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
    const difference = represented - target;
    if (difference === 0) break;
    candidate -= difference;
  }

  const result = new Date(candidate);
  const parts = getZonedParts(result, timeZone);
  if (parts.year !== year || parts.month !== month || parts.day !== day || parts.hour !== hour || parts.minute !== minute) return null;
  return result;
}

export function getDateInTimeZone(date, timeZone) {
  const parts = getZonedParts(date, timeZone);
  return `${String(parts.year).padStart(4, "0")}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;
}

export function getTimeInTimeZone(date, timeZone) {
  const parts = getZonedParts(date, timeZone);
  return `${String(parts.hour).padStart(2, "0")}:${String(parts.minute).padStart(2, "0")}`;
}

export function isDateWithinBookingWindow(date, timeZone, now = new Date(), daysAhead = 90) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !isValidTimeZone(timeZone)) return false;
  const today = getDateInTimeZone(now, timeZone);
  const lastDay = new Date(`${today}T12:00:00.000Z`);
  lastDay.setUTCDate(lastDay.getUTCDate() + daysAhead);
  const latest = lastDay.toISOString().slice(0, 10);
  return date >= today && date <= latest;
}

function localDayOfWeek(date) {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

export function getReservationSlots(startsAt, durationMinutes) {
  const slotCount = Math.ceil(durationMinutes / SLOT_MINUTES);
  return Array.from({ length: slotCount }, (_, index) => new Date(startsAt.getTime() + index * SLOT_MS));
}

export function getAvailableSlotStarts({ date, provider, durationMinutes, occupiedSlots = [], now = new Date() }) {
  if (!provider || !isValidTimeZone(provider.timeZone) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return [];
  const occupied = new Set(occupiedSlots.map((slot) => new Date(slot).getTime()));
  const schedule = provider.weeklyAvailability.find((entry) => entry.dayOfWeek === localDayOfWeek(date));
  if (!schedule) return [];

  const result = [];
  for (const interval of schedule.intervals) {
    const startMinutes = Number(interval.startTime.slice(0, 2)) * 60 + Number(interval.startTime.slice(3));
    const endMinutes = Number(interval.endTime.slice(0, 2)) * 60 + Number(interval.endTime.slice(3));
    for (let minute = startMinutes; minute + durationMinutes <= endMinutes; minute += SLOT_MINUTES) {
      const localTime = `${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}`;
      const startsAt = zonedLocalTimeToDate(date, localTime, provider.timeZone);
      if (!startsAt || startsAt <= now) continue;
      const endsAt = new Date(startsAt.getTime() + durationMinutes * 60 * 1000);
      const reservations = getReservationSlots(startsAt, durationMinutes);
      if (reservations.some((slot) => occupied.has(slot.getTime()))) continue;
      result.push({ startsAt, endsAt });
    }
  }
  return result;
}

export function validateWeeklyAvailability(timeZone, weeklyAvailability) {
  if (!isValidTimeZone(timeZone)) return "Choose a valid time zone";
  if (!Array.isArray(weeklyAvailability) || weeklyAvailability.length > 7) return "Availability must contain at most seven weekdays";
  const days = new Set();
  for (const day of weeklyAvailability) {
    if (!day || !Number.isInteger(day.dayOfWeek) || day.dayOfWeek < 0 || day.dayOfWeek > 6 || days.has(day.dayOfWeek)) {
      return "Each weekday must appear at most once";
    }
    days.add(day.dayOfWeek);
    if (!Array.isArray(day.intervals) || day.intervals.length > 8) return "Each weekday may contain at most eight time ranges";
    if (day.intervals.some((interval) => !interval || typeof interval.startTime !== "string" || typeof interval.endTime !== "string")) {
      return "Each time range must include a start and end time";
    }
    const intervals = [...day.intervals].sort((a, b) => a.startTime.localeCompare(b.startTime));
    let previousEnd = -1;
    for (const interval of intervals) {
      if (!/^([01]\d|2[0-3]):(00|30)$/.test(interval.startTime) || !/^([01]\d|2[0-3]):(00|30)$/.test(interval.endTime)) {
        return "Availability times must use 30-minute increments";
      }
      const start = Number(interval.startTime.slice(0, 2)) * 60 + Number(interval.startTime.slice(3));
      const end = Number(interval.endTime.slice(0, 2)) * 60 + Number(interval.endTime.slice(3));
      if (start >= end || start < previousEnd) return "Availability ranges must be ordered and cannot overlap";
      previousEnd = end;
    }
  }
  return null;
}
