import mongoose from "mongoose";
import Notification from "../models/Notification.js";

export async function listNotifications(req, res, next) {
  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipientId: req.user._id }).sort({ createdAt: -1 }).limit(30).populate("bookingId", "bookingCode"),
      Notification.countDocuments({ recipientId: req.user._id, readAt: null })
    ]);
    res.json({
      unreadCount,
      notifications: notifications.map((notification) => ({
        id: String(notification._id),
        type: notification.type,
        title: notification.title,
        message: notification.message,
        bookingId: String(notification.bookingId?._id || ""),
        bookingCode: notification.bookingId?.bookingCode || "",
        readAt: notification.readAt,
        createdAt: notification.createdAt
      }))
    });
  } catch (error) {
    next(error);
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: "Notification not found" });
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, recipientId: req.user._id },
      { $set: { readAt: new Date() } },
      { new: true }
    );
    if (!notification) return res.status(404).json({ message: "Notification not found" });
    res.json({ id: String(notification._id), readAt: notification.readAt });
  } catch (error) {
    next(error);
  }
}

export async function markAllNotificationsRead(req, res, next) {
  try {
    await Notification.updateMany(
      { recipientId: req.user._id, readAt: null },
      { $set: { readAt: new Date() } }
    );
    res.json({ message: "Notifications marked as read" });
  } catch (error) {
    next(error);
  }
}
