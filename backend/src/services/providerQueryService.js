const locationFields = ["country", "state", "city", "serviceLocation", "address"];

export function buildLocationFilter(location) {
  const escapedLocation = String(location || "").trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!escapedLocation) return {};

  return {
    $or: locationFields.map((field) => ({
      [field]: { $regex: escapedLocation, $options: "i" }
    }))
  };
}
