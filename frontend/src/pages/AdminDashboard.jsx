import { useEffect, useState } from "react";
import { ArrowRight, CheckCircle2, Clock3, FileSearch, LoaderCircle, Users, XCircle } from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import StatusBadge from "../components/StatusBadge.jsx";
import "./AdminDashboard.css";

const cards = [
  { key: "totalProviders", label: "Total providers", icon: Users, tone: "mint" },
  { key: "pendingApplications", label: "Pending review", icon: Clock3, tone: "lime" },
  { key: "approvedProviders", label: "Approved", icon: CheckCircle2, tone: "green" },
  { key: "rejectedApplications", label: "Rejected", icon: XCircle, tone: "slate" }
];

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [recent, setRecent] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([api.get("/admin/dashboard/stats"), api.get("/admin/providers?status=Pending&limit=5")])
      .then(([statsResponse, providersResponse]) => {
        setStats(statsResponse.data);
        setRecent(providersResponse.data.providers);
      })
      .catch((error) => toast.error(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="admin-overview">
      <div className="admin-overview__heading">
        <div>
          <p className="admin-overview__eyebrow">Admin workspace</p>
          <h1>Dashboard overview</h1>
          <p className="admin-overview__intro">Monitor provider applications and keep reviews moving.</p>
        </div>
        <Link to="/admin/providers?status=Pending" className="admin-overview__queue-link">
          <span className="admin-overview__queue-icon"><FileSearch size={17} /></span>
          Review queue
          <span className="admin-overview__queue-count">{stats?.pendingApplications ?? 0}</span>
          <ArrowRight size={16} />
        </Link>
      </div>

      {loading ? (
        <div className="admin-overview__loading"><LoaderCircle className="animate-spin" size={20} />Loading dashboard…</div>
      ) : (
        <>
          <div className="admin-overview__stats">
            {cards.map(({ key, label, icon: Icon, tone }) => (
              <article key={key} className={`admin-stat admin-stat--${tone}`}>
                <div className="admin-stat__top">
                  <span className="admin-stat__icon"><Icon size={19} /></span>
                  <span className="admin-stat__context">LIVE TOTAL</span>
                </div>
                <p className="admin-stat__value">{stats?.[key] ?? 0}</p>
                <p className="admin-stat__label">{label}</p>
              </article>
            ))}
          </div>

          <section className="admin-review">
            <div className="admin-review__heading">
              <div>
                <p className="admin-review__eyebrow">Keep applications moving</p>
                <h2>Needs your review</h2>
                <p>Recently submitted provider applications awaiting a decision.</p>
              </div>
              <Link to="/admin/providers">Provider directory <ArrowRight size={16} /></Link>
            </div>

            {recent.length ? (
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
                        <td>{provider.serviceCategories?.join(", ") || "—"}</td>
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
