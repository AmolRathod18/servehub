import Booking from "../models/Booking.js";
import Provider from "../models/Provider.js";
import {
  COMPLETION_REMINDER_DELAY_MS,
  addNotifications,
  isAutoConfirmationDue,
  isCompletionReminderDue,
  transitionBooking,
  withTransaction
} from "./bookingService.js";

const POLL_INTERVAL_MS = 60 * 1000;
const BATCH_SIZE = 100;

async function getCompletionRecipients(booking, session) {
  const provider = await Provider.findById(booking.providerId).select("userId").session(session);
  return [booking.customerId, provider?.userId].filter(Boolean);
}

async function autoConfirmBooking(bookingId, now) {
  await withTransaction(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      status: "Awaiting Customer Confirmation"
    }).session(session);
    if (!booking || !isAutoConfirmationDue(booking, now)) return;

    await transitionBooking({
      booking,
      nextStatus: "Auto Confirmed",
      actorType: "system",
      reason: "Automatically confirmed after the 24-hour customer response window",
      recipients: await getCompletionRecipients(booking, session),
      type: "booking_auto_confirmed",
      title: "Booking automatically confirmed",
      message: `Booking ${booking.bookingCode} was automatically confirmed`,
      now,
      session
    });
  });
}

async function sendCompletionReminder(bookingId, now) {
  await withTransaction(async (session) => {
    const booking = await Booking.findOne({
      _id: bookingId,
      status: "Awaiting Customer Confirmation",
      completionReminderSentAt: null
    }).session(session);
    if (!booking || !isCompletionReminderDue(booking, now)) return;

    booking.completionReminderSentAt = now;
    await booking.save({ session });
    await addNotifications({
      booking,
      recipients: [booking.customerId],
      type: "booking_completion_reminder",
      title: "Reminder: confirm your service",
      message: `Please confirm or report an issue with booking ${booking.bookingCode} within 12 hours`,
      session
    });
  });
}

async function processBatch(query, processBooking) {
  const bookings = await Booking.find(query).sort({ completionConfirmationDueAt: 1 }).limit(BATCH_SIZE).select("_id").lean();
  for (const { _id } of bookings) {
    try {
      await processBooking(_id);
    } catch (error) {
      console.error(`Completion confirmation processing failed for booking ${_id}: ${error.message}`);
    }
  }
}

export async function processCompletionConfirmations(now = new Date()) {
  await processBatch({
    status: "Awaiting Customer Confirmation",
    completionConfirmationDueAt: { $lte: now }
  }, (bookingId) => autoConfirmBooking(bookingId, now));

  const reminderCutoff = new Date(now.getTime() + COMPLETION_REMINDER_DELAY_MS);
  await processBatch({
    status: "Awaiting Customer Confirmation",
    completionConfirmationDueAt: { $gt: now, $lte: reminderCutoff },
    completionReminderSentAt: null
  }, (bookingId) => sendCompletionReminder(bookingId, now));
}

export function startCompletionConfirmationWorker() {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await processCompletionConfirmations();
    } catch (error) {
      console.error(`Completion confirmation worker failed: ${error.message}`);
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(run, POLL_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
