const requiredProfileFields = [
  ["phone", "Phone number"],
  ["address", "Address"],
  ["city", "City"],
  ["state", "State"],
  ["description", "Professional description"],
  ["serviceLocation", "Service location"]
];

export function getSubmissionIssues(provider) {
  const issues = requiredProfileFields
    .filter(([field]) => !String(provider[field] || "").trim())
    .map(([, label]) => `${label} is required`);
  if (!provider.serviceCategories.length) issues.push("Select at least one service category");
  if (!provider.skills.length) issues.push("Add at least one skill");
  if (!provider.profilePhoto) issues.push("Upload a profile photo");
  if (!provider.documents.length) issues.push("Upload at least one identity document");
  return issues;
}

export function serializeFile(file) {
  return {
    filename: file.filename,
    originalName: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    uploadedAt: new Date()
  };
}
