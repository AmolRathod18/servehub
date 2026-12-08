const requiredProfileFields = [
  ["phone", "Phone number"],
  ["address", "Address"],
  ["country", "Country"],
  ["city", "City"],
  ["state", "State"],
  ["description", "Professional description"],
  ["serviceLocation", "Service location"]
];

const editableStatuses = new Set(["Draft", "Pending", "Approved", "Rejected"]);
const submittableStatuses = new Set(["Draft", "Rejected"]);
const profileFields = Object.freeze([
  "phone", "dateOfBirth", "address", "country", "city", "state", "serviceCategories", "skills", "experience",
  "workExperience", "description", "serviceLocation"
]);

export function isProfileEditable(status) {
  return editableStatuses.has(status);
}

export function getEditableProfileFields(status) {
  return editableStatuses.has(status) ? profileFields : [];
}

export function canSubmitApplication(status) {
  return submittableStatuses.has(status);
}

export function getSubmissionIssues(provider) {
  const issues = requiredProfileFields
    .filter(([field]) => !String(provider[field] || "").trim())
    .map(([, label]) => `${label} is required`);
  if (!provider.serviceCategories.length) issues.push("Select at least one service category");
  if (!provider.skills.length) issues.push("Add at least one skill");
  if (!provider.profilePhoto) issues.push("Upload a profile photo");
  if (!provider.documents.some((document) => !document.documentType || document.documentType === "identity")) {
    issues.push("Upload an identity proof document");
  }
  return issues;
}

export function serializeFile(file, documentType = "identity") {
  return {
    filename: file.filename,
    originalName: file.originalname,
    mimetype: file.mimetype,
    size: file.size,
    documentType,
    uploadedAt: new Date()
  };
}
