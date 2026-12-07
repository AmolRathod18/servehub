import ServiceCategory from "../models/ServiceCategory.js";
import ServiceCatalogItem from "../models/ServiceCatalogItem.js";
import { SERVICE_CATEGORIES } from "../models/Provider.js";

const categoryDefaults = [
  {
    name: "Home Cleaning",
    description: "Explore home-cleaning skills and profiles from professionals who serve your area.",
    imageId: "photo-1581578731548-c64695cc6952",
    featured: true
  },
  {
    name: "Electrician",
    description: "Browse electrical skills, experience and approved professional profiles.",
    imageId: "photo-1621905251918-48416bd8575a",
    featured: true
  },
  {
    name: "Plumbing",
    description: "Find profiles showcasing plumbing skills and service experience.",
    imageId: "photo-1607472586893-edb57bdc0e39",
    featured: true
  },
  {
    name: "Carpentry",
    description: "Explore carpentry, furniture and woodwork expertise.",
    imageId: "photo-1504148455328-c376907d081c"
  },
  {
    name: "AC Repair",
    description: "Browse air-conditioning maintenance and repair expertise.",
    imageId: "photo-1621905251918-48416bd8575a"
  },
  {
    name: "Appliance Repair",
    description: "Explore appliance troubleshooting and repair profiles.",
    imageId: "photo-1581092160562-40aa08e78837"
  },
  {
    name: "Painting",
    description: "Browse painting, surface-preparation and finishing experience.",
    imageId: "photo-1562259949-e8e7689d7828"
  },
  {
    name: "Pest Control",
    description: "Explore pest-control skills and approved professional profiles.",
    imageId: "photo-1581578731548-c64695cc6952"
  },
  {
    name: "Salon and Grooming",
    description: "Browse personal-care, salon and grooming expertise.",
    imageId: "photo-1522335789203-aabd1fc54bc9"
  },
  {
    name: "Other Professional Services",
    description: "Discover additional skills and professional service categories.",
    imageId: "photo-1521737711867-e3b97375f902"
  }
];

const legacyImages = {
  Cleaning: "photo-1581578731548-c64695cc6952",
  "Other Services": "photo-1521737711867-e3b97375f902",
  "Other Home Services": "photo-1521737711867-e3b97375f902",
  Electrical: "photo-1621905251918-48416bd8575a",
  "Beauty & Wellness": "photo-1522335789203-aabd1fc54bc9",
  Moving: "photo-1521737711867-e3b97375f902"
};

function imageUrl(imageId) {
  return `https://images.unsplash.com/${imageId}?auto=format&fit=crop&w=1200&q=82`;
}

export function slugify(value) {
  return String(value)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function getMissingDefaults(existing, defaults) {
  return Object.fromEntries(Object.entries(defaults).filter(([field]) =>
    existing[field] === undefined || existing[field] === null
  ));
}

async function upsertDefault(model, filter, defaults) {
  await model.updateOne(filter, { $setOnInsert: defaults }, { upsert: true });
  const existing = await model.findOne(filter).lean();
  if (!existing) throw new Error(`Unable to load catalog entry ${filter.slug}`);

  const missingDefaults = getMissingDefaults(existing, defaults);
  if (Object.keys(missingDefaults).length > 0) {
    await model.updateOne(filter, { $set: missingDefaults });
  }
}

export async function ensureDefaultCatalog() {
  const defaults = [
    ...categoryDefaults.map((category, index) => ({
      name: category.name,
      slug: slugify(category.name),
      description: category.description,
      imageUrl: imageUrl(category.imageId),
      active: true,
      featured: Boolean(category.featured),
      sortOrder: index,
      isPublic: true
    })),
    ...SERVICE_CATEGORIES.filter((name) => !categoryDefaults.some((category) => category.name === name))
      .map((name, index) => ({
        name,
        slug: slugify(name),
        description: `${name} provider category retained for existing profiles.`,
        imageUrl: imageUrl(legacyImages[name] || "photo-1521737711867-e3b97375f902"),
        active: true,
        featured: false,
        sortOrder: categoryDefaults.length + index,
        isPublic: false
      }))
  ];

  await Promise.all(defaults.map((category) =>
    upsertDefault(ServiceCategory, { slug: category.slug }, category)
  ));

  const categories = await ServiceCategory.find({ isPublic: true }).select("_id name slug imageUrl");
  const byName = new Map(categories.map((category) => [category.name, category]));
  const items = [
    ["Home Cleaning", "Home cleaning", "An overview of cleaning skills and the work professionals include in their profiles."],
    ["Home Cleaning", "Kitchen and bathroom cleaning", "Explore focused cleaning experience and related provider skills."],
    ["Electrician", "Electrical repairs", "Browse profiles describing electrical repair and installation experience."],
    ["Electrician", "Lighting and fixture work", "Explore lighting, fixtures and related electrical skills."],
    ["Plumbing", "Tap and pipe repairs", "Browse plumbing profiles with repair and maintenance experience."],
    ["Plumbing", "Leak inspection", "Explore leak-detection skills and provider service areas."],
    ["Carpentry", "Furniture and woodwork", "Browse furniture assembly, repair and woodworking experience."],
    ["AC Repair", "Air-conditioning maintenance", "Explore AC maintenance and troubleshooting skills."],
    ["Appliance Repair", "Appliance troubleshooting", "Browse profiles focused on diagnosing and repairing appliances."],
    ["Painting", "Interior painting", "Explore surface preparation, painting and finishing experience."],
    ["Pest Control", "Preventive pest-control work", "Browse the training and experience described by providers."],
    ["Salon and Grooming", "Salon and grooming expertise", "Explore personal-care skills and professional profiles."],
    ["Other Professional Services", "Professional service profiles", "Discover additional skills represented by ServeHub providers."]
  ];

  await Promise.all(items.map(([categoryName, title, description], index) => {
    const category = byName.get(categoryName);
    if (!category) return Promise.resolve();
    const slug = slugify(`${categoryName}-${title}`);
    return upsertDefault(
      ServiceCatalogItem,
      { slug },
      {
        title,
        slug,
        category: category._id,
        description,
        imageUrl: category.imageUrl,
        active: true,
        featured: index < 3,
        sortOrder: index
      }
    );
  }));
}
