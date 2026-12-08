import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, BadgeCheck, BriefcaseBusiness, LoaderCircle, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import BookingRequestForm from "../components/BookingRequestForm.jsx";

export default function PublicProviderPage() {
  const { providerId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [bookingOpen, setBookingOpen] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setProvider(null);
    setLoadError("");
    api.get(`/public/providers/${providerId}`)
      .then(({ data }) => { if (active) setProvider(data.provider); })
      .catch((error) => {
        if (active) {
          setLoadError(getErrorMessage(error));
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [providerId]);

  if (loading) return <main id="main-content" className="sh-public-page sh-public-loading"><LoaderCircle className="animate-spin" />Loading public profile…</main>;
  if (!provider) return <main id="main-content" className="sh-public-page"><div className="sh-shell sh-public-section"><h1>{loadError ? "Unable to load public profile" : "Profile unavailable"}</h1><p>{loadError || "This profile is not public or has not been approved."}</p><Link className="sh-inline-link" to="/professionals"><ArrowLeft size={16} /> Back to professionals</Link></div></main>;

  const photoUrl = provider.profilePhotoUrl
    ? `${import.meta.env.VITE_API_URL || "/api"}${provider.profilePhotoUrl.replace("/api", "")}`
    : "";
  return (
    <main id="main-content" className="sh-public-page">
      <section className="sh-profile-hero">
        <div className="sh-shell">
          <Link className="sh-detail-back" to="/professionals"><ArrowLeft size={15} /> All professionals</Link>
          <div className="sh-profile-hero__card">
            {photoUrl ? <img className="sh-profile-hero__photo" src={photoUrl} alt="" /> : <div className="sh-profile-hero__initial">{provider.name.slice(0, 1).toUpperCase()}</div>}
            <div className="sh-profile-hero__copy">
              <p className="sh-public-eyebrow"><BadgeCheck size={15} /> Admin-approved profile</p>
              <h1>{provider.name}</h1>
              <p><MapPin size={15} />{[provider.city, provider.state, provider.country].filter(Boolean).join(", ") || provider.serviceLocation}</p>
              <div className="sh-professional-card__tags">{provider.serviceCategories.map((category) => <span key={category}>{category}</span>)}</div>
            </div>
          </div>
          <div className="mt-5">
            <button type="button" className="sh-public-button" onClick={() => setBookingOpen((open) => !open)}>
              {bookingOpen ? "Close booking form" : "Book Service"}
            </button>
          </div>
        </div>
      </section>
      {bookingOpen && <section className="sh-shell sh-public-section" aria-labelledby="booking-request-title">
        <div className="mx-auto max-w-3xl rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <p className="sh-public-eyebrow">Request an appointment</p>
          <h2 id="booking-request-title" className="mb-5 text-2xl font-extrabold text-slate-900">Book {provider.name}</h2>
          {!user ? <div className="rounded-2xl bg-slate-50 p-5">
            <p className="text-sm text-slate-700">Sign in or create a customer account to request a service. You’ll return to this profile afterward.</p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Link className="sh-public-button" to="/login" state={{ from: { pathname: location.pathname } }}>Sign in</Link>
              <Link className="sh-inline-link" to="/register/customer" state={{ from: { pathname: location.pathname } }}>Create customer account</Link>
            </div>
          </div> : user.role !== "customer" ? <div className="rounded-2xl bg-amber-50 p-5">
            <p className="text-sm text-amber-900">Bookings require a customer account. Sign out of this {user.role} account to continue with a customer account.</p>
            <button type="button" className="mt-4 rounded-xl bg-amber-800 px-4 py-2 text-sm font-bold text-white" onClick={() => { logout(); navigate("/register/customer"); }}>Sign out and create customer account</button>
          </div> : <BookingRequestForm providerId={providerId} />}
        </div>
      </section>}
      <section className="sh-shell sh-public-section sh-public-profile">
        <div className="sh-public-profile__main">
          <p className="sh-public-eyebrow"><BriefcaseBusiness size={15} /> Professional profile</p>
          <h2>About {provider.name.split(" ")[0]}</h2>
          <p>{provider.description || "This professional has not added a public introduction."}</p>
        </div>
        <aside className="sh-public-profile__aside">
          <h2>Experience</h2>
          <p className="sh-public-profile__experience">{provider.experience} {provider.experience === 1 ? "year" : "years"}</p>
          <h3>Skills</h3>
          <div className="sh-professional-card__tags">{provider.skills.length ? provider.skills.map((skill) => <span key={skill}>{skill}</span>) : <span>Skills not listed</span>}</div>
          {provider.serviceLocation && <><h3>Service area</h3><p>{provider.serviceLocation}</p></>}
          <p className="sh-public-profile__privacy">Contact details, identity documents and private address are not shown on public profiles.</p>
        </aside>
      </section>
    </main>
  );
}
