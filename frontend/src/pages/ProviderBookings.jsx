import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, Check, Clock3, LoaderCircle, MapPin, Plus, RefreshCw, Save, UserRound, X } from "lucide-react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import "./ProviderBookings.css";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const statuses = [
  { value: "All", label: "All bookings" },
  { value: "Pending", label: "Pending" },
  { value: "Accepted", label: "Accepted" },
  { value: "Awaiting Customer Confirmation", label: "Awaiting confirmation" },
  { value: "Completed", label: "Completed" },
  { value: "Auto Confirmed", label: "Auto confirmed" },
  { value: "Disputed", label: "Disputed" },
  { value: "Rejected", label: "Rejected" },
  { value: "Cancelled", label: "Cancelled" }
];
const statusClassNames = {
  Pending: "pending",
  Accepted: "accepted",
  "In Progress": "in-progress",
  "Awaiting Customer Confirmation": "awaiting",
  Completed: "completed",
  "Auto Confirmed": "completed",
  Disputed: "disputed",
  Rejected: "closed",
  Cancelled: "closed"
};
const timeOptions = Array.from({ length: 48 }, (_, index) => {
  const hour = String(Math.floor(index / 2)).padStart(2, "0");
  return `${hour}:${index % 2 ? "30" : "00"}`;
});

function formatBookingDate(booking) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: booking.timeZone
  }).format(new Date(booking.startsAt));
}

function formatBookingEnd(booking) {
  return new Intl.DateTimeFormat(undefined, {
    timeStyle: "short",
    timeZone: booking.timeZone
  }).format(new Date(booking.endsAt));
}

function getDisplayStatus(booking, now) {
  if (booking.status === "Accepted" && new Date(booking.startsAt) <= now && new Date(booking.endsAt) > now) {
    return "In Progress";
  }
  return booking.status;
}

export default function ProviderBookings() {
  const [bookings, setBookings] = useState([]);
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const requestedStatus = params.get("status");
  const status = statuses.find(({ value }) => value === requestedStatus)?.value || "All";
  const showAvailability = location.hash === "#availability";
  function setStatus(value) {
    setPage(1);
    setParams(value === "All" ? {} : { status: value });
  }
  const [loading, setLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 0, total: 0 });
  const [availability, setAvailability] = useState({ timeZone: "UTC", weeklyAvailability: [] });
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState("");

  async function loadBookings(signal) {
    setLoading(true);
    setBookingsError("");
    try {
      const { data } = await api.get("/providers/me/bookings", { params: { page, limit: 12, ...(status === "All" ? {} : { status }) }, signal });
      setBookings(data.bookings);
      setPagination(data.pagination);
    } catch (error) {
      if (signal?.aborted) return;
      const message = getErrorMessage(error);
      setBookingsError(message);
      toast.error(message);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadBookings(controller.signal);
    return () => controller.abort();
  }, [status, page]);

  async function loadAvailability(signal) {
    setAvailabilityLoading(true);
    setAvailabilityError("");
    try {
      const { data } = await api.get("/providers/me/availability", { signal });
      setAvailability(data);
    } catch (error) {
      if (signal?.aborted) return;
      const message = getErrorMessage(error);
      setAvailabilityError(message);
      toast.error(message);
    } finally {
      if (!signal?.aborted) setAvailabilityLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    loadAvailability(controller.signal);
    return () => controller.abort();
  }, []);

  function updateDay(dayOfWeek, updater) {
    setAvailability((current) => {
      const entries = current.weeklyAvailability.filter((day) => day.dayOfWeek !== dayOfWeek);
      const previous = current.weeklyAvailability.find((day) => day.dayOfWeek === dayOfWeek) || { dayOfWeek, intervals: [] };
      const updated = updater(previous);
      if (updated.intervals.length) entries.push(updated);
      return { ...current, weeklyAvailability: entries.sort((a, b) => a.dayOfWeek - b.dayOfWeek) };
    });
  }

  function updateInterval(dayOfWeek, index, field, value) {
    updateDay(dayOfWeek, (day) => ({
      ...day,
      intervals: day.intervals.map((interval, intervalIndex) => intervalIndex === index ? { ...interval, [field]: value } : interval)
    }));
  }

  async function saveAvailability(event) {
    event.preventDefault();
    setSavingAvailability(true);
    try {
      const { data } = await api.put("/providers/me/availability", availability);
      setAvailability(data);
      toast.success("Weekly availability saved");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSavingAvailability(false);
    }
  }

  async function changeStatus(booking, action, reason) {
    setBusyBookingId(booking.id);
    try {
      await api.patch(`/providers/me/bookings/${booking.id}/${action}`, reason ? { reason } : {});
      toast.success(action === "accept"
        ? "Booking accepted"
        : action === "reject"
          ? "Booking request declined"
          : action === "complete"
            ? "Completion request sent to the customer"
            : "Booking cancelled");
      await loadBookings();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setBusyBookingId("");
    }
  }

  function decline(booking) {
    const reason = window.prompt("Optional note for the customer:");
    if (reason === null) return;
    changeStatus(booking, "reject", reason.trim() || "Unable to accept this request");
  }

  function cancel(booking) {
    const reason = window.prompt("Why are you cancelling this booking?");
    if (!reason?.trim()) return;
    changeStatus(booking, "cancel", reason.trim());
  }

  return <main className="provider-bookings">
    <header className="provider-bookings__heading">
      <div><p>Provider workspace</p><h1>Bookings &amp; availability</h1><span>Manage incoming requests and the hours customers can book.</span></div>
      <Link to="/provider" className="provider-bookings__overview-link">Dashboard overview <ArrowRight size={16} /></Link>
    </header>

    <nav className="provider-bookings__views" aria-label="Provider booking views">
      <Link to={`/provider/bookings${location.search}`} aria-current={!showAvailability ? "page" : undefined}><CalendarDays size={16} aria-hidden="true" />Booking requests</Link>
      <Link to={`/provider/bookings${location.search}#availability`} aria-current={showAvailability ? "page" : undefined}><Clock3 size={16} aria-hidden="true" />Weekly availability</Link>
    </nav>

    {showAvailability && <form id="availability" className="provider-bookings__availability" onSubmit={saveAvailability}>
      <div className="provider-bookings__section-heading">
        <div className="provider-bookings__section-icon"><CalendarDays size={18} /></div>
        <div><h2>Weekly availability</h2><p>Set the hours customers can request. Available starts follow a 30-minute grid.</p></div>
      </div>
      <label className="provider-bookings__timezone">Time zone
        <input className="form-input" required maxLength={100} value={availability.timeZone} onChange={(event) => setAvailability((current) => ({ ...current, timeZone: event.target.value }))} placeholder="Asia/Kolkata" />
      </label>

      {availabilityError && <div className="provider-bookings__inline-error" role="alert"><span>{availabilityError}</span><button type="button" onClick={loadAvailability}><RefreshCw size={14} />Retry</button></div>}
      {availabilityLoading ? <p className="provider-bookings__loading"><LoaderCircle className="animate-spin" size={16} />Loading availability…</p> : !availabilityError && <div className="provider-bookings__week">
        {weekdays.map((weekday, dayOfWeek) => {
          const day = availability.weeklyAvailability.find((entry) => entry.dayOfWeek === dayOfWeek);
          const intervals = day?.intervals || [];
          return <div key={weekday} className={`provider-bookings__day ${intervals.length ? "provider-bookings__day--active" : ""}`}>
            <label className="provider-bookings__day-toggle">
              <input type="checkbox" className="h-4 w-4 accent-brand" checked={intervals.length > 0} onChange={(event) => updateDay(dayOfWeek, (current) => ({ ...current, intervals: event.target.checked ? [{ startTime: "09:00", endTime: "17:00" }] : [] }))} />
              <span>{weekday}</span>
              <small>{intervals.length ? `${intervals.length} time range${intervals.length === 1 ? "" : "s"}` : "Unavailable"}</small>
            </label>
            {intervals.map((interval, index) => <div className="provider-bookings__interval" key={`${weekday}-${index}`}>
              <label>From<select className="form-input" value={interval.startTime} onChange={(event) => updateInterval(dayOfWeek, index, "startTime", event.target.value)}>{timeOptions.map((time) => <option key={time}>{time}</option>)}</select></label>
              <span aria-hidden="true">to</span>
              <label>Until<select className="form-input" value={interval.endTime} onChange={(event) => updateInterval(dayOfWeek, index, "endTime", event.target.value)}>{timeOptions.map((time) => <option key={time}>{time}</option>)}</select></label>
              <button type="button" aria-label={`Remove ${weekday} time range`} onClick={() => updateDay(dayOfWeek, (current) => ({ ...current, intervals: current.intervals.filter((_, intervalIndex) => intervalIndex !== index) }))}><X size={15} /></button>
            </div>)}
            {intervals.length > 0 && intervals.length < 8 && <button type="button" className="provider-bookings__add-range" onClick={() => updateDay(dayOfWeek, (current) => ({ ...current, intervals: [...current.intervals, { startTime: "18:00", endTime: "20:00" }] }))}><Plus size={14} />Add time range</button>}
          </div>;
        })}
      </div>}
      <div className="provider-bookings__availability-footer">
        <p>Changes apply to new booking requests. Existing appointments stay unchanged.</p>
        <button type="submit" className="btn-primary" disabled={savingAvailability || availabilityLoading || Boolean(availabilityError)}>{savingAvailability ? <LoaderCircle className="animate-spin" size={16} /> : <Save size={16} />}{savingAvailability ? "Saving…" : "Save availability"}</button>
      </div>
    </form>}

    {!showAvailability && <section className="provider-bookings__management">
      <header className="provider-bookings__management-heading">
        <div><p>Service management</p><h2>Booking requests</h2><span>Review customer details and take action on each request.</span></div>
        <strong>{pagination.total.toLocaleString()} <span>{pagination.total === 1 ? "booking" : "bookings"}</span></strong>
      </header>
      <nav className="provider-bookings__filters" aria-label="Filter bookings by status">
        {statuses.map((item) => <button key={item.value} type="button" aria-pressed={status === item.value} onClick={() => setStatus(item.value)}>{item.label}</button>)}
      </nav>

      {loading ? <div className="provider-bookings__loading"><LoaderCircle className="animate-spin" size={18} />Loading bookings…</div>
        : bookingsError ? <div className="provider-bookings__empty provider-bookings__empty--error" role="alert"><p>Unable to load bookings</p><span>{bookingsError}</span><button type="button" className="btn-secondary" onClick={loadBookings}><RefreshCw size={15} />Try again</button></div>
          : bookings.length ? <div className="provider-bookings__list">
            {bookings.map((booking) => {
              const displayStatus = getDisplayStatus(booking, new Date());
              const busy = busyBookingId === booking.id;
              return <article key={booking.id} className="provider-bookings__booking">
                <header className="provider-bookings__booking-heading">
                  <div><p>{booking.bookingCode} <span>·</span> {booking.categoryName}</p><h3>{booking.serviceName}</h3></div>
                  <span className={`provider-bookings__status provider-bookings__status--${statusClassNames[displayStatus] || "closed"}`}>{displayStatus}</span>
                </header>
                <div className="provider-bookings__details">
                  <div className="provider-bookings__detail"><span><Clock3 size={15} />Scheduled service</span><strong>{formatBookingDate(booking)} – {formatBookingEnd(booking)}</strong></div>
                  <div className="provider-bookings__detail"><span><UserRound size={15} />Customer</span><strong>{booking.customer.name}</strong><small>{booking.customer.phone} · {booking.customer.email}</small></div>
                  <div className="provider-bookings__detail"><span><MapPin size={15} />Service location</span><strong>{booking.serviceAddress}</strong></div>
                  <div className="provider-bookings__detail"><span>Instructions</span><strong>{booking.instructions || "No instructions provided"}</strong></div>
                </div>
                {booking.cancellationReason && <p className="provider-bookings__notice provider-bookings__notice--rose">Cancellation note: {booking.cancellationReason}</p>}
                {booking.status === "Awaiting Customer Confirmation" && <p className="provider-bookings__notice provider-bookings__notice--amber">Waiting for the customer to confirm or report an issue by {new Date(booking.completionConfirmationDueAt).toLocaleString()}.</p>}
                {booking.status === "Disputed" && <p className="provider-bookings__notice provider-bookings__notice--rose"><strong>Customer reported an issue:</strong> {booking.issueRemarks}</p>}
                {booking.completionConfirmedAt && <p className="provider-bookings__notice provider-bookings__notice--green">Completion confirmed by the customer on {new Date(booking.completionConfirmedAt).toLocaleString()}.</p>}
                {booking.autoConfirmedAt && <p className="provider-bookings__notice provider-bookings__notice--green">Automatically confirmed on {new Date(booking.autoConfirmedAt).toLocaleString()}.</p>}
                <footer className="provider-bookings__booking-footer">
                  <p>Created {new Date(booking.createdAt).toLocaleDateString()}</p>
                  <div className="provider-bookings__actions">
                    {booking.status === "Pending" && <>
                      <button type="button" className="btn-primary" disabled={busy} onClick={() => changeStatus(booking, "accept")}>{busy ? <LoaderCircle className="animate-spin" size={15} /> : <Check size={15} />}Accept request</button>
                      <button type="button" className="btn-secondary provider-bookings__reject" disabled={busy} onClick={() => decline(booking)}>Reject</button>
                    </>}
                    {booking.status === "Accepted" && new Date(booking.endsAt) <= new Date() && <button type="button" className="btn-primary" disabled={busy} onClick={() => changeStatus(booking, "complete")}>{busy ? <LoaderCircle className="animate-spin" size={15} /> : <Check size={15} />}Mark as completed</button>}
                    {["Pending", "Accepted"].includes(booking.status) && <button type="button" className="btn-secondary provider-bookings__reject" disabled={busy} onClick={() => cancel(booking)}>Cancel booking</button>}
                  </div>
                </footer>
              </article>;
            })}
            <div className="provider-bookings__pagination"><span>Page {page} of {Math.max(pagination.pages, 1)}</span><div><button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button><button type="button" className="btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button></div></div>
          </div>
          : <div className="provider-bookings__empty"><CalendarDays size={22} /><p>{status === "All" ? "No bookings yet" : `No ${status.toLowerCase()} bookings`}</p><span>New booking activity will appear here.</span>{status !== "All" && <button type="button" className="btn-secondary" onClick={() => setStatus("All")}>Show all bookings</button>}</div>}
    </section>}
  </main>;
}
