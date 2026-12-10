import AdminPageHeader from "../components/AdminPageHeader.jsx";
import { useEffect, useState } from "react";
import { LoaderCircle, Save, Tags } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";

export default function AdminServices() {
  const [query, setQuery] = useState("");
  const [services, setServices] = useState([]);
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [retry, setRetry] = useState(0);
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    setLoading(true);
    setLoadError("");
    api.get("/admin/services")
      .then(({ data }) => {
        setServices(data.services);
        setEdits(Object.fromEntries(data.services.map((service) => [service._id, {
          bookable: Boolean(service.bookable),
          bookingDurationMinutes: service.bookingDurationMinutes || 60
        }])));
      })
      .catch((error) => setLoadError(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, [retry]);

  function update(id, field, value) {
    setEdits((current) => ({ ...current, [id]: { ...current[id], [field]: value } }));
  }

  async function save(service) {
    const values = edits[service._id];
    setSavingId(service._id);
    try {
      const { data } = await api.patch(`/admin/services/${service._id}`, {
        bookable: values.bookable,
        bookingDurationMinutes: Number(values.bookingDurationMinutes)
      });
      setServices((current) => current.map((item) => item._id === service._id ? data.service : item));
      toast.success(values.bookable ? "Bookable service settings saved" : "Service is no longer bookable");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingId("");
    }
  }

  const visibleServices = services.filter((item) => [item.title, item.category?.name].some((text) => text?.toLowerCase().includes(query.trim().toLowerCase())));

  return <section>
    <AdminPageHeader section="Catalog" title="Bookable services" description="Choose which services customers can book and set their appointment duration." />
    {!loading && services.length > 0 && <label className="form-label admin-catalog-search">Find a service<input className="form-input" type="search" placeholder="Search name or category" value={query} onChange={(event) => setQuery(event.target.value)} /></label>}
    {loading ? <div className="grid min-h-48 place-items-center text-slate-500"><LoaderCircle className="animate-spin" />Loading services…</div> : loadError ? <div className="admin-load-error" role="alert"><strong>Couldn’t load services</strong><p>{loadError}</p><button type="button" className="btn-secondary" onClick={() => setRetry((value) => value + 1)}>Try again</button></div> : visibleServices.length ? <div className="mt-6 grid gap-3">
      {visibleServices.map((service) => {
        const values = edits[service._id];
        const categoryActive = service.category?.active && service.category?.isPublic;
        return <article key={service._id} className="card flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-ink">{service.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{service.category?.name || "Category unavailable"} · {service.active ? "Active" : "Inactive"}{!categoryActive ? " · Category not public" : ""}</p>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{service.description}</p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-brand" checked={values.bookable} disabled={!values.bookable && (!service.active || !categoryActive)} onChange={(event) => update(service._id, "bookable", event.target.checked)} />
            Bookable
          </label>
          <label className="form-label sm:w-44">Duration
            <select className="form-input" value={values.bookingDurationMinutes} onChange={(event) => update(service._id, "bookingDurationMinutes", Number(event.target.value))}>
              {[30, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480].map((minutes) => <option value={minutes} key={minutes}>{minutes} minutes</option>)}
            </select>
          </label>
          <button type="button" className="btn-primary shrink-0" disabled={savingId === service._id || (values.bookable && (!categoryActive || !service.active))} onClick={() => save(service)}>
            {savingId === service._id ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}Save
          </button>
        </article>;
      })}
    </div> : <div className="card mt-6 text-sm text-slate-500"><Tags className="mb-2 text-brand" />{services.length ? "No services match this search." : "No catalog services are available yet."}</div>}
  </section>;
}
