import { useEffect, useId, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronLeft, ChevronRight, MapPin, Search, ShieldCheck, SlidersHorizontal } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import { CatalogSkeleton, EmptyCatalog, ProviderCard } from "../components/PublicCatalogCards.jsx";
import PublicPageIntro from "../components/PublicPageIntro.jsx";
import useLocationSuggestions, { locationEvent, locationKey, locationLabel, locationValue, normalizeLocation, saveLocation } from "../hooks/useLocationSuggestions.js";
import "./ProfessionalsPage.css";

export default function ProfessionalsPage() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [providers, setProviders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retryCount, setRetryCount] = useState(0);
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem(locationKey) || "");
  const query = params.get("query") || "";
  const category = params.get("category") || "";
  const service = params.get("service") || "";
  const serviceSlug = params.get("serviceSlug") || "";
  const location = normalizeLocation(params.has("location") ? params.get("location") : selectedLocation);
  const [locationOpen, setLocationOpen] = useState(false);
  const locationRef = useRef(null);
  const locationId = useId();
  const area = useLocationSuggestions(location, { open: locationOpen, category, serviceSlug });
  const sort = params.get("sort") || "newest";
  const requestedPage = Number(params.get("page") || 1);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const categoryName = categories.find((item) => item.slug === category)?.name;
  const hasFilters = Boolean(query || category || service || serviceSlug || location || sort !== "newest");

  useEffect(() => {
    function syncLocation(event) {
      const value = normalizeLocation(event.detail?.location);
      setSelectedLocation(value);
      const next = new URLSearchParams(window.location.search);
      next.set("location", value);
      next.delete("page");
      setParams(next);
    }
    window.addEventListener(locationEvent, syncLocation);
    return () => window.removeEventListener(locationEvent, syncLocation);
  }, [setParams]);

  useEffect(() => {
    api.get("/public/categories")
      .then(({ data }) => setCategories(data.categories))
      .catch((error) => toast.error(getErrorMessage(error)));
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadError("");
    const requestParams = { sort, page, limit: 12 };
    if (query) requestParams.query = query;
    if (category) requestParams.category = category;
    if (serviceSlug) requestParams.serviceSlug = serviceSlug;
    if (location) requestParams.location = location;
    const timer = window.setTimeout(() => {
      api.get("/public/providers", { params: requestParams, signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            setProviders(data.providers);
            setPagination(data.pagination);
          }
        })
        .catch((error) => {
          if (!controller.signal.aborted) {
            setLoadError(getErrorMessage(error));
          }
        })
        .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    }, query || location ? 240 : 0);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [query, category, serviceSlug, location, sort, page, retryCount]);

  function update(key, value) {
    if (key === "location") setSelectedLocation(value);
    const next = new URLSearchParams(params);
    if (key === "category") { next.delete("service"); next.delete("serviceSlug"); }
    if (value || key === "location") next.set(key, value);
    else next.delete(key);
    if (key !== "page") next.delete("page");
    setParams(next, { replace: key === "query" || key === "location" });
  }

  function clearFilters() {
    setSelectedLocation("");
    const next = new URLSearchParams(params);
    ["query", "category", "service", "serviceSlug", "sort", "page"].forEach((key) => next.delete(key));
    next.set("location", "");
    setParams(next);
  }

  function applyLocation(value) {
    const selected = saveLocation(value);
    window.dispatchEvent(new CustomEvent(locationEvent, { detail: { location: selected } }));
    setLocationOpen(false);
  }

  return (
    <main id="main-content" className="sh-public-page sh-pro-directory">
      <PublicPageIntro
        eyebrow="Professional directory"
        title="Find a professional"
        description="Browse approved profiles by service category or location. Open a profile to see experience and any services available to request."
      >
        <span className="sh-pro-directory__proof"><ShieldCheck size={17} aria-hidden="true" /> Approved, public profiles only</span>
      </PublicPageIntro>
      <section className="sh-shell sh-pro-directory__body" aria-labelledby="professional-results-title">
        <div className="sh-pro-directory__filters">
          <div className="sh-pro-directory__filter-heading">
            <h2><SlidersHorizontal size={18} aria-hidden="true" /> Refine your search</h2>
            {hasFilters && <button type="button" className="sh-pro-directory__clear" onClick={clearFilters}>Clear filters</button>}
          </div>
          <div className="sh-pro-directory__fields">
            <label><span>Provider name</span><span className="sh-pro-directory__input"><Search size={17} aria-hidden="true" /><input type="search" maxLength={100} value={query} onChange={(event) => update("query", event.target.value)} placeholder="Search by name" /></span></label>
            <label><span>Service category</span><select value={category} onChange={(event) => update("category", event.target.value)}><option value="">All categories</option>{category && !categoryName && <option value={category}>{category}</option>}{categories.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}</select></label>
            <div className="sh-pro-directory__location" ref={locationRef} onBlur={(event) => { if (!locationRef.current?.contains(event.relatedTarget)) setLocationOpen(false); }}>
              <label><span>Location</span><span className="sh-pro-directory__input"><MapPin size={17} aria-hidden="true" />
                <input type="search" maxLength={100} value={params.has("location") ? params.get("location") : selectedLocation}
                  onFocus={() => setLocationOpen(true)} onChange={(event) => { update("location", event.target.value); setLocationOpen(true); }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setLocationOpen(false);
                    if (event.key === "Enter") { event.preventDefault(); applyLocation(location); }
                  }} aria-expanded={locationOpen && location.length >= 2} aria-controls={locationId}
                  placeholder="Locality, city or PIN code" />
              </span></label>
              {locationOpen && location.length >= 2 && <div className="sh-pro-directory__location-results" id={locationId}>
                {area.loading ? <p role="status">Finding listed areas…</p> : area.error ? <p>Suggestions unavailable. You can still search by location.</p> : area.locations.length === 0 ? <p>No matching suggestions.</p> : area.locations.map((item) =>
                  <button type="button" key={locationValue(item)} onClick={() => applyLocation(locationValue(item))}><MapPin size={15} aria-hidden="true" />{locationLabel(item)}</button>)}
                <button type="button" className="sh-pro-directory__typed" onClick={() => applyLocation(location)}>Use “{location}”</button>
              </div>}
            </div>
            <label><span>Sort by</span><select value={sort} onChange={(event) => update("sort", event.target.value)}><option value="newest">Recently approved</option><option value="experience_desc">Most experience</option></select></label>
          </div>
        </div>

        <div className="sh-pro-directory__results-heading">
          <div>
            <h2 id="professional-results-title">{categoryName ? `Professionals in ${categoryName}` : "Browse profiles"}</h2>
            {service && <p>Service: {service}. Check each profile for booking availability.</p>}
            {location && <p>Searching near <strong>{location}</strong> <button className="sh-pro-directory__clear" type="button" onClick={() => applyLocation("")}>Clear location</button></p>}
          </div>
          <span className="sh-pro-directory__count" aria-live="polite">
            {loading ? "Searching…" : loadError ? "Results unavailable" : `${pagination.total.toLocaleString()} ${pagination.total === 1 ? "profile" : "profiles"}`}
          </span>
        </div>

        {loading && !providers.length ? <CatalogSkeleton kind="profiles" /> : loadError ? (
          <div className="sh-pro-directory__state">
            <EmptyCatalog title="Public profiles couldn’t be loaded">Something went wrong while retrieving profiles. Please try again.</EmptyCatalog>
            <button className="sh-pro-directory__clear" type="button" onClick={() => setRetryCount((value) => value + 1)}>Try again</button>
          </div>
        ) : providers.length ? (
          <>
            <div className="sh-professional-grid" aria-busy={loading}>{providers.map((provider) => <ProviderCard key={provider.id} provider={provider} showServiceArea={Boolean(location)} />)}</div>
            {pagination.pages > 1 && <nav className="sh-catalog-pagination" aria-label="Profile results pages">
              <span>Page {pagination.page} of {pagination.pages}</span>
              <div><button type="button" disabled={loading || page <= 1} onClick={() => update("page", String(page - 1))}><ChevronLeft size={15} aria-hidden="true" /> Previous</button><button type="button" disabled={loading || page >= pagination.pages} onClick={() => update("page", String(page + 1))}>Next <ChevronRight size={15} aria-hidden="true" /></button></div>
            </nav>}
          </>
        ) : (
          <div className="sh-pro-directory__state">
            <EmptyCatalog title={hasFilters ? "No profiles match this search" : "No public profiles available yet"}>
              {location ? `No listed professionals match this search in ${location}. Try the city name instead of the locality or PIN, or clear the location filter.` : hasFilters ? "Try another name or category." : "Approved professionals appear here once they choose to publish their profiles."}
            </EmptyCatalog>
            {hasFilters && <button className="sh-pro-directory__clear" type="button" onClick={clearFilters}>Clear filters</button>}
          </div>
        )}
      </section>
    </main>
  );
}
