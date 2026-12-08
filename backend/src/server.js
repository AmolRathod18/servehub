import "./config/env.js";
import app from "./app.js";
import { connectDatabase } from "./config/db.js";
import { ensureDefaultCatalog } from "./services/catalogService.js";
import { startCompletionConfirmationWorker } from "./services/completionConfirmationWorker.js";

const port = Number(process.env.PORT) || 5000;

try {
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be configured with at least 32 characters");
  }
  await connectDatabase();
  await ensureDefaultCatalog();
  startCompletionConfirmationWorker();
  app.listen(port, () => console.log(`ServeHub API listening on http://localhost:${port}`));
} catch (error) {
  console.error(`Startup failed: ${error.message}`);
  process.exit(1);
}
