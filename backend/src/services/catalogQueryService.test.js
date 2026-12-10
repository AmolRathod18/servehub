import test from "node:test";
import assert from "node:assert/strict";
import {
  buildPublicProviderLocationFilter,
  buildLocationSuggestion,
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

function matches(row, filter) {
  return Object.entries(filter).every(([field, predicate]) => {
    if (field === "$or") return predicate.some((part) => matches(row, part));
    if (field === "$and") return predicate.every((part) => matches(row, part));
    return new RegExp(predicate.$regex, predicate.$options).test(row[field] || "");
  });
}

const listed = { city: "Bengaluru", state: "Karnataka", country: "India", serviceLocation: "Hosa Road, Electronic City - 560100" };

test("catalog pagination is bounded", () => {
  assert.deepEqual(parseCatalogPagination({ page: "0", limit: "500" }), { page: 1, limit: 50 });
});

test("aliases, PIN codes, separators and location parts match public service areas only", () => {
  for (const value of ["Bangalore", "Hosa Road Bangalore", "Bangalore, Karnataka", "Electronic-City 560100", "Karnataka, 560100", "Hosa   Road / Bengaluru"]) {
    assert.ok(matches(listed, buildPublicProviderLocationFilter(value)), value);
  }
  for (const value of ["560101", "Mumbai, Karnataka", "Hosa Road Mysuru", "56010", "Bangalore, Delhi"]) {
    assert.equal(matches(listed, buildPublicProviderLocationFilter(value)), false, value);
  }
  assert.equal(matches({ ...listed, address: "Private Town" }, buildPublicProviderLocationFilter("Private Town")), false);
  assert.ok(matches(listed, buildPublicProviderLocationFilter("bang", { prefix: true })));
  assert.ok(matches(listed, buildPublicProviderLocationFilter("Hosa Ro", { prefix: true })));
  assert.equal(matches(listed, buildPublicProviderLocationFilter("Hosa Ro")), false);
});

test("region and locality suggestions round-trip through the same search rules", () => {
  const row = { ...listed, city: "Bangalore" };
  const suggestion = buildLocationSuggestion("Hosa Road", row);
  assert.equal(suggestion.label, "Hosa Road, Bengaluru, Karnataka, India");
  assert.ok(matches(row, buildPublicProviderLocationFilter(suggestion.value)));
  assert.equal(Object.hasOwn(suggestion, "serviceLocation"), false);
  const pin = buildLocationSuggestion("560100", row);
  assert.match(pin.label, /^560100, Bengaluru/);
  assert.ok(matches(row, buildPublicProviderLocationFilter(pin.value)));
  const city = buildLocationSuggestion("Bang", row);
  assert.equal(city.label, "Bengaluru, Karnataka, India");
  assert.ok(matches(row, buildPublicProviderLocationFilter(city.value)));
});
