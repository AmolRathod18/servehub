import { useEffect, useState } from "react";
import { LoaderCircle, Save, Tags } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";

export default function AdminServices() {
  const [services, setServices] = useState([]);
  const [edits, setEdits] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState("");

  useEffect(() => {
    api.get("/admin/services")
      .then(({ data }) => {
        setServices(data.services);
        setEdits(Object.fromEntries(data.services.map((service) => [service._id, {
          bookable: Boolean(service.bookable),
          bookingDurationMinutes: service.bookingDurationMinutes || 60
        }])));
      })
      .catch((error) => toast.error(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, []);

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

  return <section>
    <p className="text-sm font-semibold text-brand">Catalog management</p>
    <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Bookable services</h1>
    <p className="mt-2 max-w-3xl text-sm text-slate-500">Choose which active catalog services customers can request and set their appointment duration. Only professionals approved for the matching public category can receive those bookings.</p>
    {loading ? <div className="grid min-h-48 place-items-center text-slate-500"><LoaderCircle className="animate-spin" />Loading services…</div> : services.length ? <div className="mt-6 grid gap-3">
      {services.map((service) => {
        const values = edits[service._id];
        const categoryActive = service.category?.active && service.category?.isPublic;
        return <article key={service._id} className="card flex flex-col gap-4 md:flex-row md:items-center">
          <div className="min-w-0 flex-1">
            <h2 className="font-bold text-ink">{service.title}</h2>
            <p className="mt-1 text-xs text-slate-500">{service.category?.name || "Category unavailable"} · {service.active ? "Active" : "Inactive"}{!categoryActive ? " · Category not public" : ""}</p>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{service.description}</p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700">
            <input type="checkbox" className="h-4 w-4 accent-brand" checked={values.bookable} disabled={!values.bookable && (!service.active || !categoryActive)} onChange={(event) => update(service._id, "bookable", event.target.checked)} />
            Bookable
          </label>
          <label className="form-label md:w-40 md:shrink-0">Duration
            <select className="form-input" value={values.bookingDurationMinutes} onChange={(event) => update(service._id, "bookingDurationMinutes", Number(event.target.value))}>
              {[30, 60, 90, 120, 150, 180, 240, 300, 360, 420, 480].map((minutes) => <option value={minutes} key={minutes}>{minutes} minutes</option>)}
            </select>
          </label>
          <button type="button" className="btn-primary shrink-0" disabled={savingId === service._id || (values.bookable && (!categoryActive || !service.active))} onClick={() => save(service)}>
            {savingId === service._id ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}Save
          </button>
        </article>;
      })}
    </div> : <div className="card mt-6 text-sm text-slate-500"><Tags className="mb-2 text-brand" />No catalog services are available yet.</div>}
  </section>;
}
