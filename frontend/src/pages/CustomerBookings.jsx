import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  Check,
  Clock3,
  LoaderCircle,
  MapPin,
  Star,
  RefreshCw
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import "./CustomerBookings.css";

const filters = [
  "All",
  "Upcoming",
  "Pending",
  "Accepted",
  "Awaiting Customer Confirmation",
  "Completed",
  "Auto Confirmed",
  "Disputed",
  "Rejected",
  "Cancelled"
];
const cancellationCutoff = 24 * 60 * 60 * 1000;
const completedStatuses = ["Completed", "Auto Confirmed"];
const statusBadgeClasses = {
  Pending: "bg-amber-50 text-amber-800 ring-amber-200",
  Accepted: "bg-sky-50 text-sky-800 ring-sky-200",
  "In Progress": "bg-violet-50 text-violet-800 ring-violet-200",
  "Awaiting Customer Confirmation": "bg-orange-50 text-orange-800 ring-orange-200",
  Completed: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  "Auto Confirmed": "bg-emerald-50 text-emerald-800 ring-emerald-200",
  Disputed: "bg-rose-50 text-rose-800 ring-rose-200",
  Rejected: "bg-slate-50 text-slate-700 ring-slate-200",
  Cancelled: "bg-slate-50 text-slate-700 ring-slate-200"
};
const confirmationStatus = "Awaiting Customer Confirmation";
const quickFilters = [["All", "All bookings"], ["Upcoming", "Upcoming"], [confirmationStatus, "Awaiting confirmation"]];
const statusLabel = (status) => status === confirmationStatus ? "Awaiting confirmation" : status;
const timelineLabels = {
  Pending: "Booking requested",
  Accepted: "Provider accepted",
  Rejected: "Request declined",
  Cancelled: "Booking cancelled",
  "Awaiting Customer Confirmation": "Provider marked service complete",
  Completed: "Completion confirmed",
  "Auto Confirmed": "Automatically confirmed",
  Disputed: "Issue reported"
};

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

function formatCompletion(value, timeZone) {
  return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", timeZone }).format(new Date(value));
}

function getDisplayStatus(booking, now) {
  if (booking.status === "Accepted" &&
      new Date(booking.startsAt) <= now &&
      new Date(booking.endsAt) > now) {
    return "In Progress";
  }
  return booking.status;
}

function getStatusMessage(booking, displayStatus, now) {
  if (displayStatus === "Pending") return "The professional hasn’t responded yet.";
  if (displayStatus === "Accepted") {
    if (new Date(booking.startsAt) > now) return "The professional has accepted your request.";
    return "The scheduled service window has ended. The professional can now report completion.";
  }
  if (displayStatus === "In Progress") return "Your service is in progress during its scheduled time window.";
  if (displayStatus === "Awaiting Customer Confirmation") {
    if (new Date(booking.completionConfirmationDueAt) <= now) return "The response window has ended. Automatic confirmation is being processed.";
    return `The professional marked this service complete. Respond by ${new Date(booking.completionConfirmationDueAt).toLocaleString()}.`;
  }
  if (displayStatus === "Completed") {
    return booking.completionConfirmedAt
      ? `You confirmed completion on ${formatCompletion(booking.completionConfirmedAt, booking.timeZone)}.`
      : `This service was marked complete${booking.completedAt ? ` on ${formatCompletion(booking.completedAt, booking.timeZone)}` : ""}.`;
  }
  if (displayStatus === "Auto Confirmed") {
    return `The booking was automatically confirmed${booking.autoConfirmedAt ? ` on ${formatCompletion(booking.autoConfirmedAt, booking.timeZone)}` : ""}.`;
  }
  if (displayStatus === "Disputed") return "Your issue was shared with the professional and admin and is awaiting review.";
  if (displayStatus === "Rejected") return "The professional declined this booking request.";
  if (displayStatus === "Cancelled") return "This booking has been cancelled.";
  return "Review your booking details and status updates below.";
}

function getNextStepTitle(status, responseWindowOpen) {
  if (status === "Pending") return "Waiting for provider";
  if (status === "Accepted") return "Service scheduled";
  if (status === "In Progress") return "Service in progress";
  if (status === confirmationStatus) return responseWindowOpen ? "Confirm your service" : "Response window closed";
  if (status === "Disputed") return "Issue under review";
  return "Request closed";
}

function getTimelineEvents(booking, displayStatus, now) {
  const events = (booking.statusHistory || []).map((event) => ({
    label: timelineLabels[event.status] || event.status,
    at: event.at,
    actor: event.actor || "ServeHub",
    note: event.note,
    current: event.status === booking.status && displayStatus === booking.status,
    upcoming: false
  }));

  if (!events.length && booking.createdAt) {
    events.push({ label: "Booking requested", at: booking.createdAt, actor: "You", current: false, upcoming: false });
  }

  const cancelledBeforeService = booking.status === "Cancelled" &&
    booking.cancelledAt &&
    new Date(booking.cancelledAt) < new Date(booking.startsAt);
  if (booking.acceptedAt && !cancelledBeforeService) {
    const startsAt = new Date(booking.startsAt);
    let label = "Scheduled service";
    let note = "Appointment time";
    let current = false;
    let at = startsAt;

    if (displayStatus === "In Progress") {
      label = "In Progress";
      note = "Within the scheduled service window";
      current = true;
    } else if (booking.status === "Accepted" && new Date(booking.endsAt) <= now) {
      label = "Scheduled service time ended";
      note = "Waiting for the professional to report completion";
      at = booking.endsAt;
    }

    events.push({ label, at, actor: "Schedule", note, current, upcoming: startsAt > now });
  }

  return events.sort((left, right) => new Date(left.at) - new Date(right.at));
}

function BookingTimeline({ booking, events, now }) {
  return <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5" aria-label={`Progress timeline for booking ${booking.bookingCode}`}>
    <div className="flex items-center justify-between gap-3">
      <div>
        <h3 className="text-sm font-bold text-slate-900">Progress</h3>
        <p className="mt-0.5 text-xs text-slate-500">Updates to your booking</p>
      </div>
      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-600">{events.length} {events.length === 1 ? "update" : "updates"}</span>
    </div>
    <ol className="mt-4">
      {events.map((event, index) => {
        const isFuture = event.upcoming || new Date(event.at) > now;
        return <li key={`${event.label}-${event.at}-${index}`} className="relative flex gap-3 pb-3 last:pb-0">
          <span className={`relative z-10 grid h-5 w-5 shrink-0 place-items-center rounded-full ${event.current ? "bg-brand text-white ring-4 ring-brand/10" : isFuture ? "border-2 border-slate-300 bg-white" : "bg-emerald-100 text-emerald-700"}`}>
            {!isFuture && <Check size={12} strokeWidth={3} />}
          </span>
          {index < events.length - 1 && <span className="absolute bottom-0 left-[9px] top-5 w-px bg-slate-200" aria-hidden="true" />}
          <div className={`min-w-0 flex-1 rounded-xl px-3 py-2 ${event.current ? "bg-brand/5" : ""}`}>
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <strong className={`text-sm ${event.current ? "text-brand" : "text-slate-700"}`}>{event.label}</strong>
              <time className="shrink-0 text-[11px] font-medium text-slate-400">
                {new Date(event.at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
              </time>
            </div>
            {(event.actor || event.note) && <p className="mt-0.5 text-xs leading-5 text-slate-500">{[event.actor, event.note].filter(Boolean).join(" · ")}</p>}
          </div>
        </li>;
      })}
    </ol>
  </section>;
}

function CustomerBookingCard({ booking, now, actionBusyId, onCancel, onConfirmCompletion, onReportIssue, onSubmitReview }) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [form, setForm] = useState("");
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [issueText, setIssueText] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const displayStatus = getDisplayStatus(booking, now);
  const busy = Boolean(actionBusyId) || submitting;
  const canCancel = booking.status === "Pending" ||
    booking.status === "Accepted" && new Date(booking.startsAt).getTime() - now.getTime() >= cancellationCutoff;
  const responseWindowOpen = booking.status === confirmationStatus && new Date(booking.completionConfirmationDueAt) > now;
  const cancellationDeadline = new Date(new Date(booking.startsAt).getTime() - cancellationCutoff);
  const canReview = completedStatuses.includes(booking.status);
  const hasReview = Boolean(booking.customerReviewedAt);
  const start = new Date(booking.startsAt);
  const datePart = (options) => new Intl.DateTimeFormat(undefined, { ...options, timeZone: booking.timeZone }).format(start);

  async function submit(event) {
    event.preventDefault();
    if (busy || (form === "issue" && !responseWindowOpen) || (form === "review" && (!canReview || hasReview))) return;
    const value = (form === "issue" ? issueText : reviewText).trim();
    if (value.length < 3 || value.length > 2000) {
      setFormError("Enter between 3 and 2,000 characters.");
      return;
    }
    if (form === "review" && reviewRating < 1) {
      setFormError("Choose a rating from 1 to 5 stars.");
      return;
    }
    if (form === "review" && !window.confirm("Submit this rating and review? Each booking can be reviewed once.")) return;
    setSubmitting(true);
    setFormError("");
    try {
      const error = form === "issue" ? await onReportIssue(booking, value) : await onSubmitReview(booking, reviewRating, value);
      if (error) setFormError(error);
      else setForm("");
    } finally {
      setSubmitting(false);
    }
  }

  const visibleForm = (form === "issue" && responseWindowOpen) || (form === "review" && canReview && !hasReview);

  const actions = <div className="customer-bookings__actions">
    {responseWindowOpen && <>
      <button type="button" className="btn-primary" disabled={busy} onClick={() => onConfirmCompletion(booking)}>
        {actionBusyId === booking.id ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}Confirm completion
      </button>
      {!visibleForm && <button type="button" className="btn-secondary" disabled={busy} onClick={() => { setForm("issue"); setFormError(""); }}>Report an issue</button>}
    </>}
    {canReview && !hasReview && !visibleForm && <button type="button" className="btn-secondary" disabled={busy} onClick={() => { setForm("review"); setFormError(""); }}><Star size={16} />Rate &amp; review</button>}
    {hasReview && <span className="customer-bookings__rating" aria-label={`Your rating: ${booking.customerRating} out of 5`}><Star size={15} fill="currentColor" aria-hidden="true" />{booking.customerRating}/5</span>}
    <button type="button" className="btn-secondary" aria-expanded={detailsOpen} aria-controls={detailsOpen ? `details-${booking.id}` : undefined}
      onClick={() => setDetailsOpen(!detailsOpen)}>{detailsOpen ? "Hide details" : "View details"}<ChevronDown size={15} aria-hidden="true" /></button>
  </div>;

  return <article className={`customer-bookings__booking${responseWindowOpen ? " customer-bookings__booking--action" : ""}`}>
    <div className="customer-bookings__summary">
      <div className="customer-bookings__date" aria-hidden="true"><span>{datePart({ month: "short" })}</span><strong>{datePart({ day: "numeric" })}</strong></div>
      <div className="customer-bookings__identity">
        <span>{booking.bookingCode}</span>
        <h3>{booking.serviceName}</h3>
        <p>{booking.provider.name} <span aria-hidden="true">·</span> <time dateTime={booking.startsAt} aria-label={formatBookingDate(booking)}>{canReview ? datePart({ weekday: "short", hour: "numeric", minute: "2-digit" }) : formatBookingDate(booking)}</time></p>
      </div>
      <div className={`customer-bookings__summary-end${canReview ? " customer-bookings__summary-end--finished" : ""}`}>
        <span className={`customer-bookings__badge ring-1 ring-inset ${statusBadgeClasses[displayStatus] || "bg-slate-50 text-slate-700 ring-slate-200"}`} aria-label={`Booking status: ${displayStatus}`}>
          {statusLabel(displayStatus)}
        </span>
        {canReview && actions}
      </div>
    </div>

    {!canReview && <div className="customer-bookings__next">
      <div>
        <strong>{getNextStepTitle(displayStatus, responseWindowOpen)}</strong>
        <p>{getStatusMessage(booking, displayStatus, now)}</p>
      </div>
      {actions}
    </div>}

    {visibleForm && <form className="customer-bookings__editor" onSubmit={submit}>
      <h4>{form === "issue" ? "Tell us what happened" : "Review this service"}</h4>
      {form === "review" && <fieldset>
        <legend className="sr-only">Your rating</legend>
        <div className="customer-bookings__stars">
          {[1, 2, 3, 4, 5].map((rating) => <button key={rating} type="button" aria-label={`Rate ${rating} out of 5`} aria-pressed={reviewRating === rating} disabled={busy} onClick={() => setReviewRating(rating)}><Star size={22} fill={rating <= reviewRating ? "currentColor" : "none"} aria-hidden="true" /></button>)}
        </div>
      </fieldset>}
      <label className="form-label">{form === "issue" ? "Describe the issue" : "Write your review"}
        <textarea className="form-input" autoFocus required minLength={3} maxLength={2000} rows={3} disabled={busy}
          value={form === "issue" ? issueText : reviewText}
          onChange={(event) => (form === "issue" ? setIssueText : setReviewText)(event.target.value)} />
      </label>
      {formError && <p className="customer-bookings__error" role="alert">{formError}</p>}
      {form === "issue" && <p>The professional and ServeHub’s review team will see this report.</p>}
      <div className="customer-bookings__actions">
        <button type="submit" className="btn-primary" disabled={busy}>{submitting ? "Sending…" : form === "issue" ? "Send issue report" : "Submit review"}</button>
        <button type="button" className="btn-secondary" disabled={busy} onClick={() => setForm("")}>Back</button>
      </div>
    </form>}

    {detailsOpen && <div id={`details-${booking.id}`} className="customer-bookings__details">
      <div className="customer-bookings__facts">
        <h4>Appointment details</h4>
        <dl>
          <div><dt><Clock3 size={16} aria-hidden="true" />Service time</dt><dd>{formatBookingDate(booking)} – {formatBookingEnd(booking)}<small>{booking.timeZone}</small></dd></div>
          <div><dt><MapPin size={16} aria-hidden="true" />Service address</dt><dd>{booking.serviceAddress}</dd></div>
          {booking.categoryName && <div><dt>Service category</dt><dd>{booking.categoryName}</dd></div>}
          {booking.provider.phone && <div><dt>Professional’s contact</dt><dd>{booking.provider.phone}</dd></div>}
          {booking.instructions && <div><dt>Your instructions</dt><dd>{booking.instructions}</dd></div>}
          {booking.cancellationReason && <div><dt>Cancellation note</dt><dd>{booking.cancellationReason}</dd></div>}
          {booking.status === "Disputed" && booking.issueRemarks && <div><dt>Reported issue</dt><dd>{booking.issueRemarks}</dd></div>}
          {canReview && <div><dt>Completion</dt><dd>{getStatusMessage(booking, displayStatus, now)}</dd></div>}
          {hasReview && <div><dt>Your review</dt><dd>{booking.customerReview}<small>Submitted {new Date(booking.customerReviewedAt).toLocaleDateString()}</small></dd></div>}
        </dl>
        <div className="customer-bookings__actions">
          <Link className="btn-secondary" to={`/professionals/${booking.provider.id}`}>View professional <ArrowUpRight size={15} /></Link>
          {canCancel && <button type="button" className="btn-secondary customer-bookings__negative" disabled={busy} onClick={() => onCancel(booking)}>Cancel booking</button>}
        </div>
        {booking.status === "Pending" && <p>You can cancel a pending request at any time.</p>}
        {booking.status === "Accepted" && <p>{canCancel ? `Cancel by ${cancellationDeadline.toLocaleString()} if your plans change.` : "The 24-hour cancellation cutoff has passed."}</p>}
      </div>
      <BookingTimeline booking={booking} events={getTimelineEvents(booking, displayStatus, now)} now={now} />
    </div>}
  </article>;
}

export default function CustomerBookings() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("status");
  const filter = filters.includes(requested) ? requested : "All";
  const requestedPage = Number(params.get("page"));
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const key = `${filter}:${page}`;
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState(null);
  const [actionBusyId, setActionBusyId] = useState("");
  const [now, setNow] = useState(() => new Date());

  const currentResult = result?.key === key ? result : null;
  const loadError = failure?.key === key ? failure.message : "";
  const waiting = !currentResult && !loadError;

  function applyFilter(value) {
    setParams(value === "All" ? {} : { status: value });
  }

  function changePage(value, replace = false) {
    setParams({ ...(filter === "All" ? {} : { status: filter }), ...(value > 1 ? { page: String(value) } : {}) }, { replace });
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setLoading(true);
    setFailure(null);
    const request = { page, limit: 12 };
    if (filter === "Upcoming") request.upcoming = true;
    else if (filter !== "All") request.status = filter;
    api.get("/customer/bookings", { params: request, signal })
      .then(({ data }) => {
        if (signal.aborted) return;
        if (page > 1 && page > Math.max(1, data.pagination.pages)) {
          changePage(Math.max(1, data.pagination.pages), true);
          return;
        }
        setResult({ key, ...data });
      })
      .catch((error) => { if (!signal.aborted) setFailure({ key, message: getErrorMessage(error) }); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [key, page, filter, retry]);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  async function updateBooking(booking, action, success, payload) {
    if (actionBusyId) return "Wait for the current action to finish.";
    setActionBusyId(booking.id);
    try {
      const { data } = await api.patch(`/customer/bookings/${booking.id}/${action}`, payload);
      if (data.booking) setResult((current) => current && { ...current, bookings: current.bookings.map((item) => item.id === booking.id ? data.booking : item) });
      toast.success(success);
      setRetry((value) => value + 1);
      return "";
    } catch (error) {
      return getErrorMessage(error);
    } finally {
      setActionBusyId("");
    }
  }

  async function cancel(booking) {
    const policy = booking.status === "Pending" ? "Pending requests can be cancelled at any time." : "Accepted bookings can only be cancelled at least 24 hours before the scheduled start.";
    if (!window.confirm(`Cancel booking ${booking.bookingCode}?

${policy}`)) return;
    const error = await updateBooking(booking, "cancel", "Booking cancelled");
    if (error) toast.error(error);
  }

  async function confirmCompletion(booking) {
    if (!window.confirm("Confirm that this service is complete? The professional will be notified.")) return;
    const error = await updateBooking(booking, "confirm-completion", "Completion confirmed");
    if (error) toast.error(error);
  }

  function reportIssue(booking, remarks) {
    return updateBooking(booking, "report-issue", "Issue sent for review", { remarks });
  }

  async function submitReview(booking, rating, review) {
    try {
      const { data } = await api.post(`/customer/bookings/${booking.id}/review`, { rating, review });
      setResult((current) => current && { ...current, bookings: current.bookings.map((item) => item.id === booking.id ? data.booking : item) });
      toast.success("Your rating and review were saved");
      return "";
    } catch (error) { return getErrorMessage(error); }
  }

  const hasQuickFilter = quickFilters.some(([value]) => value === filter);
  const bookings = currentResult?.bookings || [];
  const pagination = currentResult?.pagination;
  return <section className="customer-bookings">
    <header className="customer-bookings__header">
      <div><p>Customer workspace</p><h1>My bookings</h1><p>Track your appointments and see what needs your response.</p></div>
      <Link to="/professionals" className="btn-primary">Find a professional <ArrowUpRight size={17} aria-hidden="true" /></Link>
    </header>
    <section className="customer-bookings__list" aria-labelledby="customer-booking-list">
      <div className="customer-bookings__toolbar">
        <div><h2 id="customer-booking-list">Appointments</h2><p aria-live="polite">{loadError ? "Couldn’t refresh bookings" : waiting || loading ? "Loading bookings…" : `${pagination.total.toLocaleString()} ${pagination.total === 1 ? "booking" : "bookings"}`}</p></div>
      </div>
      <div className="customer-bookings__shortcuts" role="group" aria-label="Filter bookings">
        {quickFilters.map(([value, label]) => <button key={value} type="button" aria-pressed={filter === value} onClick={() => applyFilter(value)}>{label}</button>)}
        <select className="form-input customer-bookings__filter" aria-label="Filter by status" value={hasQuickFilter ? "" : filter} onChange={(event) => applyFilter(event.target.value)}>
          <option value="" disabled>More statuses</option>
          {filters.filter((item) => !quickFilters.some(([value]) => value === item)).map((item) => <option key={item} value={item}>{statusLabel(item)}</option>)}
        </select>
      </div>
      {loadError && <div className="customer-bookings__empty customer-bookings__error" role="alert">
        <strong>Couldn’t load your bookings.</strong><p>{loadError}</p>
        <button type="button" className="btn-secondary" onClick={() => setRetry((value) => value + 1)}><RefreshCw size={15} />Try again</button>
      </div>}
      {waiting ? <div className="customer-bookings__empty customer-bookings__loading" role="status"><LoaderCircle className="animate-spin" size={19} aria-hidden="true" />Loading appointments…</div>
        : bookings.length ? <div aria-busy={loading}>
          {bookings.map((booking) => <CustomerBookingCard key={booking.id} booking={booking} now={now} actionBusyId={actionBusyId} onCancel={cancel} onConfirmCompletion={confirmCompletion} onReportIssue={reportIssue} onSubmitReview={submitReview} />)}
          {pagination.pages > 1 && <nav className="customer-bookings__pagination" aria-label="Booking result pages">
            <span>Page {page} of {pagination.pages}</span>
            <button type="button" className="btn-secondary" disabled={loading || page <= 1} onClick={() => changePage(page - 1)}>Previous</button>
            <button type="button" className="btn-secondary" disabled={loading || page >= pagination.pages} onClick={() => changePage(page + 1)}>Next</button>
          </nav>}
        </div> : !loadError && <div className="customer-bookings__empty">
          <CalendarDays size={23} aria-hidden="true" />
          <strong>{filter === "All" ? "No bookings yet" : "No bookings in this view"}</strong>
          <p>{filter === "All" ? "Your appointments will appear here after you request a service." : hasQuickFilter && filter === confirmationStatus ? "No appointments are awaiting confirmation." : "Try another filter to see more of your bookings."}</p>
          {filter === "All" ? <Link to="/professionals" className="btn-primary">Browse professionals <ArrowUpRight size={16} /></Link>
            : <button type="button" className="btn-secondary" onClick={() => applyFilter("All")}>Clear filter</button>}
        </div>}
    </section>
  </section>;
}
