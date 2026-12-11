import { useEffect, useState } from "react";
import { ArrowRight, CalendarDays, CheckCircle2, Clock3, FileSearch, LoaderCircle, RefreshCw, AlertCircle, Users, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import AdminPageHeader from "../components/AdminPageHeader.jsx";
import api, { getErrorMessage } from "../services/api.js";
import StatusBadge from "../components/StatusBadge.jsx";
import "./AdminDashboard.css";

const cards = [
  { key: "totalProviders", label: "Total providers", icon: Users, tone: "mint" },
  { key: "pendingApplications", label: "Pending review", icon: Clock3, tone: "lime" },
  { key: "approvedProviders", label: "Approved", icon: CheckCircle2, tone: "green" },
  { key: "rejectedApplications", label: "Rejected", icon: XCircle, tone: "slate" }
];

const bookingStatusRows = [
  { key: "pendingBookings", label: "Pending requests", tone: "pending" },
  { key: "acceptedBookings", label: "Accepted", tone: "accepted" },
  { key: "awaitingCustomerConfirmation", label: "Awaiting customer", tone: "awaiting" },
  { key: "completedBookings", label: "Completed", tone: "completed" },
  { key: "disputedBookings", label: "Disputed", tone: "disputed" },
  { key: "closedBookings", label: "Rejected / cancelled", tone: "closed" }
];

const bookingChartRadius = 42;
const bookingChartCircumference = 2 * Math.PI * bookingChartRadius;

function getBookingChartSegments(stats) {
  const total = stats?.totalBookings ?? 0;
  let offset = 0;

  return bookingStatusRows.map((row) => {
    const count = stats?.[row.key] ?? 0;
    const length = total ? count / total * bookingChartCircumference : 0;
    const segment = {
      ...row,
      count,
      percentage: total ? Math.round((count / total) * 100) : 0,
      offset,
      length
    };
    offset += length;
    return segment;
  });
}

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);
  const [errors, setErrors] = useState({ stats: "", review: "" });
  const [refresh, setRefresh] = useState(0);
  const [checkedAt, setCheckedAt] = useState(null);
  const totalBookings = stats?.totalBookings ?? 0;
  const bookingSegments = getBookingChartSegments(stats);

  useEffect(() => {
    const controller = new AbortController();
    const config = { signal: controller.signal };
    setLoading(true);
    setErrors({ stats: "", review: "" });
    Promise.allSettled([api.get("/admin/dashboard/stats", config), api.get("/admin/providers?status=Pending&limit=5", config)])
      .then(([statsResult, reviewResult]) => {
        if (controller.signal.aborted) return;
        setErrors({
          stats: statsResult.status === "rejected" ? getErrorMessage(statsResult.reason) : "",
          review: reviewResult.status === "rejected" ? getErrorMessage(reviewResult.reason) : ""
        });
        if (statsResult.status === "fulfilled") {
          setStats(statsResult.value.data);
          setCheckedAt(new Date());
        } else setStats(null);
        setRecent(reviewResult.status === "fulfilled" ? reviewResult.value.data.providers : []);
        setLoading(false);
      });
    return () => controller.abort();
  }, [refresh]);

  return (
    <div className="admin-overview">
      <AdminPageHeader section="Operations" title="Dashboard overview" description="Review pending applications, monitor bookings, and manage your service catalog.">
        {checkedAt && !errors.stats && !loading && <span className="admin-overview__updated">Updated {checkedAt.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}</span>}
        <button type="button" className="btn-secondary" onClick={() => setRefresh((attempt) => attempt + 1)} disabled={loading}><RefreshCw size={16} aria-hidden="true" /> Refresh</button>
      </AdminPageHeader>

      {loading ? (
        <div className="admin-overview__loading"><LoaderCircle className="animate-spin" size={20} />Loading dashboard…</div>
      ) : (
        <>
          <section className="admin-work-queues" aria-label="Priority work">
            {[
              { label: "Provider reviews", count: stats?.pendingApplications, detail: "Applications awaiting a decision", to: "/admin/providers?status=Pending", icon: FileSearch, action: "Open review queue" },
              { label: "Booking disputes", count: stats?.disputedBookings, detail: "Bookings with a reported issue", to: "/admin/bookings?status=Disputed", icon: AlertCircle, action: "View disputes" }
            ].map(({ label, count, detail, to, icon: Icon, action }) => (
              <Link key={label} to={to} className="admin-work-queue">
                <span className="admin-work-queue__icon"><Icon size={20} aria-hidden="true" /></span>
                <span><strong>{label}</strong><small>{detail}</small><span className="admin-work-queue__action">{action} <ArrowRight size={15} aria-hidden="true" /></span></span>
                <span className="admin-work-queue__count" aria-label={count == null ? "Count unavailable" : `${count} items`}>{count?.toLocaleString() ?? "—"}</span>
              </Link>
            ))}
          </section>
          {errors.stats ? <div className="admin-load-error" role="alert"><strong>Dashboard totals unavailable</strong><p>{errors.stats}</p><button type="button" className="btn-secondary" onClick={() => setRefresh((attempt) => attempt + 1)}>Try again</button></div> : <>
          <div className="admin-overview__stats">
            {cards.map(({ key, label, icon: Icon, tone }) => (
              <article key={key} className={`admin-stat admin-stat--${tone}`}>
                <div className="admin-stat__top">
                  <span className="admin-stat__icon"><Icon size={19} /></span>
                </div>
                <p className="admin-stat__value">{stats?.[key]?.toLocaleString() ?? "—"}</p>
                <p className="admin-stat__label">{label}</p>
              </article>
            ))}
          </div>

          <section className="admin-booking-chart" aria-labelledby="admin-booking-chart-title">
            <header className="admin-booking-chart__heading">
              <div className="admin-booking-chart__title">
                <span className="admin-booking-chart__icon"><CalendarDays size={18} /></span>
                <div>
                  <h2 id="admin-booking-chart-title">Booking analytics</h2>
                  <p>All-time bookings by current status</p>
                </div>
              </div>
              <span className="admin-booking-chart__period"><span aria-hidden="true" />All time</span>
            </header>
            {totalBookings ? (
              <>
                <div className="admin-booking-chart__content">
                  <div className="admin-booking-chart__visual" role="img" aria-label={`${totalBookings} total bookings`}>
                    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
                      <circle className="admin-booking-chart__track" cx="50" cy="50" r={bookingChartRadius} />
                      {bookingSegments.map((segment) => (
                        <circle
                          key={segment.key}
                          className={`admin-booking-chart__segment admin-booking-chart__segment--${segment.tone}`}
                          cx="50"
                          cy="50"
                          r={bookingChartRadius}
                          strokeDasharray={`${segment.length} ${bookingChartCircumference - segment.length}`}
                          strokeDashoffset={-segment.offset}
                        />
                      ))}
                    </svg>
                    <div className="admin-booking-chart__center">
                      <strong>{totalBookings.toLocaleString()}</strong>
                      <span>Total bookings</span>
                    </div>
                  </div>
                  <div className="admin-booking-chart__legend">
                    {bookingSegments.map((segment) => (
                      <div className="admin-booking-chart__legend-row" key={segment.key}>
                        <span className={`admin-booking-chart__swatch admin-booking-chart__swatch--${segment.tone}`} aria-hidden="true" />
                        <span className="admin-booking-chart__legend-label">{segment.label}</span>
                        <strong>{segment.count.toLocaleString()}</strong>
                        <span className="admin-booking-chart__percentage">{segment.percentage}%</span>
                      </div>
                    ))}
                  </div>
                </div>
                <p className="admin-booking-chart__note">Completed includes auto-confirmed bookings. Rejected and cancelled bookings are grouped together.</p>
              </>
            ) : (
              <div className="admin-booking-chart__empty">
                <span><CalendarDays size={19} /></span>
                <strong>No bookings yet</strong>
                <p>Status analytics will appear here when customers start booking services.</p>
              </div>
            )}
          </section>
          </>}

          <section className="admin-review">
            <div className="admin-review__heading">
              <div>
                <p className="admin-review__eyebrow">Keep applications moving</p>
                <h2>Needs your review</h2>
                <p>Recently submitted provider applications awaiting a decision.</p>
              </div>
              <Link to="/admin/providers">Provider directory <ArrowRight size={16} /></Link>
            </div>

            {errors.review ? <div className="admin-load-error" role="alert"><strong>Couldn’t load the review queue</strong><p>{errors.review}</p></div> : recent.length ? (
              <div className="admin-review__table-wrap" role="region" aria-label="Recent applications pending review" tabIndex={0}>
                <table className="admin-review__table">
                  <thead>
                    <tr><th scope="col">Provider</th><th scope="col">Services</th><th scope="col">Submitted</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Actions</span></th></tr>
                  </thead>
                  <tbody>
                    {recent.map((provider) => (
                      <tr key={provider._id}>
                        <td>
                          <strong>{provider.userId?.name || "Provider"}</strong>
                          <span>{provider.userId?.email}</span>
                        </td>
                        <td className="admin-review__services">{provider.serviceCategories?.join(", ") || "—"}</td>
                        <td>{provider.submittedAt ? new Date(provider.submittedAt).toLocaleDateString() : "—"}</td>
                        <td><StatusBadge status={provider.applicationStatus} /></td>
                        <td><Link to={`/admin/providers/${provider._id}`}>Review <ArrowRight size={14} /></Link></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="admin-review__empty">
                <span><CheckCircle2 size={22} /></span>
                <h3>You’re all caught up</h3>
                <p>New provider submissions will appear here for review.</p>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
