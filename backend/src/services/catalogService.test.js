import test from "node:test";
import assert from "node:assert/strict";
import { getMissingDefaults } from "./catalogService.js";

test("catalog default backfill fills only absent values", () => {
  const missing = getMissingDefaults(
    { name: "Custom name", active: false, featured: false, description: "" },
    { name: "Default name", active: true, featured: true, description: "Default description", isPublic: true }
  );

  assert.deepEqual(missing, { isPublic: true });
});
