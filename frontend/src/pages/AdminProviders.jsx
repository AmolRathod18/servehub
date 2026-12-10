import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, FileSearch, LoaderCircle, Search, SlidersHorizontal } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import StatusBadge from "../components/StatusBadge.jsx";

const statuses = ["Draft", "Pending", "Approved", "Rejected"];

function providerLocation(provider) {
  return [provider.city, provider.state, provider.country].filter(Boolean).join(", ") || "—";
}

function registeredDate(provider) {
  return provider.createdAt ? new Date(provider.createdAt).toLocaleDateString() : "—";
}

export default function AdminProviders() {
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("search") || "");
  const [locationSearch, setLocationSearch] = useState(params.get("location") || "");
  const [data, setData] = useState({ providers: [], pagination: { page: 1, pages: 0, total: 0 } });
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const status = params.get("status") || "";
  const category = params.get("category") || "";
  const location = params.get("location") || "";
  const page = Number(params.get("page") || 1);

  useEffect(() => {
    api.get("/admin/categories")
      .then(({ data: result }) => setCategories(result.categories))
      .catch((error) => toast.error(getErrorMessage(error)));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      const next = new URLSearchParams(window.location.search);
      if (search.trim()) next.set("search", search.trim());
      else next.delete("search");
      if (locationSearch.trim()) next.set("location", locationSearch.trim());
      else next.delete("location");
      next.set("page", "1");
      if (next.toString() !== window.location.search.replace(/^\?/, "")) setParams(next, { replace: true });
    }, 250);
    return () => clearTimeout(timer);
  }, [search, locationSearch, setParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get("/admin/providers", { params: { page, limit: 10, search: params.get("search") || "", status, category, location } })
      .then(({ data: result }) => { if (active) setData(result); })
      .catch((error) => { if (active) toast.error(getErrorMessage(error)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [page, params, status, category, location]);

  function updateFilter(key, value) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    next.set("page", "1");
    setParams(next);
  }

  return (
    <div>
      <div className="mb-7"><p className="text-sm font-semibold text-brand">Directory</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Provider applications</h1><p className="mt-2 text-sm text-slate-500">Search profiles, check documents, and manage application decisions.</p></div>
      <div className="card mb-5">
        <div className="flex items-center gap-2 text-sm font-bold"><SlidersHorizontal size={17} className="text-brand" />Search and filter</div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[2fr_1.4fr_1fr_1.4fr]">
          <label><span className="sr-only">Search providers</span><span className="relative block"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input className="form-input form-input--with-leading-icon" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name or email" /></span></label>
          <label><span className="sr-only">Filter by location</span><input className="form-input mt-0" value={locationSearch} onChange={(event) => setLocationSearch(event.target.value)} placeholder="Country, city, area" /></label>
          <select className="form-input mt-0" aria-label="Application status" value={status} onChange={(event) => updateFilter("status", event.target.value)}><option value="">All statuses</option>{statuses.map((item) => <option key={item}>{item}</option>)}</select>
          <select className="form-input mt-0" aria-label="Service category" value={category} onChange={(event) => updateFilter("category", event.target.value)}><option value="">All categories</option>{categories.map((item) => <option key={item._id} value={item.name}>{item.name}{item.active ? "" : " (archived)"}</option>)}</select>
        </div>
      </div>
      {loading ? <div className="grid min-h-56 place-items-center text-slate-500"><LoaderCircle className="animate-spin" />Loading providers…</div> : data.providers.length ? <>
        <div className="mb-3 text-sm text-slate-500">Showing <strong className="text-ink">{data.providers.length}</strong> of <strong className="text-ink">{data.pagination.total}</strong> providers</div>
        <ul className="grid gap-3 sm:hidden" aria-label="Provider applications">
          {data.providers.map((provider) => (
            <li className="card" key={provider._id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-bold text-ink">{provider.userId?.name || "Provider"}</p>
                  <p className="text-xs text-slate-600">{provider.userId?.email}</p>
                </div>
                <StatusBadge status={provider.applicationStatus} />
              </div>
              <dl className="my-4 grid grid-cols-2 gap-3 text-sm text-slate-700">
                <div><dt className="font-semibold">Phone</dt><dd>{provider.phone || "—"}</dd></div>
                <div><dt className="font-semibold">Registered</dt><dd>{registeredDate(provider)}</dd></div>
                <div><dt className="font-semibold">Categories</dt><dd>{provider.serviceCategories?.join(", ") || "—"}</dd></div>
                <div><dt className="font-semibold">Location</dt><dd>{providerLocation(provider)}</dd></div>
              </dl>
              <Link className="btn-secondary w-full" to={`/admin/providers/${provider._id}`}>View details</Link>
            </li>
          ))}
        </ul>
        <p className="mb-2 hidden text-xs text-slate-500 sm:block lg:hidden">Scroll the table to see all columns.</p>
        <div className="table-wrap hidden sm:block" role="region" aria-label="Provider applications table" tabIndex={0}>
          <table className="w-full text-left">
            <thead className="bg-slate-50 text-xs font-bold uppercase tracking-wider text-slate-400">
              <tr>
                {["Provider", "Phone", "Service categories", "Location", "Registered", "Status", "Actions"].map((column) => (
                  <th key={column} scope="col" className="table-cell">{column}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.providers.map((provider) => (
                <tr key={provider._id} className="hover:bg-slate-50/70">
                  <td className="table-cell min-w-40">
                    <p className="max-w-56 whitespace-normal font-bold text-ink">{provider.userId?.name || "Provider"}</p>
                    <p className="mt-1 max-w-56 whitespace-normal text-xs text-slate-600">{provider.userId?.email}</p>
                  </td>
                  <td className="table-cell text-slate-500">{provider.phone || "—"}</td>
                  <td className="table-cell max-w-[220px] whitespace-normal text-slate-500">{provider.serviceCategories?.join(", ") || "—"}</td>
                  <td className="table-cell text-slate-500">{providerLocation(provider)}</td>
                  <td className="table-cell text-slate-500">{registeredDate(provider)}</td>
                  <td className="table-cell"><StatusBadge status={provider.applicationStatus} /></td>
                  <td className="table-cell"><Link className="font-bold text-brand hover:underline" to={`/admin/providers/${provider._id}`}>Details</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="mt-4 flex items-center justify-between"><p className="text-sm text-slate-500">Page {data.pagination.page} of {Math.max(data.pagination.pages, 1)}</p><div className="flex gap-2"><button aria-label="Previous page" disabled={page <= 1} className="btn-secondary px-3 py-2" onClick={() => updateFilter("page", String(page - 1))}><ChevronLeft size={17} /></button><button aria-label="Next page" disabled={page >= data.pagination.pages} className="btn-secondary px-3 py-2" onClick={() => updateFilter("page", String(page + 1))}><ChevronRight size={17} /></button></div></div>
      </> : <div className="card py-14 text-center"><FileSearch className="mx-auto text-slate-300" size={32} /><p className="mt-3 font-bold">No providers found</p><p className="mt-1 text-sm text-slate-500">Try another search or clear one of your filters.</p></div>}
    </div>
  );
}
