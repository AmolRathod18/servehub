import mongoose from "mongoose";

export const SERVICE_CATEGORIES = [
  "Cleaning",
  "Plumbing",
  "Electrical",
  "Beauty & Wellness",
  "Appliance Repair",
  "Painting",
  "Carpentry",
  "Pest Control",
  "Moving"
];

const fileSchema = new mongoose.Schema(
  {
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    mimetype: { type: String, required: true },
    size: { type: Number, required: true },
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

const providerSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
    phone: { type: String, trim: true, default: "", maxlength: 30 },
    address: { type: String, trim: true, default: "", maxlength: 300 },
    city: { type: String, trim: true, default: "", maxlength: 100 },
    state: { type: String, trim: true, default: "", maxlength: 100 },
    profilePhoto: { type: fileSchema, default: null },
    serviceCategories: {
      type: [{ type: String, enum: SERVICE_CATEGORIES }],
      default: []
    },
    skills: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    experience: { type: Number, min: 0, max: 80, default: 0 },
    workExperience: { type: [workExperienceSchema], default: [] },
    description: { type: String, trim: true, default: "", maxlength: 1500 },
    serviceLocation: { type: String, trim: true, default: "", maxlength: 300 },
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
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null }
  },
  { timestamps: true }
);

providerSchema.index({ serviceCategories: 1, applicationStatus: 1 });
providerSchema.index({ createdAt: -1 });

export default mongoose.model("Provider", providerSchema);
