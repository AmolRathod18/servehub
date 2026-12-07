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

export function buildPublicProviderLocationFilter(location) {
  const safeLocation = escapeRegex(location);
  if (!safeLocation) return {};
  return {
    $or: publicLocationFields.map((field) => ({
      [field]: { $regex: safeLocation, $options: "i" }
    }))
  };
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
