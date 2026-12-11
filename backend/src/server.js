import "./config/env.js";
import EmailNotification from "./models/EmailNotification.js";
import { notificationEmailConfig, startEmailNotificationWorker } from "./services/emailNotifications.js";
import app from "./app.js";
import { connectDatabase } from "./config/db.js";
import StoredUpload from "./models/StoredUpload.js";
import { durableUploadsEnabled } from "./services/uploadStorage.js";
import { ensureDefaultCatalog } from "./services/catalogService.js";
import { startCompletionConfirmationWorker } from "./services/completionConfirmationWorker.js";

const port = Number(process.env.PORT) || 5000;

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters");
  }
  await connectDatabase();
  if (durableUploadsEnabled()) await StoredUpload.init();
  await ensureDefaultCatalog();
  if (notificationEmailConfig()) await EmailNotification.init();
  startCompletionConfirmationWorker();
  startEmailNotificationWorker();
  app.listen(port, () => console.log(`ServeHub API listening on port ${port}`));
} catch (error) {
  console.error("ServeHub API startup failed:", error);
  process.exit(1);
}
