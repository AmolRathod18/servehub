import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { LoaderCircle, Search } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import { EmptyCatalog, ProviderCard } from "../components/PublicCatalogCards.jsx";

export default function ProfessionalsPage() {
  const [params, setParams] = useSearchParams();
  const [categories, setCategories] = useState([]);
  const [providers, setProviders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 0, total: 0 });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [selectedLocation, setSelectedLocation] = useState(() => localStorage.getItem("servehub_location") || "");
  const query = params.get("query") || "";
  const category = params.get("category") || "";
  const service = params.get("service") || "";
  const location = params.has("location") ? params.get("location") : selectedLocation;
  const sort = params.get("sort") || "newest";
  const page = Number(params.get("page") || 1);

  useEffect(() => {
    function syncLocation(event) {
      const value = event.detail.location;
      setSelectedLocation(value);
      const next = new URLSearchParams(window.location.search);
      if (value) next.set("location", value);
      else next.delete("location");
      next.set("page", "1");
      setParams(next);
    }
    window.addEventListener("servehub:location-change", syncLocation);
    return () => window.removeEventListener("servehub:location-change", syncLocation);
  }, [setParams]);

  useEffect(() => {
    api.get("/public/categories")
      .then(({ data }) => setCategories(data.categories))
      .catch((error) => toast.error(getErrorMessage(error)));
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError("");
    const requestParams = { sort, page, limit: 12 };
    if (query) requestParams.query = query;
    if (category) requestParams.category = category;
    if (location) requestParams.location = location;
    api.get("/public/providers", { params: requestParams })
      .then(({ data }) => {
        if (active) {
          setProviders(data.providers);
          setPagination(data.pagination);
        }
      })
      .catch((error) => {
        if (active) {
          setLoadError(getErrorMessage(error));
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [query, category, location, sort, page]);

  function update(key, value) {
    if (key === "location") setSelectedLocation(value);
    const next = new URLSearchParams(params);
    if (key === "category") next.delete("service");
    if (value) next.set(key, value);
    else next.delete(key);
    next.set("page", "1");
    setParams(next);
  }

  return (
    <main id="main-content" className="sh-public-page">
      <section className="sh-public-hero sh-public-hero--compact">
        <div className="sh-shell">
          <p className="sh-public-eyebrow">Approved profiles only</p>
          <h1>Meet verified professionals.</h1>
          <p>Profiles are shown only after admin approval and provider opt-in. Bookable services can be requested from a professional’s profile; the provider must accept the request.</p>
        </div>
      </section>
      <section className="sh-shell sh-public-section">
        <div className="sh-public-section__heading"><div><p className="sh-public-eyebrow">Professional directory</p><h2>{service ? `Professionals for ${service}.` : "Explore public profiles."}</h2></div><span>{pagination.total} profiles</span></div>
        <div className="sh-catalog-filters">
          <label><Search size={16} /><span className="sr-only">Search professionals</span><input value={query} onChange={(event) => update("query", event.target.value)} placeholder="Search by provider name" /></label>
          <label><span className="sr-only">Filter category</span><select value={category} onChange={(event) => update("category", event.target.value)}><option value="">All categories</option>{categories.map((item) => <option value={item.slug} key={item.slug}>{item.name}</option>)}</select></label>
          <label><span className="sr-only">Filter location</span><input value={location} onChange={(event) => update("location", event.target.value)} placeholder="City or service area" /></label>
          <label><span className="sr-only">Sort professionals</span><select value={sort} onChange={(event) => update("sort", event.target.value)}><option value="newest">Recently approved</option><option value="experience_desc">Experience: high to low</option></select></label>
        </div>
        {loading ? <div className="sh-catalog-loading"><LoaderCircle className="animate-spin" />Loading public profiles…</div> : loadError ? <EmptyCatalog title="Public profiles couldn't be loaded">{loadError}</EmptyCatalog> : providers.length ? (
          <>
            <div className="sh-professional-grid">{providers.map((provider) => <ProviderCard key={provider.id} provider={provider} />)}</div>
            <div className="sh-catalog-pagination"><span>Page {pagination.page} of {Math.max(pagination.pages, 1)}</span><div><button type="button" disabled={page <= 1} onClick={() => update("page", String(page - 1))}>Previous</button><button type="button" disabled={page >= pagination.pages} onClick={() => update("page", String(page + 1))}>Next</button></div></div>
          </>
        ) : <EmptyCatalog title={service && location ? `No ${service} professionals in ${location} yet` : location ? `No public profiles in ${location} yet` : service ? `No professionals for ${service} yet` : "No public profiles available yet"}>
          {service || location
            ? "Try another service or area. Only approved professionals who have opted into public listing appear here."
            : "Only approved professionals who have opted into public listing appear in this directory."}
        </EmptyCatalog>}
      </section>
    </main>
  );
}
