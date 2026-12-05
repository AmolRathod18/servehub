import test from "node:test";
import assert from "node:assert/strict";
import { getSubmissionIssues } from "./applicationService.js";

test("submission validation reports each missing required profile field and attachment", () => {
  const issues = getSubmissionIssues({
    phone: "", address: "", city: "", state: "", description: "", serviceLocation: "",
    serviceCategories: [], skills: [], profilePhoto: null, documents: []
  });

  assert.equal(issues.length, 10);
  assert.ok(issues.includes("Phone number is required"));
  assert.ok(issues.includes("Upload a profile photo"));
  assert.ok(issues.includes("Upload at least one identity document"));
});

test("submission validation accepts a complete provider profile", () => {
  const issues = getSubmissionIssues({
    phone: "555-0100", address: "12 Example Street", city: "Springfield", state: "CA",
    description: "Experienced professional", serviceLocation: "Springfield",
    serviceCategories: ["Cleaning"], skills: ["Deep cleaning"], profilePhoto: { filename: "photo.jpg" },
    documents: [{ filename: "identity.pdf" }]
  });

  assert.deepEqual(issues, []);
});
