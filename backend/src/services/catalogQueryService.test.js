import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPublicProviderLocationFilter,
  parseCatalogPagination,
  serializePublicProvider
} from "./catalogQueryService.js";

test("public provider serialization excludes private contact and verification fields", () => {
  const provider = {
    _id: "provider-id",
    userId: { name: "Jordan Lee", email: "private@example.com" },
    phone: "555-0100",
    address: "12 Private Street",
    documents: [{ filename: "identity.pdf" }],
    profilePhoto: { filename: "profile.png" },
    serviceCategories: ["Home Cleaning"],
    skills: ["Deep cleaning"],
    experience: 4,
    description: "A public profile description",
    serviceLocation: "North District",
    city: "Example City",
    state: "Example State",
    country: "Example Country",
    reviewedAt: new Date("2025-01-01T00:00:00Z"),
    isFeatured: true,
    publicListingEnabled: true
  };

  const result = serializePublicProvider(provider);

  assert.equal(result.name, "Jordan Lee");
  assert.equal(result.profilePhotoUrl, "/api/public/providers/provider-id/photo");
  assert.equal(result.isFeatured, true);
  assert.equal(Object.hasOwn(result, "phone"), false);
  assert.equal(Object.hasOwn(result, "email"), false);
  assert.equal(Object.hasOwn(result, "address"), false);
  assert.equal(Object.hasOwn(result, "documents"), false);
  assert.equal(Object.hasOwn(result, "publicListingEnabled"), false);
});

test("catalog pagination is bounded and location filters escape regex input", () => {
  assert.deepEqual(parseCatalogPagination({ page: "0", limit: "500" }), { page: 1, limit: 50 });
  assert.deepEqual(buildPublicProviderLocationFilter("North.*"), {
    $or: ["city", "state", "country", "serviceLocation"].map((field) => ({
      [field]: { $regex: "North\\.\\*", $options: "i" }
    }))
  });
});

test("comma-separated locations match each part across public location fields", () => {
  const fields = ["city", "state", "country", "serviceLocation"];
  assert.deepEqual(buildPublicProviderLocationFilter(" Bengaluru, Karnataka "), {
    $and: ["Bengaluru", "Karnataka"].map((term) => ({
      $or: fields.map((field) => ({
        [field]: { $regex: term, $options: "i" }
      }))
    }))
  });
});
