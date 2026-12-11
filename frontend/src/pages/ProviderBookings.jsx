import { useEffect, useState } from "react";
import { ArrowLeft, CalendarDays, Check, ChevronDown, Clock3, LoaderCircle, Plus, RefreshCw, Save, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import "./ProviderBookings.css";

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const weekOrder = [1, 2, 3, 4, 5, 6, 0];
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
  const navigate = useNavigate();
  const params = new URLSearchParams(location.search);
  const requestedStatus = params.get("status");
  const status = statuses.find(({ value }) => value === requestedStatus)?.value || "All";
  const requestedPage = params.get("page");
  const page = /^[1-9]\d*$/.test(requestedPage ?? "") && Number.isSafeInteger(Number(requestedPage))
    ? Number(requestedPage) : 1;
  const showAvailability = location.hash === "#availability";

  function navigateBookings(nextStatus, nextPage, replace = false) {
    const nextParams = new URLSearchParams(location.search);
    if (nextStatus === "All") nextParams.delete("status");
    else nextParams.set("status", nextStatus);
    if (nextPage === 1) nextParams.delete("page");
    else nextParams.set("page", String(nextPage));
    const search = nextParams.toString();
    setExpandedBooking(null);
    navigate({ pathname: location.pathname, search: search ? `?${search}` : "", hash: location.hash }, { replace });
  }

  function setStatus(value) {
    navigateBookings(value, 1);
  }

  function setPage(value, replace = false) {
    navigateBookings(status, value, replace);
  }
  const [loading, setLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState("");
  const [pagination, setPagination] = useState({ pages: 0, total: 0 });
  const [availability, setAvailability] = useState({ timeZone: "UTC", weeklyAvailability: [] });
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  const [availabilityError, setAvailabilityError] = useState("");
  const [savingAvailability, setSavingAvailability] = useState(false);
  const [savedAvailability, setSavedAvailability] = useState(null);
  const [saveError, setSaveError] = useState("");
  const [editingDay, setEditingDay] = useState(null);
  const [expandedBooking, setExpandedBooking] = useState(null);
  const hasChanges = savedAvailability !== null && JSON.stringify(availability) !== JSON.stringify(savedAvailability);
  const openDayCount = availability.weeklyAvailability.filter(({ intervals }) => intervals.length).length;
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
      setSavedAvailability(data);
    } catch (error) {
      if (signal?.aborted) return;
      const message = getErrorMessage(error);
      setAvailabilityError(message);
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
    if (!hasChanges || savingAvailability || availabilityLoading || availabilityError) return;
    setSaveError("");
    for (const day of availability.weeklyAvailability) {
      const ordered = [...day.intervals].sort((a, b) => a.startTime.localeCompare(b.startTime));
      const invalid = ordered.some((range) => range.endTime <= range.startTime);
      const overlaps = ordered.some((range, index) => index > 0 && range.startTime < ordered[index - 1].endTime);
      if (invalid || overlaps) {
        setEditingDay(day.dayOfWeek);
        setSaveError(invalid ? `${weekdays[day.dayOfWeek]}: each end time must be after its start time.` : `${weekdays[day.dayOfWeek]}: time ranges cannot overlap.`);
        return;
      }
    }
    setSavingAvailability(true);
    try {
      const { data } = await api.put("/providers/me/availability", availability);
      setAvailability(data);
      setSavedAvailability(data);
      toast.success("Weekly availability saved");
    } catch (error) {
      setSaveError(getErrorMessage(error));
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
      if (page > 1 && bookings.length === 1 && status !== "All") setPage(page - 1, true);
      else await loadBookings();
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

  const statusLabel = statuses.find(({ value }) => value === status)?.label || "All bookings";
  return <main className="provider-bookings">
    <header className="provider-bookings__heading">
      <Link to="/provider" className="provider-bookings__back"><ArrowLeft size={16} aria-hidden="true" />Provider dashboard</Link>
      <h1>{showAvailability ? "Weekly availability" : "My bookings"}</h1>
      <p>{showAvailability ? "Choose when customers can book your services." : "Review requests and keep track of your appointments."}</p>
    </header>

    <nav className="provider-bookings__views" aria-label="Provider booking views">
      <Link to={`/provider/bookings${location.search}`} aria-current={!showAvailability ? "page" : undefined}><CalendarDays size={17} aria-hidden="true" />Booking requests</Link>
      <Link to={`/provider/bookings${location.search}#availability`} aria-current={showAvailability ? "page" : undefined}><Clock3 size={17} aria-hidden="true" />Weekly availability</Link>
    </nav>

    {showAvailability ? <form className="provider-bookings__sheet" aria-label="Weekly availability" onSubmit={saveAvailability}>
      <div className="provider-bookings__toolbar">
        <div><h2>Working hours</h2><p>{availabilityLoading || availabilityError ? "Your weekly schedule" : `${openDayCount} of 7 days open for bookings`}</p></div>
        <label className="provider-bookings__field">Time zone
          <input className="form-input" required maxLength={100} value={availability.timeZone} disabled={availabilityLoading || Boolean(availabilityError) || savingAvailability}
            onChange={(event) => setAvailability((current) => ({ ...current, timeZone: event.target.value }))} placeholder="Asia/Kolkata" />
        </label>
      </div>

      {availabilityError ? <div className="provider-bookings__message" role="alert"><p>{availabilityError}</p><button type="button" className="btn-secondary" onClick={() => loadAvailability()}><RefreshCw size={15} />Retry</button></div>
        : availabilityLoading ? <p className="provider-bookings__message"><LoaderCircle className="animate-spin" size={16} aria-hidden="true" />Loading availability…</p>
          : <div className="provider-bookings__week">
            {weekOrder.map((dayOfWeek) => {
              const weekday = weekdays[dayOfWeek];
              const intervals = availability.weeklyAvailability.find((entry) => entry.dayOfWeek === dayOfWeek)?.intervals || [];
              const expanded = editingDay === dayOfWeek;
              return <div key={weekday} className="provider-bookings__day">
                <button type="button" className="provider-bookings__day-summary" aria-expanded={expanded} aria-controls={expanded ? `hours-${dayOfWeek}` : undefined}
                  onClick={() => setEditingDay(expanded ? null : dayOfWeek)}>
                  <strong>{weekday}</strong>
                  <span className="provider-bookings__day-hours">
                    {intervals.length ? intervals.map(({ startTime, endTime }, index) => <span key={index}>{startTime}–{endTime}</span>) : <span>Closed</span>}
                  </span>
                  <ChevronDown size={17} aria-hidden="true" />
                </button>
                {expanded && <fieldset className="provider-bookings__day-editor" id={`hours-${dayOfWeek}`} disabled={savingAvailability}>
                  <legend className="sr-only">{weekday} working hours</legend>
                  <label className="provider-bookings__toggle">
                    <input type="checkbox" checked={intervals.length > 0} onChange={(event) => updateDay(dayOfWeek, (current) => ({ ...current, intervals: event.target.checked ? [{ startTime: "09:00", endTime: "17:00" }] : [] }))} />
                    Open for bookings
                  </label>
                  {intervals.map((interval, index) => <div className="provider-bookings__interval" key={index}>
                    <label className="provider-bookings__field">Start<select className="form-input" aria-label={`${weekday} start time, range ${index + 1}`} value={interval.startTime} onChange={(event) => updateInterval(dayOfWeek, index, "startTime", event.target.value)}>{timeOptions.map((time) => <option key={time}>{time}</option>)}</select></label>
                    <label className="provider-bookings__field">End<select className="form-input" aria-label={`${weekday} end time, range ${index + 1}`} value={interval.endTime} onChange={(event) => updateInterval(dayOfWeek, index, "endTime", event.target.value)}>{timeOptions.map((time) => <option key={time}>{time}</option>)}</select></label>
                    <button type="button" className="provider-bookings__icon-button" aria-label={`Remove ${weekday} time range ${index + 1}`} onClick={() => updateDay(dayOfWeek, (current) => ({ ...current, intervals: current.intervals.filter((_, item) => item !== index) }))}><X size={17} aria-hidden="true" /></button>
                  </div>)}
                  {intervals.length > 0 && intervals.length < 8 && <button type="button" className="btn-secondary" onClick={() => updateDay(dayOfWeek, (current) => ({ ...current, intervals: [...current.intervals, { startTime: "18:00", endTime: "20:00" }] }))}><Plus size={15} aria-hidden="true" />Add time range</button>}
                </fieldset>}
              </div>;
            })}
          </div>}
      {saveError && <p className="provider-bookings__message provider-bookings__message--error" role="alert">{saveError}</p>}
      <footer className="provider-bookings__save">
        <div><strong>{hasChanges ? "Unsaved changes" : "Weekly schedule"}</strong><p>Changes apply to new requests only.</p></div>
        <button type="submit" className="btn-primary" disabled={!hasChanges || savingAvailability || availabilityLoading || Boolean(availabilityError)}>{savingAvailability ? <LoaderCircle className="animate-spin" size={16} aria-hidden="true" /> : <Save size={16} aria-hidden="true" />}{savingAvailability ? "Saving…" : "Save hours"}</button>
      </footer>
    </form> : <section className="provider-bookings__sheet" aria-labelledby="booking-requests">
      <div className="provider-bookings__toolbar">
        <div><h2 id="booking-requests">Booking requests</h2><p>{loading || bookingsError ? "Manage appointments" : `${pagination.total.toLocaleString()} ${pagination.total === 1 ? "booking" : "bookings"}`}</p></div>
        <label className="provider-bookings__field">Filter by status
          <select className="form-input" value={status} onChange={(event) => setStatus(event.target.value)} disabled={Boolean(busyBookingId)}>
            {statuses.map(({ value, label }) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      {loading ? <p className="provider-bookings__message"><LoaderCircle className="animate-spin" size={16} aria-hidden="true" />Loading bookings…</p>
        : bookingsError ? <div className="provider-bookings__message provider-bookings__message--error" role="alert"><strong>Unable to load bookings</strong><p>{bookingsError}</p><button type="button" className="btn-secondary" onClick={() => loadBookings()}><RefreshCw size={15} />Try again</button></div>
        : bookings.length ? <div className="provider-bookings__list">
          {bookings.map((booking) => {
            const displayStatus = getDisplayStatus(booking, new Date());
            const expanded = expandedBooking === booking.id;
            const isBusy = Boolean(busyBookingId);
            const canComplete = booking.status === "Accepted" && new Date(booking.endsAt) <= new Date();
            return <article key={booking.id} className="provider-bookings__row">
              <div className="provider-bookings__row-main">
                <div className="provider-bookings__service">
                  <h3>{booking.serviceName}</h3>
                  <p>{formatBookingDate(booking)} – {formatBookingEnd(booking)}</p>
                  <p>{booking.customer.name}</p>
                </div>
                <span className={`provider-bookings__status provider-bookings__status--${statusClassNames[displayStatus] || "closed"}`}>{displayStatus === "Awaiting Customer Confirmation" ? "Awaiting confirmation" : displayStatus}</span>
                <div className="provider-bookings__actions">
                  {booking.status === "Pending" && <button type="button" className="btn-primary" disabled={isBusy} onClick={() => changeStatus(booking, "accept")}><Check size={16} aria-hidden="true" />Accept request</button>}
                  {canComplete && <button type="button" className="btn-primary" disabled={isBusy} onClick={() => changeStatus(booking, "complete")}><Check size={16} aria-hidden="true" />Mark complete</button>}
                  <button type="button" className="btn-secondary" aria-expanded={expanded} aria-controls={expanded ? `booking-${booking.id}` : undefined}
                    onClick={() => setExpandedBooking(expanded ? null : booking.id)}>{expanded ? "Hide details" : "Details"}<ChevronDown size={15} aria-hidden="true" /></button>
                </div>
              </div>
              {expanded && <div id={`booking-${booking.id}`} className="provider-bookings__row-details">
                <dl>
                  <div><dt>Booking reference</dt><dd>{booking.bookingCode} · {booking.categoryName}</dd></div>
                  <div><dt>Customer contact</dt><dd>{booking.customer.phone} · {booking.customer.email}</dd></div>
                  <div><dt>Service address</dt><dd>{booking.serviceAddress}</dd></div>
                  <div><dt>Instructions</dt><dd>{booking.instructions || "None provided"}</dd></div>
                </dl>
                {booking.cancellationReason && <p><strong>Cancellation note:</strong> {booking.cancellationReason}</p>}
                {booking.status === "Awaiting Customer Confirmation" && booking.completionConfirmationDueAt && <p>Waiting for the customer to respond by {new Date(booking.completionConfirmationDueAt).toLocaleString()}.</p>}
                {booking.status === "Disputed" && <p><strong>Customer reported an issue:</strong> {booking.issueRemarks}</p>}
                {booking.completionConfirmedAt && <p>Confirmed by the customer on {new Date(booking.completionConfirmedAt).toLocaleString()}.</p>}
                {booking.autoConfirmedAt && <p>Automatically confirmed on {new Date(booking.autoConfirmedAt).toLocaleString()}.</p>}
                <div className="provider-bookings__actions">
                  {booking.status === "Pending" && <button type="button" className="btn-secondary provider-bookings__negative" disabled={isBusy} onClick={() => decline(booking)}>Decline request</button>}
                  {["Pending", "Accepted"].includes(booking.status) && <button type="button" className="btn-secondary provider-bookings__negative" disabled={isBusy} onClick={() => cancel(booking)}>Cancel booking</button>}
                </div>
              </div>}
            </article>;
          })}
          {(page > 1 || pagination.pages > 1) && <div className="provider-bookings__pagination"><p>Page {page} of {Math.max(pagination.pages, 1)}</p><button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button><button type="button" className="btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage(page + 1)}>Next</button></div>}
        </div> : <div className="provider-bookings__message">
          <CalendarDays size={22} aria-hidden="true" /><strong>{page > 1 ? "No bookings on this page" : status === "All" ? "No bookings yet" : status === "Pending" ? "No pending bookings" : "No matching bookings"}</strong>
          <p>{page > 1 ? "Return to the first page to see current results." : status === "All" ? "Customer requests will appear here." : `No results for “${statusLabel}”.`}</p>
          {page > 1 && <button type="button" className="btn-secondary" onClick={() => setPage(1, true)}>Back to first page</button>}
          {status !== "All" && <button type="button" className="btn-secondary" onClick={() => setStatus("All")}>Show all bookings</button>}
        </div>}
    </section>}
  </main>;
}
