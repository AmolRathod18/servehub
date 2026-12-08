import mongoose from "mongoose";

const serviceCatalogItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCategory", required: true, index: true },
    description: { type: String, required: true, trim: true, maxlength: 800 },
    imageUrl: { type: String, required: true, trim: true, maxlength: 500 },
    startingPrice: { type: Number, min: 0, default: null },
    estimatedMinutes: { type: Number, min: 1, default: null },
    bookable: { type: Boolean, default: false, index: true },
    bookingDurationMinutes: { type: Number, min: 30, max: 480, default: 60 },
    active: { type: Boolean, default: true, index: true },
    featured: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 }
  },
  { timestamps: true }
);

serviceCatalogItemSchema.index({ category: 1, active: 1, sortOrder: 1 });

export default mongoose.model("ServiceCatalogItem", serviceCatalogItemSchema);
