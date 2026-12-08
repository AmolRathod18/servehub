import ServiceCatalogItem from "../models/ServiceCatalogItem.js";
import ServiceCategory from "../models/ServiceCategory.js";

export async function listAdminServices(_req, res, next) {
  try {
    const services = await ServiceCatalogItem.find()
      .populate("category", "name active isPublic")
      .sort({ sortOrder: 1, title: 1 });
    res.json({ services });
  } catch (error) {
    next(error);
  }
}

export async function updateAdminService(req, res, next) {
  try {
    const service = await ServiceCatalogItem.findById(req.params.id);
    if (!service) return res.status(404).json({ message: "Service not found" });
    const updates = {};
    if (Object.hasOwn(req.body, "bookable")) updates.bookable = req.body.bookable;
    if (Object.hasOwn(req.body, "bookingDurationMinutes")) updates.bookingDurationMinutes = Number(req.body.bookingDurationMinutes);
    if (updates.bookable && !Object.hasOwn(updates, "bookingDurationMinutes")) {
      updates.bookingDurationMinutes = service.bookingDurationMinutes || 60;
    }
    if (updates.bookable) {
      const category = await ServiceCategory.findById(service.category).select("active isPublic");
      if (!service.active || !category?.active || !category.isPublic) {
        return res.status(409).json({ message: "Only active public catalog services can be enabled for booking" });
      }
    }
    Object.assign(service, updates);
    await service.save();
    await service.populate("category", "name active isPublic");
    res.json({ service });
  } catch (error) {
    next(error);
  }
}
