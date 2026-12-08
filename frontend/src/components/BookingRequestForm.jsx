import { useEffect, useState } from "react";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";

function dateInTimeZone(date, timeZone) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.filter(({ type }) => type !== "literal").map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(date, count) {
  const result = new Date(`${date}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + count);
  return result.toISOString().slice(0, 10);
}

function formatSlot(date, timeZone) {
  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(date));
}

export default function BookingRequestForm({ providerId, providerTimeZone = "UTC" }) {
  const [timeZone, setTimeZone] = useState(providerTimeZone);
  const [services, setServices] = useState([]);
  const [serviceId, setServiceId] = useState("");
  const [date, setDate] = useState(() => dateInTimeZone(new Date(), providerTimeZone));
  const [slots, setSlots] = useState([]);
  const [startsAt, setStartsAt] = useState("");
  const [serviceAddress, setServiceAddress] = useState("");
  const [instructions, setInstructions] = useState("");
  const [loadingServices, setLoadingServices] = useState(true);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const minimumDate = dateInTimeZone(new Date(), timeZone);
  const maximumDate = addDays(minimumDate, 90);

  useEffect(() => {
    let active = true;
    api.get(`/public/providers/${providerId}/booking-services`)
      .then(({ data }) => {
        if (!active) return;
        setServices(data.services);
        setTimeZone(data.timeZone || providerTimeZone);
        setDate(dateInTimeZone(new Date(), data.timeZone || providerTimeZone));
        setServiceId(data.services[0]?.id || "");
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError));
      })
      .finally(() => { if (active) setLoadingServices(false); });
    return () => { active = false; };
  }, [providerId]);

  useEffect(() => {
    if (!serviceId || !date) {
      setSlots([]);
      setStartsAt("");
      return undefined;
    }
    let active = true;
    setLoadingSlots(true);
    setError("");
    setStartsAt("");
    api.get(`/public/providers/${providerId}/availability`, { params: { serviceId, date } })
      .then(({ data }) => { if (active) setSlots(data.slots); })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoadingSlots(false); });
    return () => { active = false; };
  }, [date, providerId, serviceId]);

  async function submit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const { data } = await api.post("/customer/bookings", { providerId, serviceId, startsAt, serviceAddress, instructions });
      setConfirmation(data.booking);
      toast.success(`Booking request submitted: ${data.booking.bookingCode}`);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmation) {
    return <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5" role="status">
      <CheckCircle2 className="mb-2 text-emerald-700" size={25} />
      <h3 className="font-bold text-emerald-900">Booking request sent</h3>
      <p className="mt-1 text-sm text-emerald-800">Your request ID is <strong>{confirmation.bookingCode}</strong>. The professional will review it and you’ll receive an in-app update.</p>
      <Link className="mt-4 inline-flex rounded-xl bg-emerald-800 px-4 py-2 text-sm font-bold text-white" to="/customer/bookings">View my bookings</Link>
    </div>;
  }

  return <form className="space-y-4" onSubmit={submit}>
    {error && <p className="rounded-xl bg-rose-50 p-3 text-sm text-rose-700" role="alert">{error}</p>}
    {loadingServices ? <p className="flex items-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={16} />Loading available services…</p> : services.length ? <>
      <label className="form-label">Service
        <select className="form-input" required value={serviceId} onChange={(event) => setServiceId(event.target.value)}>
          {services.map((service) => <option key={service.id} value={service.id}>{service.title} · {service.bookingDurationMinutes} min</option>)}
        </select>
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="form-label">Preferred date
          <input className="form-input" type="date" min={minimumDate} max={maximumDate} value={date} onChange={(event) => setDate(event.target.value)} required />
        </label>
        <label className="form-label">Available time
          <select className="form-input" required value={startsAt} onChange={(event) => setStartsAt(event.target.value)} disabled={loadingSlots || !slots.length}>
            <option value="">{loadingSlots ? "Checking slots…" : slots.length ? "Choose a time" : "No available slots"}</option>
            {slots.map((slot) => <option key={slot.startsAt} value={slot.startsAt}>{formatSlot(slot.startsAt, timeZone)}</option>)}
          </select>
        </label>
      </div>
      <label className="form-label">Service location
        <textarea className="form-input resize-y" rows="2" minLength="5" maxLength="500" required value={serviceAddress} onChange={(event) => setServiceAddress(event.target.value)} placeholder="Enter the address where the service is needed" />
      </label>
      <label className="form-label">Additional instructions <span className="font-normal text-slate-400">(optional)</span>
        <textarea className="form-input resize-y" rows="3" maxLength="2000" value={instructions} onChange={(event) => setInstructions(event.target.value)} placeholder="Anything the professional should know before accepting?" />
      </label>
      <p className="text-xs text-slate-500">Times are shown in the professional’s time zone ({timeZone}). Your location and instructions are shared only with booking participants.</p>
      <button className="sh-public-button" type="submit" disabled={submitting || loadingSlots || !startsAt}>
        {submitting ? <><LoaderCircle className="animate-spin" size={16} />Sending request…</> : "Send booking request"}
      </button>
    </> : <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">This professional has no bookable services configured yet. Please check back later.</p>}
  </form>;
}
