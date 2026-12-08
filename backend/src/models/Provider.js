import mongoose from "mongoose";

export const SERVICE_CATEGORIES = [
  "Cleaning",
  "Electrician",
  "Plumbing",
  "Carpentry",
  "AC Repair",
  "Appliance Repair",
  "Painting",
  "Pest Control",
  "Salon and Grooming",
  "Other Services",
  "Home Cleaning",
  "Other Home Services",
  "Electrical",
  "Beauty & Wellness",
  "Moving",
  "Other Professional Services"
];

export const DOCUMENT_TYPES = ["identity", "address", "certificate"];

const fileSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
    documentType: { type: String, enum: DOCUMENT_TYPES, default: "identity" },
    uploadedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const workExperienceSchema = new mongoose.Schema(
  {
    organization: { type: String, trim: true, maxlength: 100 },
    role: { type: String, trim: true, maxlength: 100 },
    years: { type: Number, min: 0, max: 80 }
  },
  { _id: false }
);

const reviewEventSchema = new mongoose.Schema({
  action: { type: String, enum: ["Approved", "Rejected"], required: true },
  remarks: { type: String, trim: true, default: "", maxlength: 1000 },
  reviewedAt: { type: Date, required: true },
  reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }
});

const availabilityIntervalSchema = new mongoose.Schema({
  startTime: { type: String, required: true, match: /^([01]\d|2[0-3]):(00|30)$/ },
  endTime: { type: String, required: true, match: /^([01]\d|2[0-3]):(00|30)$/ }
}, { _id: false });

const weeklyAvailabilitySchema = new mongoose.Schema({
  dayOfWeek: { type: Number, required: true, min: 0, max: 6 },
  intervals: { type: [availabilityIntervalSchema], default: [] }
}, { _id: false });

const providerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    phone: { type: String, trim: true, default: "", maxlength: 30 },
    dateOfBirth: { type: Date, default: null },
    address: { type: String, trim: true, default: "", maxlength: 300 },
    country: { type: String, trim: true, default: "", maxlength: 100 },
    city: { type: String, trim: true, default: "", maxlength: 100 },
    state: { type: String, trim: true, default: "", maxlength: 100 },
    profilePhoto: { type: fileSchema, default: null },
    serviceCategories: { type: [{ type: String, trim: true, maxlength: 80 }], default: [] },
    skills: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    experience: { type: Number, min: 0, max: 80, default: 0 },
    workExperience: { type: [workExperienceSchema], default: [] },
    description: { type: String, trim: true, default: "", maxlength: 1500 },
    serviceLocation: { type: String, trim: true, default: "", maxlength: 300 },
    timeZone: { type: String, trim: true, default: "UTC", maxlength: 100 },
    weeklyAvailability: { type: [weeklyAvailabilitySchema], default: [] },
    documents: { type: [fileSchema], default: [] },
    applicationStatus: {
      type: String,
      enum: ["Draft", "Pending", "Approved", "Rejected"],
      default: "Draft",
      index: true
    },
    rejectionRemarks: { type: String, trim: true, default: "" },
    submittedAt: { type: Date, default: null },
    reviewedAt: { type: Date, default: null },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewHistory: { type: [reviewEventSchema], default: [] },
    publicListingEnabled: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false }
  },
  { timestamps: true }
);

providerSchema.index({ serviceCategories: 1, applicationStatus: 1 });
providerSchema.index({ applicationStatus: 1, publicListingEnabled: 1, isFeatured: 1, reviewedAt: -1 });
providerSchema.index({ createdAt: -1 });

export default mongoose.model("Provider", providerSchema);
