import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, LoaderCircle, MapPin, Search, SlidersHorizontal } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import { CategoryCard, EmptyCatalog, ServiceCard } from "../components/PublicCatalogCards.jsx";

export default function ServicesPage() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [categoriesError, setCategoriesError] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem("servehub_location") || "");
  const query = params.get("query") || "";
  const category = params.get("category") || "";
  const sort = params.get("sort") || "featured";
  const page = Number(params.get("page") || 1);
  const selectedCategory = useMemo(() => categories.find((item) => item.slug === category), [categories, category]);

  useEffect(() => {
    function syncLocation(event) {
      setSelectedLocation(event.detail.location);
    }
    window.addEventListener("servehub:location-change", syncLocation);
    return () => window.removeEventListener("servehub:location-change", syncLocation);
  }, []);

  useEffect(() => {
    api.get("/public/categories")
      .then(({ data }) => setCategories(data.categories))
      .catch((error) => {
        setCategoriesError(getErrorMessage(error));
        toast.error(getErrorMessage(error));
      });
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCatalogError("");
    const requestParams = { sort, page, limit: 12 };
    if (query) requestParams.query = query;
    if (category) requestParams.category = category;
    api.get("/public/services", { params: requestParams })
      .then(({ data }) => {
        if (active) {
          setServices(data.services);
          setPagination(data.pagination);
          setCatalogError("");
        }
      })
      .catch((error) => {
        if (active) {
          setCatalogError(getErrorMessage(error));
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [query, category, sort, page]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set("page", "1");
    setParams(next);
  }

  return (
    <main id="main-content" className="sh-public-page">
      <section className="sh-public-hero sh-public-hero--compact">
        <div className="sh-shell">
          <p className="sh-public-eyebrow">Explore skills and service expertise</p>
          <h1>Services, made easier to explore.</h1>
          <p>Browse categories and learn about the work represented on ServeHub. This is a discovery experience, not a booking marketplace.</p>
        </div>
      </section>

      <section className="sh-shell sh-public-section" aria-labelledby="browse-categories-title">
        <div className="sh-public-section__heading">
          <div><p className="sh-public-eyebrow">Browse by category</p><h2 id="browse-categories-title">Find a field of expertise.</h2></div>
          <span>{categories.length} {categories.length === 1 ? "category" : "categories"}</span>
        </div>
        {categories.length
          ? <div className="sh-catalog-category-grid">{categories.map((item) => <CategoryCard key={item.slug} category={item} />)}</div>
          : <EmptyCatalog title={categoriesError ? "Categories couldn't be loaded" : "No active categories"}>{categoriesError || "The catalog does not have any active public categories yet."}</EmptyCatalog>}
      </section>

      <section className="sh-public-section sh-public-section--muted" aria-labelledby="services-results-title">
        <div className="sh-shell">
          <div className="sh-public-section__heading">
            <div><p className="sh-public-eyebrow">Service highlights</p><h2 id="services-results-title">{selectedCategory ? selectedCategory.name : "Explore service details"}</h2></div>
            <p>{pagination.total} informational listings</p>
          </div>
          <div className="sh-catalog-filters">
            <label><Search size={16} /><span className="sr-only">Search services</span><input value={query} onChange={(event) => update("query", event.target.value)} placeholder="Search service name or skill" /></label>
            <label><SlidersHorizontal size={16} /><span className="sr-only">Filter category</span><select value={category} onChange={(event) => update("category", event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
            <label><span className="sr-only">Sort services</span><select value={sort} onChange={(event) => update("sort", event.target.value)}><option value="featured">Featured first</option><option value="name_asc">Name: A to Z</option><option value="name_desc">Name: Z to A</option><option value="newest">Recently added</option><option value="price_asc">Price: low to high</option></select></label>
          </div>
          {selectedLocation && <div className="sh-catalog-location-callout"><MapPin size={17} /><span>Looking for professionals around <strong>{selectedLocation}</strong>?</span><Link to={`/professionals?${new URLSearchParams({ location: selectedLocation, ...(category ? { category } : {}) }).toString()}`}>Browse verified profiles <ArrowRight size={15} /></Link></div>}

          {loading ? (
            <div className="sh-catalog-loading"><LoaderCircle className="animate-spin" />Loading the catalog…</div>
          ) : catalogError ? (
            <EmptyCatalog title="Service catalog couldn't be loaded">{catalogError}</EmptyCatalog>
          ) : services.length ? (
            <>
              <div className="sh-catalog-service-grid">{services.map((service) => <ServiceCard key={service.slug} service={service} />)}</div>
              <div className="sh-catalog-pagination">
                <span>Page {pagination.page} of {Math.max(pagination.pages, 1)}</span>
                <div>
                  <button type="button" disabled={page <= 1} onClick={() => update("page", String(page - 1))}>Previous</button>
                  <button type="button" disabled={page >= pagination.pages} onClick={() => update("page", String(page + 1))}>Next</button>
                </div>
              </div>
            </>
          ) : (
            <EmptyCatalog title="No service details match these filters">Try another search or choose a different category.</EmptyCatalog>
          )}
        </div>
      </section>
    </main>
  );
}
