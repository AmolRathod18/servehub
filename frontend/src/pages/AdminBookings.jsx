import AdminPageHeader from "../components/AdminPageHeader.jsx";
import { useEffect, useState } from "react";
import { CalendarDays, LoaderCircle, Search } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";

const statuses = [
  "All",
  "Pending",
  "Accepted",
  "Awaiting Customer Confirmation",
  "Completed",
  "Auto Confirmed",
  "Disputed",
  "Rejected",
  "Cancelled"
];

function formatBookingDate(booking) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: booking.timeZone
  }).format(new Date(booking.startsAt));
}

export default function AdminBookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [params, setParams] = useSearchParams();
  const initialStatus = params.get("status");
  const [status, setStatus] = useState(statuses.includes(initialStatus) ? initialStatus : "All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 0, total: 0 });
  const [filters, setFilters] = useState({ search: "", status, from: "", to: "" });

  async function loadBookings(requestedPage = page, activeFilters = filters, signal) {
    setLoading(true);
    setLoadError("");
    try {
      const params = { page: requestedPage, limit: 12 };
      if (activeFilters.search) params.search = activeFilters.search;
      if (activeFilters.status !== "All") params.status = activeFilters.status;
      if (activeFilters.from) params.from = activeFilters.from;
      if (activeFilters.to) params.to = activeFilters.to;
      const { data } = await api.get("/admin/bookings", { params, signal });
      if (signal?.aborted) return;
      setBookings(data.bookings);
      setPagination(data.pagination);
    } catch (error) {
      if (!signal?.aborted) setLoadError(getErrorMessage(error));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadBookings(page, filters, controller.signal);
    return () => controller.abort();
  }, [page, filters]);

  function applyFilters(event) {
    event.preventDefault();
    if (from && to && from > to) {
      toast.error("The end date must be on or after the start date.");
      return;
    }
    setPage(1);
    setFilters({ search: search.trim(), status, from, to });
    setParams(status === "All" ? {} : { status }, { replace: true });
  }

  async function cancel(booking) {
    const reason = window.prompt(`Why are you cancelling ${booking.bookingCode}?`);
    if (!reason?.trim()) return;
    try {
      await api.patch(`/admin/bookings/${booking.id}/cancel`, { reason: reason.trim() });
      toast.success("Booking cancelled and participants notified");
      await loadBookings();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  }

  return <section>
    <AdminPageHeader section="Operations" title="Booking management" description="Find bookings, review participant details, and track what needs attention." />
    <form className="card mt-6 grid gap-3 sm:grid-cols-2 2xl:grid-cols-5" onSubmit={applyFilters}>
      <label className="form-label sm:col-span-2">Search by booking ID, customer, or provider
        <span className="relative mt-1.5 block"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input className="form-input form-input--with-leading-icon" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} placeholder="Search bookings" /></span>
      </label>
      <label className="form-label">Status<select className="form-input" value={status} onChange={(event) => setStatus(event.target.value)}>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="form-label">From date<input className="form-input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label className="form-label">To date<input className="form-input" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      <button className="btn-primary sm:col-span-2 sm:justify-self-start 2xl:col-span-5" type="submit"><Search size={16} />Apply filters</button>
    </form>
    <div className="mt-5 flex items-center justify-between"><h2 className="font-bold text-ink">{loading ? "Bookings" : loadError ? "Results unavailable" : `${pagination.total} bookings`}</h2>{!loadError && <span className="text-xs text-slate-500">Page {page} of {Math.max(pagination.pages, 1)}</span>}</div>
    {loading ? <div className="grid min-h-48 place-items-center text-slate-500"><LoaderCircle className="animate-spin" />Loading bookings…</div> : loadError ? <div className="admin-load-error mt-4" role="alert"><strong>Couldn’t load bookings</strong><p>{loadError}</p><button className="btn-secondary" onClick={() => loadBookings()}>Try again</button></div> : bookings.length ? <div className="mt-4 grid gap-4">
      {bookings.map((booking) => <article key={booking.id} className="card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">{booking.bookingCode}</p><h3 className="mt-1 text-lg font-bold text-ink">{booking.serviceName}</h3><p className="text-sm text-slate-500">{booking.categoryName}</p></div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-bold text-slate-700">{booking.status}</span>
        </div>
        <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <p className="flex items-start gap-2 text-slate-600"><CalendarDays className="mt-0.5 shrink-0 text-brand" size={16} />{formatBookingDate(booking)} <span className="text-xs text-slate-400">{booking.timeZone}</span></p>
          <p className="text-slate-600"><strong>Customer:</strong> {booking.customer.name}<br /><span className="text-xs">{booking.customer.email} · {booking.customer.phone}</span></p>
          <p className="text-slate-600"><strong>Provider:</strong> {booking.provider.name}<br /><span className="text-xs">{booking.provider.phone}</span></p>
          <p className="text-slate-600 sm:col-span-2"><strong>Service location:</strong> {booking.serviceAddress}</p>
          <p className="text-slate-600"><strong>Instructions:</strong> {booking.instructions || "None"}</p>
        </div>
        {booking.completionRequestedAt && <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">Provider {booking.provider.name} marked the service complete on {new Date(booking.completionRequestedAt).toLocaleString()}. {booking.completionConfirmationDueAt && `Customer response deadline: ${new Date(booking.completionConfirmationDueAt).toLocaleString()}.`}</p>}
        {booking.completionConfirmedAt && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">Customer {booking.customer.name} confirmed completion on {new Date(booking.completionConfirmedAt).toLocaleString()}.</p>}
        {booking.autoConfirmedAt && <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-xs text-emerald-800">Automatically confirmed by the system on {new Date(booking.autoConfirmedAt).toLocaleString()}.</p>}
        {booking.status === "Disputed" && <div className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><strong>Issue reported by {booking.customer.name}</strong>{booking.issueReportedAt && <span className="ml-1 text-xs">· {new Date(booking.issueReportedAt).toLocaleString()}</span>}<p className="mt-1">{booking.issueRemarks}</p></div>}
        {booking.statusHistory?.length > 1 && <details className="mt-4 rounded-xl bg-slate-50 p-3">
          <summary className="cursor-pointer text-xs font-bold text-slate-700">Status history ({booking.statusHistory.length})</summary>
          <ol className="mt-3 space-y-2">{booking.statusHistory.map((event, index) => <li key={`${event.status}-${index}`} className="text-xs text-slate-600"><strong>{event.status}</strong> · {event.actor || "Account user"} · {new Date(event.at).toLocaleString()}{event.note && ` · ${event.note}`}</li>)}</ol>
        </details>}
        {["Pending", "Accepted"].includes(booking.status) && <button type="button" className="btn-secondary mt-4 text-rose-700" onClick={() => cancel(booking)}>Cancel booking</button>}
      </article>)}
      <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><button type="button" className="btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>
    </div> : <div className="card mt-4 text-sm text-slate-500">No bookings match these filters.</div>}
  </section>;
}
