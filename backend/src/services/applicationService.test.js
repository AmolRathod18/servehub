import test from "node:test";
import assert from "node:assert/strict";
import {
  canSubmitApplication,
  getEditableProfileFields,
  getSubmissionIssues,
  isProfileEditable
} from "./applicationService.js";
import { buildLocationFilter } from "./providerQueryService.js";

test("providers can edit profiles in every application status but only submit drafts and rejected applications", () => {
  for (const status of ["Draft", "Pending", "Approved", "Rejected"]) {
    assert.equal(isProfileEditable(status), true, `${status} profiles should be editable`);
    assert.ok(getEditableProfileFields(status).includes("city"), `${status} providers should be able to update their city`);
    assert.ok(getEditableProfileFields(status).includes("serviceLocation"), `${status} providers should be able to update their service area`);
  }
  assert.deepEqual(getEditableProfileFields("Unknown"), []);
  assert.equal(canSubmitApplication("Draft"), true);
  assert.equal(canSubmitApplication("Rejected"), true);
  assert.equal(canSubmitApplication("Pending"), false);
  assert.equal(canSubmitApplication("Approved"), false);
});

test("location filters search all supported address fields and escape regex input", () => {
  assert.deepEqual(buildLocationFilter(""), {});
  const filter = buildLocationFilter("Bay.*");
  assert.deepEqual(Object.keys(filter.$or[0]), ["country"]);
  assert.equal(filter.$or.length, 5);
  assert.deepEqual(filter.$or.map((entry) => Object.keys(entry)[0]), [
    "country", "state", "city", "serviceLocation", "address"
  ]);
  assert.equal(filter.$or[0].country.$regex, "Bay\\.\\*");
  assert.equal(filter.$or[0].country.$options, "i");
});

test("submission validation reports each missing required profile field and attachment", () => {
  const issues = getSubmissionIssues({
    phone: "", address: "", country: "", city: "", state: "", description: "", serviceLocation: "",
    serviceCategories: [], skills: [], profilePhoto: null, documents: []
  });

  assert.equal(issues.length, 11);
  assert.ok(issues.includes("Phone number is required"));
  assert.ok(issues.includes("Country is required"));
  assert.ok(issues.includes("Upload a profile photo"));
  assert.ok(issues.includes("Upload an identity proof document"));
});

test("submission validation accepts a complete provider profile", () => {
  const issues = getSubmissionIssues({
    phone: "555-0100", address: "12 Example Street", country: "USA", city: "Springfield", state: "CA",
    description: "Experienced professional", serviceLocation: "Springfield",
    serviceCategories: ["Cleaning"], skills: ["Deep cleaning"], profilePhoto: { filename: "photo.jpg" },
    documents: [{ filename: "identity.pdf" }]
  });

  assert.deepEqual(issues, []);
});

test("submission requires identity proof but accepts address proof as an optional extra", () => {
  const provider = {
    phone: "555-0100", address: "12 Example Street", country: "USA", city: "Springfield", state: "CA",
    description: "Experienced professional", serviceLocation: "Springfield",
    serviceCategories: ["Cleaning"], skills: ["Deep cleaning"], profilePhoto: { filename: "photo.jpg" },
    documents: [{ filename: "address.pdf", documentType: "address" }]
  };

  assert.ok(getSubmissionIssues(provider).includes("Upload an identity proof document"));
  provider.documents.push({ filename: "identity.pdf", documentType: "identity" });
  assert.deepEqual(getSubmissionIssues(provider), []);
});
