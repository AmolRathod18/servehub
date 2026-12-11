import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Search, SlidersHorizontal } from "lucide-react";
import api, { getErrorMessage } from "../services/api.js";
import { CatalogSkeleton, EmptyCatalog, ServiceCard } from "../components/PublicCatalogCards.jsx";
import PublicPageIntro from "../components/PublicPageIntro.jsx";
import "./ServicesPage.css";

const sortOptions = [
  ["featured", "Featured first"], ["name_asc", "Name: A to Z"], ["name_desc", "Name: Z to A"],
  ["newest", "Recently added"], ["price_asc", "Price: low to high"]
];

export default function ServicesPage() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [services, setServices] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [categoriesError, setCategoriesError] = useState(false);
  const [categoryRetry, setCategoryRetry] = useState(0);
  const [retry, setRetry] = useState(0);
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem("servehub_location") || "");
  const query = params.get("query") || "";
  const category = params.get("category") || "";
  const requestedSort = params.get("sort");
  const sort = sortOptions.some(([value]) => value === requestedSort) ? requestedSort : "featured";
  const requestedPage = Number(params.get("page") || 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const hasFilters = Boolean(query || category || sort !== "featured");
  const selectedCategory = useMemo(() => categories.find((item) => item.slug === category), [categories, category]);

  useEffect(() => {
    function syncLocation(event) {
      setSelectedLocation(event.detail.location);
    }
    window.addEventListener("servehub:location-change", syncLocation);
    return () => window.removeEventListener("servehub:location-change", syncLocation);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setCategoriesError(false);
    api.get("/public/categories", { signal: controller.signal })
      .then(({ data }) => { if (!controller.signal.aborted) setCategories(data.categories); })
      .catch(() => { if (!controller.signal.aborted) setCategoriesError(true); });
    return () => controller.abort();
  }, [categoryRetry]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setCatalogError("");
    const requestParams = { sort, page, limit: 12 };
    if (query) requestParams.query = query;
    if (category) requestParams.category = category;
    const timer = window.setTimeout(() => {
      api.get("/public/services", { params: requestParams, signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            setServices(data.services);
            setPagination(data.pagination);
            setCatalogError("");
          }
        })
        .catch((error) => {
          if (!controller.signal.aborted) {
            setCatalogError(getErrorMessage(error));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, query ? 240 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, category, sort, page, retry]);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: key === "query" });
  }

  function clearFilters() {
    const next = new URLSearchParams(params);
    ["query", "category", "sort", "page"].forEach((key) => next.delete(key));
    setParams(next);
  }

  return (
    <main id="main-content" className="sh-public-page sh-services-catalog">
      <PublicPageIntro eyebrow="Service catalog" title="Find the service you need" description="Explore what each service includes and compare starting prices when listed. To request an appointment, choose a professional who offers that service.">
        <Link to="/categories">Browse all categories <ArrowRight size={16} aria-hidden="true" /></Link>
      </PublicPageIntro>

      <section className="sh-shell sh-services-catalog__body" aria-labelledby="services-results-title">
        <div className="sh-services-catalog__filters">
          <div className="sh-services-catalog__filter-top">
            <h2><SlidersHorizontal size={18} aria-hidden="true" /> Refine your search</h2>
            {hasFilters && <button type="button" className="sh-services-catalog__action" onClick={clearFilters}>Clear filters</button>}
          </div>
          <div className="sh-services-catalog__fields">
            <label><span>Search services</span><span className="sh-services-catalog__search"><Search size={17} aria-hidden="true" /><input type="search" maxLength={100} value={query} onChange={(event) => update("query", event.target.value)} placeholder="Enter a service name or skill" /></span></label>
            <label><span>Category</span><select aria-label="Category" value={category} onChange={(event) => update("category", event.target.value)}><option value="">All categories</option>{category && !selectedCategory && <option value={category}>{category}</option>}{categories.map((item) => <option key={item.slug} value={item.slug}>{item.name}</option>)}</select></label>
            <label><span>Sort by</span><select aria-label="Sort by" value={sort} onChange={(event) => update("sort", event.target.value)}>{sortOptions.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          </div>
          {categoriesError && <div className="sh-services-catalog__filter-warning"><p role="status">Categories couldn’t load. You can still search services by name.</p><button className="sh-services-catalog__action" type="button" onClick={() => setCategoryRetry((n) => n + 1)}>Reload categories</button></div>}
        </div>

        {selectedLocation && <aside className="sh-catalog-location-callout"><MapPin size={17} aria-hidden="true" /><span>Looking for professionals around <strong>{selectedLocation}</strong>?</span><Link to={`/professionals?${new URLSearchParams({ location: selectedLocation, ...(category ? { category } : {}) }).toString()}`}>Browse verified profiles <ArrowRight size={15} aria-hidden="true" /></Link></aside>}

        <div className="sh-services-catalog__results">
          <h2 id="services-results-title">{selectedCategory?.name || "Browse services"}</h2>
          <span aria-live="polite">{loading ? "Searching…" : catalogError ? "Results unavailable" : `${pagination.total.toLocaleString()} ${pagination.total === 1 ? "service" : "services"}`}</span>
        </div>
        {loading && !services.length ? <CatalogSkeleton kind="services" /> : catalogError ? (
          <div className="sh-services-catalog__state">
            <EmptyCatalog title="Service catalog couldn’t be loaded">Try again to reload the service listings.</EmptyCatalog>
            <button type="button" className="sh-services-catalog__action" onClick={() => setRetry((n) => n + 1)}>Try again</button>
          </div>
        ) : services.length ? (
          <>
            <div className="sh-catalog-service-grid" aria-busy={loading}>{services.map((service) => <ServiceCard key={service.slug} service={service} />)}</div>
            {pagination.pages > 1 && <nav className="sh-catalog-pagination" aria-label="Service results pages">
              <span>Page {pagination.page} of {pagination.pages}</span>
              <div>
                <button type="button" disabled={loading || page <= 1} onClick={() => update("page", String(page - 1))}><ChevronLeft size={15} aria-hidden="true" />Previous</button>
                <button type="button" disabled={loading || page >= pagination.pages} onClick={() => update("page", String(page + 1))}>Next <ChevronRight size={15} aria-hidden="true" /></button>
              </div>
            </nav>}
          </>
        ) : (
          <div className="sh-services-catalog__state">
            <EmptyCatalog title={hasFilters ? "No services match this search" : "No services are listed yet"}>{hasFilters ? "Try another search term or a different category." : "New service listings will appear here when published."}</EmptyCatalog>
            {hasFilters && <button type="button" className="sh-services-catalog__action" onClick={clearFilters}>Clear filters</button>}
          </div>
        )}
      </section>
    </main>
  );
}
