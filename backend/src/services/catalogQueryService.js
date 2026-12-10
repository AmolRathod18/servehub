const publicLocationFields = ["city", "state", "country", "serviceLocation"];

function escapeRegex(value) {
  return String(value || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseCatalogPagination(query = {}, defaultLimit = 12) {
  const page = Number.parseInt(query.page, 10) || 1;
  const limit = Number.parseInt(query.limit, 10) || defaultLimit;
  return {
    page: Math.max(1, page),
    limit: Math.min(50, Math.max(1, limit))
  };
}

const cityAliases = [
  ["Bengaluru", "Bangalore"], ["Mysuru", "Mysore"], ["Mangaluru", "Mangalore"],
  ["Hubballi", "Hubli"], ["Belagavi", "Belgaum"], ["Tumakuru", "Tumkur"]
];

function locationWords(location) {
  return [...new Set(String(location || "").normalize("NFC").match(/[\p{L}\p{M}\p{N}]+/gu) || [])];
}

function locationPattern(word, prefix) {
  const lower = word.toLowerCase();
  const aliases = cityAliases.find((group) => group.some((name) =>
    name.toLowerCase() === lower || (prefix && lower.length >= 3 && name.toLowerCase().startsWith(lower))));
  const options = [...new Set([word, ...(aliases || [])])].map(escapeRegex);
  const ascii = /^[a-z0-9]+$/i.test(word);
  const left = ascii ? "\\b" : "";
  const right = ascii && (!prefix || /^\d{6}$/.test(word)) ? "\\b" : "";
  return left + (options.length > 1 ? `(?:${options.join("|")})` : options[0]) + right;
}

export function buildPublicProviderLocationFilter(location, { prefix = false } = {}) {
  const input = String(location || "").trim();
  if (!input) return {};
  const terms = locationWords(input);
  const patterns = terms.length ? terms.map((word) => locationPattern(word, prefix)) : [escapeRegex(input)];
  const filters = patterns.map((pattern) => ({
    $or: publicLocationFields.map((field) => ({
      [field]: { $regex: pattern, $options: "i" }
    }))
  }));
  return filters.length === 1 ? filters[0] : { $and: filters };
}

// Prefer the city and state for display. Keep an exact locality/PIN from
// the typed search only if the provider explicitly lists it as a service area.
export function buildLocationSuggestion(query, { city, state, country, serviceLocation }) {
  const trimmedCity = String(city || "").trim();
  const displayCity = cityAliases.find((group) => group.some((name) => name.toLowerCase() === trimmedCity.toLowerCase()))?.[0] || trimmedCity;
  const display = [displayCity, state, country].filter(Boolean).join(", ");
  if (!display) return null;
  const words = locationWords(query);
  const included = (word, value) => new RegExp(locationPattern(word, false), "i").test(value || "");
  const local = words.filter((word) => !included(word, display));
  const locality = local.length && local.every((word) => included(word, serviceLocation)) ? local.join(" ") : "";
  const label = locality ? [locality, display].join(", ") : display;
  const value = locality ? [locality, displayCity, state].filter(Boolean).join(", ") : display;
  return { city: displayCity, state, country, label, value: value.length <= 100 ? value : displayCity.slice(0, 100) };
}

export function serializePublicProvider(provider) {
  const id = String(provider._id);
  return {
    id,
    slug: id,
    name: provider.userId?.name || "Verified professional",
    profilePhotoUrl: provider.profilePhoto ? `/api/public/providers/${id}/photo` : null,
    serviceCategories: provider.serviceCategories || [],
    skills: provider.skills || [],
    experience: provider.experience || 0,
    description: provider.description || "",
    serviceLocation: provider.serviceLocation || "",
    isFeatured: Boolean(provider.isFeatured),
    city: provider.city || "",
    state: provider.state || "",
    country: provider.country || "",
    approvedAt: provider.reviewedAt || null,
    createdAt: provider.createdAt
  };
}
