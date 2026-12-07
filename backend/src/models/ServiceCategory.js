import mongoose from "mongoose";

const serviceCategorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 500 },
    imageUrl: { type: String, required: true, trim: true, maxlength: 500 },
    active: { type: Boolean, default: true, index: true },
    featured: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    isPublic: { type: Boolean, default: true }
  },
  { timestamps: true }
);

serviceCategorySchema.index({ isPublic: 1, active: 1, sortOrder: 1 });

export default mongoose.model("ServiceCategory", serviceCategorySchema);
