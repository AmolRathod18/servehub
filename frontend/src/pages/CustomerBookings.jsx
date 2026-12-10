import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CalendarDays,
  Check,
  Clock3,
  Filter,
  LoaderCircle,
  MapPin,
  Star,
  UserRound
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { getFocusedBookingId } from "../services/bookingLinks.js";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";

const filters = [
  "All",
  "Upcoming",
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
const statusPanelClasses = {
  Pending: "border-amber-200 bg-amber-50/70",
  Accepted: "border-sky-200 bg-sky-50/70",
  "In Progress": "border-violet-200 bg-violet-50/70",
  "Awaiting Customer Confirmation": "border-orange-200 bg-orange-50/70",
  Completed: "border-emerald-200 bg-emerald-50/70",
  "Auto Confirmed": "border-emerald-200 bg-emerald-50/70",
  Disputed: "border-rose-200 bg-rose-50/70",
  Rejected: "border-slate-200 bg-slate-50",
  Cancelled: "border-slate-200 bg-slate-50"
};
const timelineLabels = {
  Pending: "Booking requested",
  Accepted: "Provider accepted",
  Rejected: "Request declined",
  Cancelled: "Booking cancelled",
  "Awaiting Customer Confirmation": "Provider marked service complete",
  Completed: "Completion confirmed",
  "Auto Confirmed": "Automatically confirmed",
  Disputed: "Issue reported",
  Resolved: "Dispute resolved"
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

function getDisplayStatus(booking, now) {
  if (booking.status === "Accepted" &&
      new Date(booking.startsAt) <= now &&
      new Date(booking.endsAt) > now) {
    return "In Progress";
  }
  return booking.status;
}

function getStatusMessage(booking, displayStatus, now) {
  if (displayStatus === "Pending") return "Your request is waiting for the professional to accept or decline it.";
  if (displayStatus === "Accepted") {
    if (new Date(booking.startsAt) > now) return "Your booking is accepted. Your service is scheduled.";
    return "The scheduled service window has ended. The professional can now report completion.";
  }
  if (displayStatus === "In Progress") return "Your service is in progress during its scheduled time window.";
  if (displayStatus === "Awaiting Customer Confirmation") {
    if (new Date(booking.completionConfirmationDueAt) <= now) return "The response window has ended. Automatic confirmation is being processed.";
    return "The professional marked the service complete. Confirm it or report an issue.";
  }
  if (displayStatus === "Completed") {
    return booking.completionConfirmedAt
      ? `You confirmed completion on ${new Date(booking.completionConfirmedAt).toLocaleString()}.`
      : `This service was marked complete${booking.completedAt ? ` on ${new Date(booking.completedAt).toLocaleString()}` : ""}.`;
  }
  if (displayStatus === "Auto Confirmed") {
    return `The booking was automatically confirmed${booking.autoConfirmedAt ? ` on ${new Date(booking.autoConfirmedAt).toLocaleString()}` : ""}.`;
  }
  if (displayStatus === "Disputed") return "Your issue was shared with the professional and admin and is awaiting review.";
  if (displayStatus === "Resolved") return "An administrator closed the issue you reported.";
  if (displayStatus === "Rejected") return "The professional declined this booking request.";
  if (displayStatus === "Cancelled") return "This booking has been cancelled.";
  return "Review your booking details and status updates below.";
}

function getNextStepTitle(status) {
  if (status === "Pending") return "Waiting for provider";
  if (status === "Accepted") return "Service scheduled";
  if (status === "In Progress") return "Service in progress";
  if (status === "Awaiting Customer Confirmation") return "Your confirmation needed";
  if (status === "Completed" || status === "Auto Confirmed") return "Service completed";
  if (status === "Disputed") return "Issue under review";
  if (status === "Resolved") return "Issue resolved";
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

const bookingStages = [
  { label: "Requested", status: "Pending" },
  { label: "Accepted", status: "Accepted" },
  { label: "Awaiting confirmation", status: "Awaiting Customer Confirmation" },
  { label: "Completed", status: "Completed" }
];

function BookingProgress({ booking, displayStatus }) {
  const visited = new Set([...(booking.statusHistory || []).map((event) => event.status), booking.status, "Pending"]);
  if (booking.acceptedAt) visited.add("Accepted");
  if (booking.completionRequestedAt) visited.add("Awaiting Customer Confirmation");
  if (booking.status === "Auto Confirmed") visited.add("Completed");
  const current = displayStatus === "In Progress" ? "Accepted" : displayStatus === "Auto Confirmed" ? "Completed" : displayStatus;
  const closedEarly = ["Disputed", "Resolved", "Cancelled", "Rejected"].includes(current);
  return <section aria-label="Booking progress" className="mt-5 rounded-2xl border border-emerald-100 bg-gradient-to-br from-emerald-50/70 to-white p-4 sm:p-5">
    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">Booking progress</p>
    <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {bookingStages.map(({ label, status }, index) => {
        const isCurrent = status === current;
        const done = visited.has(status);
        return <li key={status} aria-current={isCurrent ? "step" : undefined}
          className={`flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 text-xs font-semibold sm:px-3 ${isCurrent ? "border-emerald-700 bg-emerald-800 text-white shadow-sm" : done ? "border-emerald-100 bg-white text-emerald-900" : "border-slate-200 bg-white/80 text-slate-500"}`}>
          <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${isCurrent ? "bg-white/20" : done ? "bg-emerald-100" : "bg-slate-100"}`} aria-hidden="true">
            {done && !isCurrent ? <Check size={13} strokeWidth={3} /> : index + 1}
          </span>
          {label}
        </li>;
      })}
    </ol>
    {closedEarly && <p className={`mt-3 border-l-2 pl-3 text-xs font-semibold ${current === "Resolved" ? "border-emerald-500 text-emerald-900" : "border-rose-400 text-rose-800"}`}>
      {current === "Disputed" ? "Issue reported · Under review" : current === "Resolved" ? "Issue reported → Resolved" : `Booking ${current.toLowerCase()}`}
    </p>}
  </section>;
}

function formatDeadline(date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(date));
}

export function CustomerBookingCard({
  booking,
  now,
  actionBusyId,
  onCancel,
  onConfirmCompletion,
  onReportIssue,
  onSubmitReview,
  focused = false
}) {
  const [reviewOpen, setReviewOpen] = useState(false);
  const [reviewRating, setReviewRating] = useState(0);
  const [reviewText, setReviewText] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);
  const displayStatus = getDisplayStatus(booking, now);
  const canCancel = booking.status === "Pending" ||
    booking.status === "Accepted" && new Date(booking.startsAt).getTime() - now.getTime() >= cancellationCutoff;
  const responseWindowOpen = booking.status === "Awaiting Customer Confirmation" &&
    new Date(booking.completionConfirmationDueAt) > now;
  const cancellationDeadline = new Date(new Date(booking.startsAt).getTime() - cancellationCutoff);
  const events = getTimelineEvents(booking, displayStatus, now);
  const hasReview = Boolean(booking.customerReviewedAt);

  async function submitReview(event) {
    event.preventDefault();
    if (reviewRating < 1) {
      toast.error("Choose a rating from 1 to 5 stars");
      return;
    }
    if (!window.confirm("Submit this rating and review? Each booking can be reviewed once.")) return;

    setSubmittingReview(true);
    const saved = await onSubmitReview(booking, reviewRating, reviewText.trim());
    if (saved) setReviewOpen(false);
    setSubmittingReview(false);
  }

  return <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
    <header className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-5 py-5 sm:px-6">
      <div className="min-w-0">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-400">{booking.bookingCode} <span className="mx-1 text-slate-300">/</span> {booking.categoryName}</p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">{booking.serviceName}</h2>
      </div>
      <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold ring-1 ring-inset ${statusBadgeClasses[displayStatus] || "bg-slate-50 text-slate-700 ring-slate-200"}`} aria-label={`Booking status: ${displayStatus}`}>
        <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />{displayStatus}
      </span>
    </header>

    <div className="p-5 sm:p-6">
      <div className="grid gap-3 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><CalendarDays size={15} className="text-brand" />Service time</div>
          <p className="mt-2 text-sm font-semibold text-slate-900">{formatBookingDate(booking)}</p>
          <p className="mt-1 text-xs text-slate-500">Until {formatBookingEnd(booking)} · {booking.timeZone}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><UserRound size={15} className="text-brand" />Professional</div>
          <p className="mt-2 text-sm font-semibold text-slate-900">{booking.provider.name}</p>
          <p className="mt-1 text-xs text-slate-500">{[booking.provider.city, booking.provider.state, booking.provider.country].filter(Boolean).join(", ") || booking.provider.serviceLocation}</p>
          {booking.provider.phone && <p className="mt-1 text-xs text-slate-600">Contact: {booking.provider.phone}</p>}
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><MapPin size={15} className="text-brand" />Service location</div>
          <p className="mt-2 text-sm font-semibold leading-5 text-slate-900">{booking.serviceAddress}</p>
        </div>
      </div>

      {booking.instructions && <p className="mt-3 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600"><strong>Your instructions:</strong> {booking.instructions}</p>}
      {booking.cancellationReason && <p className="mt-3 rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-700"><strong>Cancellation note:</strong> {booking.cancellationReason}</p>}

      <BookingProgress booking={booking} displayStatus={displayStatus} />

      <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">

        <aside className={`rounded-2xl border p-4 sm:p-5 ${statusPanelClasses[displayStatus] || "border-slate-200 bg-slate-50"} ${focused && responseWindowOpen ? "ring-2 ring-brand/30" : ""}`}>
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">Next step</p>
          <h3 className="mt-1 text-base font-bold text-slate-900">{getNextStepTitle(displayStatus)}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-700">{getStatusMessage(booking, displayStatus, now)}</p>

          {responseWindowOpen && <>
            <div className="mt-3 flex items-center gap-3 rounded-xl border border-orange-200 bg-white p-3 text-orange-950">
              <Clock3 size={20} className="shrink-0 text-orange-700" aria-hidden="true" />
              <div><p className="text-xs font-semibold">Respond by</p><time dateTime={booking.completionConfirmationDueAt} className="text-sm font-bold">{formatDeadline(booking.completionConfirmationDueAt)}</time></div>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              <button type="button" className="btn-primary" disabled={actionBusyId === booking.id} onClick={() => onConfirmCompletion(booking)}>
                {actionBusyId === booking.id ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}Confirm completion
              </button>
              <button type="button" className="btn-secondary text-rose-700" disabled={actionBusyId === booking.id} onClick={() => onReportIssue(booking)}>Report an issue</button>
            </div>
          </>}

          {booking.status === "Disputed" && <div className="mt-3 rounded-lg bg-white/70 p-3 text-sm text-rose-900">
            <strong>Reported issue</strong>
            <p className="mt-1 leading-5">{booking.issueRemarks}</p>
            <p className="mt-2 text-xs text-rose-700">Resolution status: awaiting review by the admin and professional.</p>
          </div>}

          {completedStatuses.includes(booking.status) && <div className="mt-3 rounded-lg bg-white/70 p-3">
            <p className="text-sm font-semibold text-emerald-900">Service completed</p>
            {hasReview ? <div className="mt-2">
              <div className="flex items-center gap-1 text-amber-500" role="img" aria-label={`Your rating: ${booking.customerRating} out of 5`}>
                {Array.from({ length: 5 }, (_, index) => <Star key={index} size={16} fill={index < booking.customerRating ? "currentColor" : "none"} />)}
                <span className="ml-1 text-xs font-semibold text-slate-600">{booking.customerRating}/5</span>
              </div>
              <p className="mt-2 text-sm leading-5 text-slate-700">{booking.customerReview}</p>
              <p className="mt-1 text-xs text-slate-500">Review submitted {new Date(booking.customerReviewedAt).toLocaleString()}</p>
            </div> : reviewOpen ? <form className="mt-3" onSubmit={submitReview}>
              <fieldset>
                <legend className="text-sm font-semibold text-slate-700">Your rating</legend>
                <div className="mt-1 flex gap-1">
                  {Array.from({ length: 5 }, (_, index) => {
                    const rating = index + 1;
                    return <button key={rating} type="button" aria-label={`Rate ${rating} out of 5`} aria-pressed={reviewRating === rating} className="rounded p-1 text-amber-500 hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand" onClick={() => setReviewRating(rating)}>
                      <Star size={23} fill={rating <= reviewRating ? "currentColor" : "none"} />
                    </button>;
                  })}
                </div>
              </fieldset>
              <label className="form-label mt-3 block">Review<textarea className="form-input min-h-24" required minLength={3} maxLength={2000} value={reviewText} onChange={(event) => setReviewText(event.target.value)} placeholder="Share your experience" /></label>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="submit" className="btn-primary" disabled={submittingReview}>{submittingReview ? <LoaderCircle size={15} className="animate-spin" /> : <Star size={15} />}Submit review</button>
                <button type="button" className="btn-secondary" disabled={submittingReview} onClick={() => setReviewOpen(false)}>Cancel</button>
              </div>
            </form> : <div className="mt-2">
              <p className="text-xs leading-5 text-slate-600">How was your service? You can leave one rating and review.</p>
              <button type="button" className="btn-secondary mt-2" onClick={() => setReviewOpen(true)}><Star size={15} />Rate &amp; review</button>
            </div>}
          </div>}

          {booking.status === "Pending" && <p className="mt-3 border-t border-slate-200/70 pt-3 text-xs leading-5 text-slate-600">Pending requests can be cancelled at any time.</p>}
          {booking.status === "Accepted" && <p className="mt-3 border-t border-slate-200/70 pt-3 text-xs leading-5 text-slate-600">Accepted bookings can be cancelled at least 24 hours before the start{canCancel ? ` (by ${cancellationDeadline.toLocaleString()})` : "; the cancellation window has closed"}.</p>}

          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="btn-secondary inline-flex items-center gap-2" to={`/professionals/${booking.provider.id}`}>View professional <ArrowUpRight size={15} /></Link>
            {canCancel && <button type="button" className="btn-secondary text-rose-700" disabled={actionBusyId === booking.id} onClick={() => onCancel(booking)}>
              {actionBusyId === booking.id ? <LoaderCircle size={15} className="animate-spin" /> : null}Cancel booking
            </button>}
          </div>
        </aside>
        <details className="min-w-0 rounded-2xl border border-slate-200 bg-slate-50/60 p-4">
          <summary className="cursor-pointer text-sm font-semibold text-slate-700">View activity history ({events.length})</summary>
          <div className="mt-3"><BookingTimeline booking={booking} events={events} now={now} /></div>
        </details>
      </div>
    </div>
  </article>;
}

export default function CustomerBookings() {
  const [searchParams] = useSearchParams();
  const bookingId = getFocusedBookingId(searchParams);
  const [bookings, setBookings] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ pages: 0, total: 0 });
  const [actionBusyId, setActionBusyId] = useState("");
  const [now, setNow] = useState(() => new Date());

  async function loadBookings(requestedPage = page, requestedFilter = filter, signal) {
    setLoading(true);
    try {
      const params = { page: requestedPage, limit: 12 };
      if (bookingId) Object.assign(params, { bookingId, page: 1, limit: 1 });
      else if (requestedFilter === "Upcoming") params.upcoming = true;
      else if (requestedFilter !== "All") params.status = requestedFilter;
      const { data } = await api.get("/customer/bookings", { params, signal });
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
    loadBookings(page, filter, controller.signal);
    return () => controller.abort();
  }, [page, filter, bookingId]);
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);

  async function cancel(booking) {
    const policy = booking.status === "Pending"
      ? "Pending requests can be cancelled at any time."
      : "Accepted bookings can only be cancelled at least 24 hours before the scheduled start.";
    if (!window.confirm(`Cancel booking ${booking.bookingCode}?\n\n${policy}`)) return;
    setActionBusyId(booking.id);
    try {
      await api.patch(`/customer/bookings/${booking.id}/cancel`);
      toast.success("Booking cancelled; the professional has been notified");
      await loadBookings();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionBusyId("");
    }
  }

  async function confirmCompletion(booking) {
    if (!window.confirm("Confirm that this service is complete? The professional will be notified.")) return;
    setActionBusyId(booking.id);
    try {
      await api.patch(`/customer/bookings/${booking.id}/confirm-completion`);
      toast.success("Completion confirmed; the professional has been notified");
      await loadBookings();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionBusyId("");
    }
  }

  async function reportIssue(booking) {
    const remarks = window.prompt("Describe the issue so the professional and admin can review it:");
    if (remarks === null) return;
    if (remarks.trim().length < 3) {
      toast.error("Describe the issue in at least 3 characters");
      return;
    }
    if (!window.confirm("Send this issue report to the professional and admin for review?")) return;

    setActionBusyId(booking.id);
    try {
      await api.patch(`/customer/bookings/${booking.id}/report-issue`, { remarks: remarks.trim() });
      toast.success("Issue reported to the professional and admin");
      await loadBookings();
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActionBusyId("");
    }
  }

  async function submitReview(booking, rating, review) {
    try {
      const { data } = await api.post(`/customer/bookings/${booking.id}/review`, { rating, review });
      setBookings((current) => current.map((item) => item.id === booking.id ? data.booking : item));
      toast.success("Your rating and review were saved");
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error));
      return false;
    }
  }

  return <section className="mx-auto max-w-6xl">
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Customer workspace</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">My bookings</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">See what’s next, track each service, and manage your booking in one place.</p>
      </div>
      <Link to="/professionals" className="btn-primary"><ArrowUpRight size={16} />Find a professional</Link>
    </header>

    {bookingId && <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-100 bg-emerald-50 p-3 text-sm">
      <span className="font-semibold text-emerald-900">Booking from notification</span>
      <Link className="font-semibold text-brand underline" to="/customer/bookings">Back to all bookings</Link>
    </div>}

    {!bookingId && <div className="mt-7 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <label className="grid w-full grid-cols-[36px_1fr] items-center gap-x-3 gap-y-2 sm:flex sm:w-auto">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600"><Filter size={16} /></span>
        <span className="text-sm font-semibold text-slate-700">Filter bookings</span>
        <select className="form-input col-span-2 mt-0 w-full py-2.5 sm:col-span-1 sm:w-64" value={filter} onChange={(event) => { setPage(1); setFilter(event.target.value); }}>
          {filters.map((item) => <option key={item} value={item}>{item === "All" ? "All bookings" : item}</option>)}
        </select>
      </label>
      <p className="w-full text-xs text-slate-500 sm:w-auto"><strong className="text-slate-700">{pagination.total}</strong> {pagination.total === 1 ? "booking" : "bookings"}</p>
    </div>}

    {loading ? <div className="mt-5 grid min-h-64 place-items-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
      <span className="flex items-center gap-2"><LoaderCircle className="animate-spin" size={18} />Loading your bookings…</span>
    </div> : bookings.length ? <div className="mt-5 grid gap-5">
      {bookings.map((booking) => <CustomerBookingCard
        key={booking.id}
        booking={booking}
        now={now}
        actionBusyId={actionBusyId}
        focused={Boolean(bookingId)}
        onCancel={cancel}
        onConfirmCompletion={confirmCompletion}
        onReportIssue={reportIssue}
        onSubmitReview={submitReview}
      />)}
      {!bookingId && pagination.pages > 1 && <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
        <span className="text-xs text-slate-500">Page {page} of {pagination.pages}</span>
        <div className="flex gap-2">
          <button type="button" className="btn-secondary" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>Previous</button>
          <button type="button" className="btn-secondary" disabled={page >= pagination.pages} onClick={() => setPage((current) => current + 1)}>Next</button>
        </div>
      </div>}
    </div> : <div className="mt-5 rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><CalendarDays size={22} /></span>
      <h2 className="mt-4 text-lg font-bold text-slate-900">{bookingId ? "Booking not available" : `No ${filter === "All" ? "" : `${filter.toLowerCase()} `}bookings found`}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">When you book a verified professional, the request and all updates will appear here.</p>
      <Link to="/professionals" className="btn-primary mt-5"><ArrowUpRight size={16} />Browse professionals</Link>
    </div>}
  </section>;
}
