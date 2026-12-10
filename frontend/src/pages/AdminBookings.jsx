import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { getFocusedBookingId } from "../services/bookingLinks.js";
import { CalendarDays, LoaderCircle, Search } from "lucide-react";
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
  "Resolved",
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
  const [searchParams] = useSearchParams();
  const bookingId = getFocusedBookingId(searchParams);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("All");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [resolvingId, setResolvingId] = useState("");
  const [pagination, setPagination] = useState({ pages: 0, total: 0 });

  async function loadBookings(requestedPage = page, signal) {
    setLoading(true);
    try {
      const params = { page: requestedPage, limit: 12 };
      if (search.trim()) params.search = search.trim();
      if (status !== "All") params.status = status;
      if (from) params.from = from;
      if (to) params.to = to;
      const { data } = await api.get("/admin/bookings", { params: bookingId ? { bookingId, page: 1, limit: 1 } : params, signal });
      setBookings(bookingId ? data.bookings.filter((booking) => booking.id === bookingId) : data.bookings);
      setPagination(data.pagination);
    } catch (error) {
      if (!signal?.aborted) toast.error(getErrorMessage(error));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadBookings(page, controller.signal);
    return () => controller.abort();
  }, [page, bookingId]);

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    loadBookings(1);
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

  async function resolveDispute(event, booking) {
    event.preventDefault();
    if (resolvingId) return;
    const note = String(new FormData(event.currentTarget).get("note") || "").trim();
    if (note.length < 3) {
      toast.error("Enter a resolution note of at least 3 characters.");
      return;
    }
    setResolvingId(booking.id);
    try {
      await api.patch(`/admin/bookings/${booking.id}/resolve-dispute`, { note });
      toast.success("Dispute resolved. Customer and provider notified.");
      await loadBookings();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setResolvingId("");
    }
  }

  return <section>
    <p className="text-sm font-semibold text-brand">Administration</p>
    <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Booking management</h1>
    <p className="mt-2 text-sm text-slate-500">Search bookings, review participant and service details, and monitor status changes.</p>
    {bookingId && <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm">
      <span className="font-semibold text-emerald-900">Booking from notification</span>
      <Link className="font-semibold text-brand underline" to="/admin/bookings">Back to all bookings</Link>
    </div>}

    {!bookingId && <form className="card mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5" onSubmit={applyFilters}>
      <label className="form-label sm:col-span-2">Search by booking ID, customer, or provider
        <span className="relative mt-1.5 block"><Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} /><input className="form-input form-input--with-leading-icon" value={search} maxLength={100} onChange={(event) => setSearch(event.target.value)} placeholder="Search bookings" /></span>
      </label>
      <label className="form-label">Status<select className="form-input" value={status} onChange={(event) => setStatus(event.target.value)}>{statuses.map((item) => <option key={item}>{item}</option>)}</select></label>
      <label className="form-label">From date<input className="form-input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
      <label className="form-label">To date<input className="form-input" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
      <button className="btn-primary sm:col-span-full sm:justify-self-start" type="submit"><Search size={16} />Apply filters</button>
    </form>}
    {!bookingId && <div className="mt-5 flex items-center justify-between"><h2 className="font-bold text-ink">{pagination.total} bookings</h2><span className="text-xs text-slate-500">Page {page} of {Math.max(pagination.pages, 1)}</span></div>}
    {loading ? <div className="grid min-h-48 place-items-center text-slate-500"><LoaderCircle className="animate-spin" />Loading bookings…</div> : bookings.length ? <div className="mt-4 grid gap-4">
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
        {(booking.status === "Disputed" || booking.status === "Resolved") && <div className="mt-3 rounded-xl bg-rose-50 p-3 text-sm text-rose-800"><strong>Issue reported by {booking.customer.name}</strong>{booking.issueReportedAt && <span className="ml-1 text-xs">· {new Date(booking.issueReportedAt).toLocaleString()}</span>}<p className="mt-1">{booking.issueRemarks}</p></div>}
        {booking.status === "Disputed" && <details className="mt-3 rounded-xl bg-slate-50 p-3">
          <summary className="cursor-pointer text-sm font-bold text-brand">Resolve dispute</summary>
          <form className="mt-3 space-y-3" onSubmit={(event) => resolveDispute(event, booking)}>
            <label className="form-label">Resolution note (admins only)
              <textarea className="form-input" name="note" rows={3} required minLength={3} maxLength={500} />
            </label>
            <button type="submit" className="btn-primary" disabled={Boolean(resolvingId)}>
              {resolvingId === booking.id ? "Saving…" : "Mark as resolved"}
            </button>
          </form>
        </details>}
        {booking.statusHistory?.length > 1 && <details className="mt-4 rounded-xl bg-slate-50 p-3">
          <summary className="cursor-pointer text-xs font-bold text-slate-700">Status history ({booking.statusHistory.length})</summary>
          <ol className="mt-3 space-y-2">{booking.statusHistory.map((event, index) => <li key={`${event.status}-${index}`} className="text-xs text-slate-600"><strong>{event.status}</strong> · {event.actor || "Account user"} · {new Date(event.at).toLocaleString()}{event.note && ` · ${event.note}`}</li>)}</ol>
        </details>}
        {["Pending", "Accepted"].includes(booking.status) && <button type="button" className="btn-secondary mt-4 text-rose-700" onClick={() => cancel(booking)}>Cancel booking</button>}
      </article>)}
      {!bookingId && <div className="flex justify-end gap-2"><button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><button type="button" className="btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button></div>}
    </div> : <div className="card mt-4 text-sm text-slate-500">{bookingId ? "Booking not available" : "No bookings match these filters."}</div>}
  </section>;
}
