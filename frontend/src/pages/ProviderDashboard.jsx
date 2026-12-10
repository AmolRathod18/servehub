import { useEffect, useMemo, useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { ArrowRight, BadgeCheck, CalendarDays, CheckCircle2, CircleAlert, Clock3, FileCheck2, LayoutDashboard, LoaderCircle, MapPin, RefreshCw, Save, Send, ShieldCheck, Upload, UserRound } from "lucide-react";
import toast from "react-hot-toast";
import { Link, useLocation, useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import PrivateFile from "../components/PrivateFile.jsx";
import "./ProviderDashboard.css";
import "./ProviderWorkspace.css";

const bookingStatusClasses = {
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
const profilePath = "/providers/me";
const documentTypes = [
  { value: "identity", label: "Identity proof" },
  { value: "address", label: "Address proof" },
  { value: "certificate", label: "Relevant certificate" }
];

const sections = [
    { id: "overview", label: "Overview", icon: LayoutDashboard },
    { id: "profile", label: "Personal information", icon: UserRound },
    { id: "professional", label: "Professional details", icon: BadgeCheck },
    { id: "documents", label: "Documents", icon: FileCheck2 },
    { id: "review", label: "Review & submit", icon: Send }
  ];

const applicationSteps = [
  { id: "profile", label: "Contact details and profile photo", fields: ["phone", "address", "city", "state", "country"], extras: [(p) => p.profilePhoto] },
  { id: "professional", label: "Services, skills and service area", fields: ["description", "serviceLocation"], extras: [(p) => p.serviceCategories?.length, (p) => p.skills?.length] },
  { id: "documents", label: "Identity proof", fields: [], extras: [(p) => p.documents?.some((document) => !document.documentType || document.documentType === "identity")] }
];

function getDisplayBookingStatus(booking, now) {
  if (booking.status === "Accepted" &&
      new Date(booking.startsAt) <= now &&
      new Date(booking.endsAt) > now) {
    return "In Progress";
  }
  return booking.status;
}

function formatBookingStart(booking) {
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: booking.timeZone
  }).format(new Date(booking.startsAt));
}

export default function ProviderDashboard() {
  const location = useLocation();
  const navigate = useNavigate();
  const panelRef = useRef(null);
  const { user } = useAuth();
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [profileAttempt, setProfileAttempt] = useState(0);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [categories, setCategories] = useState([]);
  const [listingBusy, setListingBusy] = useState(false);
  const activeSection = sections.find(({ id }) => location.hash === `#${id}`)?.id || "overview";
  function selectSection(id) {
    if (activeSection !== id) navigate({ search: location.search, hash: `#${id}` }, { preventScrollReset: true });
    else {
      panelRef.current?.focus({ preventScroll: true });
      panelRef.current?.scrollIntoView({ block: "start" });
    }
  }
  const [overview, setOverview] = useState({
    totalBookings: 0,
    pendingRequests: 0,
    upcomingBookings: [],
    completedServices: 0,
    recentBookings: []
  });
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState("");
  const [skillText, setSkillText] = useState("");
  const [documentType, setDocumentType] = useState("identity");
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm({
    defaultValues: { phone: "", dateOfBirth: "", address: "", country: "", city: "", state: "", serviceCategories: [], skills: [], experience: 0, description: "", serviceLocation: "", workExperience: [] }
  });
  const selectedCategories = watch("serviceCategories") || [];
  const availableCategories = [...new Set([...categories.map((category) => category.name), ...(provider?.serviceCategories || [])])];
  const canEdit = !provider || ["Draft", "Pending", "Approved", "Rejected"].includes(provider.applicationStatus);
  const canSubmit = provider && ["Draft", "Rejected"].includes(provider.applicationStatus);

  async function loadOverview() {
    setOverviewLoading(true);
    setOverviewError("");
    try {
      const limit = 50;
      const [allResponse, pendingResponse, completedResponse, autoConfirmedResponse] = await Promise.all([
        api.get("/providers/me/bookings", { params: { page: 1, limit } }),
        api.get("/providers/me/bookings", { params: { page: 1, limit: 1, status: "Pending" } }),
        api.get("/providers/me/bookings", { params: { page: 1, limit: 1, status: "Completed" } }),
        api.get("/providers/me/bookings", { params: { page: 1, limit: 1, status: "Auto Confirmed" } })
      ]);
      const firstPage = allResponse.data.bookings;
      const upcomingBookings = [];
      const now = new Date();
      const collectUpcoming = (items) => {
        for (const booking of items) {
          if (new Date(booking.startsAt) <= now) return false;
          if (["Pending", "Accepted"].includes(booking.status)) upcomingBookings.push(booking);
        }
        return true;
      };

      let hasMoreUpcoming = collectUpcoming(firstPage);
      let page = 2;
      while (hasMoreUpcoming && page <= allResponse.data.pagination.pages) {
        const { data } = await api.get("/providers/me/bookings", { params: { page, limit } });
        hasMoreUpcoming = collectUpcoming(data.bookings);
        page += 1;
      }

      setOverview({
        totalBookings: allResponse.data.pagination.total,
        pendingRequests: pendingResponse.data.pagination.total,
        upcomingBookings: upcomingBookings.sort((left, right) => new Date(left.startsAt) - new Date(right.startsAt)),
        completedServices: completedResponse.data.pagination.total + autoConfirmedResponse.data.pagination.total,
        recentBookings: [...firstPage].sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt)).slice(0, 5)
      });
    } catch (error) {
      const message = getErrorMessage(error);
      setOverviewError(message);
      toast.error(message);
    } finally {
      setOverviewLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.get("/public/categories", { signal })
      .then(({ data }) => { if (!signal.aborted) setCategories(data.categories); })
      .catch((error) => { if (!signal.aborted) toast.error(getErrorMessage(error)); });
    api.get(profilePath, { signal })
      .then(({ data }) => {
        if (signal.aborted) return;
        const current = data.provider;
        setProvider(current);
        setSkillText((current.skills || []).join(", "));
        reset({
          phone: current.phone || "", dateOfBirth: current.dateOfBirth ? new Date(current.dateOfBirth).toISOString().slice(0, 10) : "",
          address: current.address || "", country: current.country || "", city: current.city || "", state: current.state || "",
          serviceCategories: current.serviceCategories || [], skills: current.skills || [], experience: current.experience || 0,
          description: current.description || "", serviceLocation: current.serviceLocation || "",
          workExperience: current.workExperience || [],
          workOrganization: current.workExperience?.[0]?.organization || "",
          workRole: current.workExperience?.[0]?.role || "",
          workYears: current.workExperience?.[0]?.years ?? ""
        });
      })
      .catch(() => { if (!signal.aborted) setProvider(null); })
      .finally(() => { if (!signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reset, profileAttempt]);
  useEffect(() => { loadOverview(); }, []);
  const profileAvailable = Boolean(provider);
  useEffect(() => {
    if (!loading && profileAvailable && location.hash) {
      panelRef.current?.focus({ preventScroll: true });
      panelRef.current?.scrollIntoView({ block: "start" });
    }
  }, [location.hash, loading, profileAvailable]);

  async function updatePublicListing(enabled) {
    setListingBusy(true);
    try {
      const { data } = await api.patch("/providers/me/public-listing", { enabled });
      setProvider((current) => ({ ...current, publicListingEnabled: data.publicListingEnabled }));
      toast.success(enabled ? "Your approved profile can now appear in the public directory" : "Your profile is hidden from the public directory");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setListingBusy(false);
    }
  }

  const checklist = useMemo(() => provider ? applicationSteps.map(({ id, label, fields, extras }) => ({
    id,
    label,
    total: fields.length + extras.length,
    complete: fields.filter((field) => String(provider[field] || "").trim()).length + extras.filter((check) => check(provider)).length
  })) : [], [provider]);
  const completedItems = checklist.reduce((sum, step) => sum + step.complete, 0);
  const checklistTotal = checklist.reduce((sum, step) => sum + step.total, 0);
  const completion = checklistTotal ? Math.round((completedItems / checklistTotal) * 100) : 0;
  const nextSection = checklist.find((step) => step.complete !== step.total)?.id || "review";
  const hasIdentityProof = Boolean(checklist.find((step) => step.id === "documents")?.complete);

  async function saveProfile(values, quiet = false) {
    const payload = {
      ...values,
      dateOfBirth: values.dateOfBirth || null,
      experience: Number(values.experience) || 0,
      skills: skillText.split(",").map((skill) => skill.trim()).filter(Boolean),
      workExperience: values.workOrganization || values.workRole
        ? [{ organization: values.workOrganization || "", role: values.workRole || "", years: Number(values.workYears) || 0 }]
        : []
    };
    delete payload.workOrganization;
    delete payload.workRole;
    delete payload.workYears;
    const { data } = await api.put(profilePath, payload);
    setProvider((current) => ({ ...current, ...data.provider }));
    if (!quiet) {
      toast.success(["Pending", "Approved"].includes(provider.applicationStatus) ? "Profile updates saved" : "Profile saved as draft");
    }
    return data.provider;
  }

  async function onSave(values) {
    setSaving(true);
    try { await saveProfile(values); }
    catch (error) { toast.error(getErrorMessage(error)); }
    finally { setSaving(false); }
  }

  async function uploadFiles(event, field) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
    if (!allowed.includes(file.type)) return toast.error("Choose a JPEG, PNG, WebP, or PDF file");
    if (file.size > 5 * 1024 * 1024) return toast.error("File must be 5 MB or smaller");
    if (field === "profilePhoto" && !file.type.startsWith("image/")) return toast.error("Profile photo must be an image");
    const formData = new FormData();
    if (field === "documents") formData.append("documentType", documentType);
    formData.append(field, file);
    setUploading(true);
    try {
      const { data } = await api.post("/providers/upload", formData);
      setProvider((current) => ({ ...current, profilePhoto: data.profilePhoto, documents: data.documents }));
      toast.success("File uploaded securely");
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setUploading(false); }
  }

  async function submitApplication(values) {
    setSubmitting(true);
    try {
      await saveProfile(values, true);
      const { data } = await api.post("/providers/submit");
      setProvider(data.provider);
      toast.success("Application submitted for review");
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setSubmitting(false); }
  }

  if (loading) return <div className="provider-dashboard__loading"><LoaderCircle className="animate-spin" />Loading your profile…</div>;
  if (!provider) return <div className="provider-dashboard__load-error" role="alert">
    <p>We couldn’t load your provider profile.</p>
    <button className="btn-secondary mt-3" type="button" onClick={() => { setLoading(true); setProfileAttempt((n) => n + 1); }}><RefreshCw size={15} />Try again</button>
  </div>;

  return (
    <div className="provider-dashboard">
      <header className="provider-workspace__header">
        <div>
          <p className="provider-workspace__eyebrow">Provider workspace</p>
          <h1>Provider dashboard</h1>
          <p>Manage your application, booking requests, and weekly availability.</p>
        </div>
        <Link to="/provider/bookings" className="provider-workspace__bookings"><CalendarDays size={17} aria-hidden="true" /> My bookings <ArrowRight size={16} aria-hidden="true" /></Link>
      </header>

      <section className="provider-workspace__priority" aria-labelledby="provider-priority-title">
        <div className="provider-workspace__priority-copy">
          <div className="provider-workspace__priority-status"><ShieldCheck size={18} aria-hidden="true" /><span>Verification</span><StatusBadge status={provider.applicationStatus} /></div>
          <h2 id="provider-priority-title">{provider.applicationStatus === "Approved" ? "Your application is approved" : provider.applicationStatus === "Pending" ? "Your application is under review" : provider.applicationStatus === "Rejected" ? "Updates requested" : "Get your profile ready for review"}</h2>
          <p>{provider.applicationStatus === "Approved"
            ? (provider.publicListingEnabled ? "Your profile is listed in the public directory." : "Your profile is hidden from the public directory until you turn on listing.")
            : provider.applicationStatus === "Pending" ? "You can still edit your profile while our review team checks it."
            : provider.applicationStatus === "Rejected" ? provider.rejectionRemarks || "Check your details and resubmit your application for review."
            : "Add your details, choose the services you offer, and upload your identity proof."}</p>
        </div>
        {provider.applicationStatus === "Approved" ? (
          <Link className="provider-workspace__next" to="/provider/bookings#availability">Manage availability <ArrowRight size={16} aria-hidden="true" /></Link>
        ) : (
          <button className="provider-workspace__next" type="button" onClick={() => selectSection(canSubmit ? nextSection : "review")}>
            {provider.applicationStatus === "Pending" ? "View application" : nextSection === "review" ? "Review application" : "Continue application"} <ArrowRight size={16} aria-hidden="true" />
          </button>
        )}
      </section>

      <div className="provider-dashboard__workspace grid items-start gap-5 lg:grid-cols-[190px_minmax(0,1fr)]">
        <nav className="provider-dashboard__tabs card provider-workspace__tabs" aria-label="Provider dashboard sections">
          {sections.map(({ id, label, icon: Icon }) => <button key={id} type="button" onClick={() => selectSection(id)} aria-pressed={activeSection === id} className={`provider-dashboard__tab flex min-w-0 items-center gap-2.5 rounded-xl px-3 py-3 text-left text-xs font-semibold transition lg:w-full lg:text-sm ${activeSection === id ? "provider-dashboard__tab--active bg-brand-light text-brand" : "text-slate-500 hover:bg-slate-50"}`}><Icon size={17} aria-hidden="true" />{label}</button>)}
        </nav>

        <section className="provider-dashboard__panel provider-workspace__panel card" ref={panelRef} tabIndex={-1} aria-label={sections.find((item) => item.id === activeSection)?.label}>
          {activeSection === "overview" && <>
            <header className="provider-dashboard__panel-heading mb-5">
              <h2 className="text-lg font-extrabold">Overview</h2>
              <p className="mt-1 text-sm text-slate-500">A quick view of your booking activity and provider profile.</p>
            </header>
            <div className="provider-dashboard__kpis">
              {[
                { label: "Total bookings", value: overview.totalBookings, icon: CalendarDays, tone: "mint" },
                { label: "Pending requests", value: overview.pendingRequests, icon: Clock3, tone: "amber" },
                { label: "Upcoming services", value: overview.upcomingBookings.length, icon: MapPin, tone: "blue" },
                { label: "Completed services", value: overview.completedServices, icon: CheckCircle2, tone: "green" }
              ].map(({ label, value, icon: Icon, tone }) => (
                <article className={`provider-dashboard__kpi provider-dashboard__kpi--${tone}`} key={label}>
                  <span><Icon size={18} /></span>
                  <strong>{overviewLoading || overviewError ? "—" : value.toLocaleString()}</strong>
                  <p>{label}</p>
                </article>
              ))}
            </div>

            <div className="provider-dashboard__overview-grid">
              <div className="provider-dashboard__overview-main">
                <section className="provider-dashboard__surface">
                  <div className="provider-dashboard__surface-heading">
                    <div><h3>Upcoming appointments</h3><p>Your next scheduled services.</p></div>
                    <Link to="/provider/bookings">All bookings <ArrowRight size={15} /></Link>
                  </div>
                  {overviewLoading ? <p className="provider-dashboard__inline-state"><LoaderCircle className="animate-spin" size={16} />Loading appointment data…</p>
                    : overviewError ? <div className="provider-dashboard__error"><p>{overviewError}</p><button type="button" onClick={loadOverview}><RefreshCw size={14} />Try again</button></div>
                      : overview.upcomingBookings.length ? <div className="provider-dashboard__appointment-list">
                        {overview.upcomingBookings.slice(0, 4).map((booking) => (
                          <article className="provider-dashboard__appointment" key={booking.id}>
                            <span className="provider-dashboard__appointment-date"><CalendarDays size={16} />{formatBookingStart(booking)}</span>
                            <div className="provider-dashboard__appointment-details">
                              <strong>{booking.serviceName}</strong>
                              <span>{booking.customer.name} <span aria-hidden="true">·</span> {booking.categoryName}</span>
                            </div>
                            <span className={`provider-dashboard__booking-status provider-dashboard__booking-status--${bookingStatusClasses[getDisplayBookingStatus(booking, new Date())] || "closed"}`}>{getDisplayBookingStatus(booking, new Date())}</span>
                          </article>
                        ))}
                      </div> : <div className="provider-dashboard__empty"><CalendarDays size={18} /><p>No upcoming appointments</p><span>New bookings will appear here once customers request your services.</span></div>}
                </section>

                <section className="provider-dashboard__surface">
                  <div className="provider-dashboard__surface-heading">
                    <div><h3>Recent booking activity</h3><p>Latest booking requests and status updates.</p></div>
                    <Link to="/provider/bookings">View all <ArrowRight size={15} /></Link>
                  </div>
                  {overviewLoading ? <p className="provider-dashboard__inline-state"><LoaderCircle className="animate-spin" size={16} />Loading recent activity…</p>
                    : overviewError ? <p className="provider-dashboard__empty-copy">Booking activity is temporarily unavailable.</p>
                      : overview.recentBookings.length ? <div className="provider-dashboard__activity-list">
                        {overview.recentBookings.slice(0, 4).map((booking) => {
                          const displayStatus = getDisplayBookingStatus(booking, new Date());
                          return <Link className="provider-dashboard__activity" to="/provider/bookings" key={booking.id}>
                            <span className="provider-dashboard__activity-icon"><CalendarDays size={15} /></span>
                            <span className="provider-dashboard__activity-details"><strong>{booking.serviceName}</strong><small>{booking.customer.name} · {formatBookingStart(booking)}</small></span>
                            <span className={`provider-dashboard__booking-status provider-dashboard__booking-status--${bookingStatusClasses[displayStatus] || "closed"}`}>{displayStatus}</span>
                          </Link>;
                        })}
                      </div> : <div className="provider-dashboard__empty"><CalendarDays size={18} /><p>No booking activity yet</p><span>Your booking requests and updates will appear here.</span></div>}
                </section>
              </div>

              <aside className="provider-dashboard__overview-side">
                <section className="provider-dashboard__surface provider-dashboard__profile-progress">
                  <div className="provider-dashboard__surface-heading">
                    <div><h3>Application checklist</h3><p>See what’s saved and what’s missing.</p></div>
                    <strong>{completion}%</strong>
                  </div>
                  <div className="provider-dashboard__progress-track" role="progressbar" aria-label="Application checklist completion" aria-valuenow={completion}><span style={{ width: `${completion}%` }} /></div>
                  <p className="provider-workspace__check-summary">{completedItems} of {checklistTotal} saved requirements complete</p>
                  <ul className="provider-workspace__checklist">
                    {checklist.map((step) => <li key={step.id}>
                      <button type="button" onClick={() => selectSection(step.id)}>
                        {step.complete === step.total ? <CheckCircle2 size={15} aria-hidden="true" /> : <CircleAlert size={15} aria-hidden="true" />}
                        <span>{step.label}<small>{step.complete === step.total ? "Complete" : `${step.total - step.complete} remaining`}</small></span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </li>)}
                  </ul>
                </section>

                <section className="provider-dashboard__surface">
                  <div className="provider-dashboard__surface-heading"><div><h3>Verification & listing</h3><p>Profile visibility at a glance.</p></div></div>
                  <div className="provider-dashboard__verification">
                    <span className="provider-dashboard__verification-icon"><ShieldCheck size={17} /></span>
                    <div><strong>Application</strong><StatusBadge status={provider.applicationStatus} /></div>
                  </div>
                  {provider.applicationStatus === "Approved" ? <label className="provider-dashboard__listing-toggle">
                    <span><strong>Public directory</strong><small>{listingBusy ? "Saving visibility…" : provider.publicListingEnabled ? "Listed in the public directory." : "Hidden from the public directory."}</small></span>
                    <input type="checkbox" className="h-4 w-4 accent-brand" checked={Boolean(provider.publicListingEnabled)} disabled={listingBusy} onChange={(event) => updatePublicListing(event.target.checked)} />
                  </label> : <p className="provider-dashboard__listing-message">{provider.applicationStatus === "Pending" ? "Your listing option will be available after approval." : "Complete and submit your profile to become eligible for approval."}</p>}
                  {provider.submittedAt && <p className="provider-dashboard__submitted-date">Submitted {new Date(provider.submittedAt).toLocaleDateString()}</p>}
                </section>

                <section className="provider-dashboard__surface provider-dashboard__attention">
                  <span className="provider-dashboard__attention-icon"><Clock3 size={17} /></span>
                  <div>
                    <h3>Needs your attention</h3>
                    {overviewLoading ? <p>Checking pending requests…</p> : <>
                      {overviewError ? <p>Booking requests could not be loaded.</p> : overview.pendingRequests > 0 && <p>{overview.pendingRequests} booking request{overview.pendingRequests === 1 ? "" : "s"} waiting for your response.</p>}
                      {canSubmit && <button type="button" className="provider-dashboard__text-action" onClick={() => selectSection("review")}>Complete your application <ArrowRight size={15} /></button>}
                      {!overviewError && !overview.pendingRequests && !canSubmit && <p>You’re all caught up on booking requests.</p>}
                    </>}
                  </div>
                  {overview.pendingRequests > 0 && <Link to="/provider/bookings" aria-label="Review booking requests"><ArrowRight size={16} /></Link>}
                </section>

                <Link className="provider-dashboard__availability-link" to="/provider/bookings#availability"><Clock3 size={17} /><span><strong>Manage availability</strong><small>Update weekly service hours</small></span><ArrowRight size={16} /></Link>
              </aside>
            </div>
          </>}

          {activeSection === "profile" && <>
            <div className="provider-dashboard__panel-heading mb-6"><h2 className="text-lg font-extrabold">Personal information</h2><p className="mt-1 text-sm text-slate-500">Update your contact details, location, and professional information.</p></div>
            <form onSubmit={handleSubmit(onSave)} className="space-y-5">
              {provider.applicationStatus === "Approved" && <div className="provider-dashboard__approved-edit-note"><ShieldCheck size={17} /><span>Your approval stays active when you save changes. Public details only appear if you’ve turned on directory listing.</span></div>}
              <div className="provider-dashboard__photo-card">
                <div className="provider-dashboard__photo-frame">
                  {provider.profilePhoto
                    ? <PrivateFile image url={`/providers/files/${provider.profilePhoto.filename}`} name="Profile photo" />
                    : <span className="provider-dashboard__photo-placeholder"><UserRound size={31} /></span>}
                </div>
                <div className="provider-dashboard__photo-content">
                  <div className="provider-dashboard__photo-heading">
                    <div><p>Profile photo</p><h3>{user?.name || "Your provider profile"}</h3>{user?.email && <span>{user.email}</span>}</div>
                    {provider.profilePhoto && <span className="provider-dashboard__photo-status"><CheckCircle2 size={14} />Photo uploaded</span>}
                  </div>
                  <p className="provider-dashboard__photo-description">Use a clear, recent photo so customers can recognize you. Choose a JPEG, PNG, or WebP image up to 5 MB.</p>
                  {canEdit
                    ? <label className="provider-dashboard__photo-button btn-secondary">{uploading ? "Uploading…" : provider.profilePhoto ? "Change photo" : "Upload profile photo"}<Upload size={15} /><input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(event) => uploadFiles(event, "profilePhoto")} /></label>
                    : <p className="provider-dashboard__photo-readonly">Profile photos are unavailable for this application status.</p>}
                </div>
              </div>
              <div className="provider-dashboard__form-grid grid gap-4 sm:grid-cols-2">
                <label className="form-label">Phone number<input disabled={!canEdit} className="form-input" placeholder="+91 98765 43210" {...register("phone", { maxLength: { value: 30, message: "Phone number is too long" } })} />{errors.phone && <span className="text-xs text-rose-600">{errors.phone.message}</span>}</label>
                <label className="form-label">Date of birth <span className="font-normal text-slate-400">(optional)</span><input disabled={!canEdit} type="date" className="form-input" {...register("dateOfBirth")} /></label>
                <label className="form-label">City<input disabled={!canEdit} className="form-input" placeholder="Your city" {...register("city")} /></label>
                <label className="form-label sm:col-span-2">Street address<textarea disabled={!canEdit} rows="2" className="form-input resize-y" placeholder="House number, street, area" {...register("address")} /></label>
                <label className="form-label">State<input disabled={!canEdit} className="form-input" placeholder="Your state" {...register("state")} /></label>
                <label className="form-label">Country<input disabled={!canEdit} className="form-input" placeholder="Your country" {...register("country")} /></label>
              </div>
              {canEdit && <button className="btn-primary" disabled={saving}><Save size={16} />{saving ? "Saving…" : "Save personal information"}</button>}
            </form>
          </>}

          {activeSection === "professional" && <>
            <div className="provider-dashboard__panel-heading mb-6"><h2 className="text-lg font-extrabold">Professional details</h2><p className="mt-1 text-sm text-slate-500">Help the review team understand your services and experience.</p></div>
            <form onSubmit={handleSubmit(onSave)} className="space-y-5">
              <div><span className="form-label">Service categories</span><div className="provider-dashboard__categories mt-3 grid gap-2 sm:grid-cols-2">{availableCategories.map((category) => <label key={category} className={`provider-dashboard__category flex items-center gap-3 rounded-xl border p-3 text-sm font-medium transition ${selectedCategories.includes(category) ? "provider-dashboard__category--selected border-brand/30 bg-brand-light/60 text-brand" : "border-slate-100 text-slate-600"} ${!canEdit ? "opacity-70" : "cursor-pointer hover:border-slate-300"}`}><input type="checkbox" className="h-4 w-4 accent-brand" value={category} disabled={!canEdit} checked={selectedCategories.includes(category)} onChange={(event) => setValue("serviceCategories", event.target.checked ? [...selectedCategories, category] : selectedCategories.filter((item) => item !== category), { shouldDirty: true })} />{category}</label>)}</div></div>
              <label className="form-label">Skills <span className="font-normal text-slate-400">(separate with commas)</span><input disabled={!canEdit} className="form-input" value={skillText} onChange={(event) => setSkillText(event.target.value)} placeholder="e.g. Deep cleaning, appliance installation" /></label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="form-label">Years of experience<input disabled={!canEdit} type="number" min="0" max="80" className="form-input" {...register("experience", { valueAsNumber: true, min: 0, max: 80 })} /></label>
                <label className="form-label">Service location<input disabled={!canEdit} className="form-input" placeholder="Areas or postal codes you serve" {...register("serviceLocation")} /></label>
              </div>
              <div className="provider-dashboard__experience rounded-2xl bg-slate-50 p-4"><p className="text-sm font-bold">Previous work experience <span className="font-normal text-slate-400">(optional)</span></p><div className="mt-3 grid gap-3 sm:grid-cols-3"><input disabled={!canEdit} className="form-input mt-0" placeholder="Company / client" {...register("workOrganization")} /><input disabled={!canEdit} className="form-input mt-0" placeholder="Role" {...register("workRole")} /><input disabled={!canEdit} type="number" min="0" className="form-input mt-0" placeholder="Years" {...register("workYears")} /></div></div>
              <label className="form-label">Professional description<textarea disabled={!canEdit} rows="5" maxLength="1500" className="form-input resize-y" placeholder="Describe your experience, approach, and what makes your service stand out." {...register("description", { maxLength: { value: 1500, message: "Maximum 1,500 characters" } })} />{errors.description && <span className="text-xs text-rose-600">{errors.description.message}</span>}</label>
              {canEdit && <button className="btn-primary" disabled={saving}><Save size={16} />{saving ? "Saving…" : "Save professional details"}</button>}
            </form>
          </>}

          {activeSection === "documents" && <>
            <div className="provider-dashboard__panel-heading mb-6"><h2 className="text-lg font-extrabold">Verification documents</h2><p className="mt-1 text-sm text-slate-500">Upload a government-issued identity document. Files are private and available only to authorized reviewers.</p></div>
            {canEdit && <div className="provider-dashboard__document-drop mb-5 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 p-5 transition hover:border-brand/40 hover:bg-brand-light/30">
              <label className="form-label">Document type
                <select className="form-input" value={documentType} onChange={(event) => setDocumentType(event.target.value)} disabled={uploading}>
                  {documentTypes.map((type) => <option key={type.value} value={type.value}>{type.label}</option>)}
                </select>
              </label>
              <label className={`mt-4 flex min-h-24 cursor-pointer flex-col items-center justify-center text-center ${uploading ? "pointer-events-none opacity-60" : ""}`}><span className="mb-2 grid h-10 w-10 place-items-center rounded-xl bg-white text-brand shadow-sm"><Upload size={18} /></span><span className="text-sm font-bold">{uploading ? "Uploading securely…" : `Choose ${documentTypes.find((type) => type.value === documentType)?.label.toLowerCase()}`}</span><span className="mt-1 text-xs text-slate-400">PDF, JPEG, PNG, or WebP · up to 5 MB (4 files maximum)</span><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(event) => uploadFiles(event, "documents")} /></label>
            </div>}
            {provider.documents?.length ? <div className="space-y-3">{provider.documents.map((document) => <div key={document.filename} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-brand"><FileCheck2 size={18} /></span><div><p className="max-w-[220px] truncate text-sm font-bold">{document.originalName}</p><p className="mt-1 text-xs text-slate-400">{documentTypes.find((type) => type.value === document.documentType)?.label || "Identity proof"} · {(document.size / 1024 / 1024).toFixed(2)} MB · Added {new Date(document.uploadedAt).toLocaleDateString()}</p></div></div><PrivateFile url={`/providers/files/${document.filename}`} name="View document" /></div>)}</div> : <div className="rounded-xl bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">No verification documents uploaded yet.</div>}
          </>}

          {activeSection === "review" && <>
            <div className="provider-dashboard__panel-heading mb-6"><h2 className="text-lg font-extrabold">Review & submit</h2><p className="mt-1 text-sm text-slate-500">See the details saved on your application.</p></div>
            <div className="provider-dashboard__review-note mb-5 rounded-2xl border border-slate-100 bg-slate-50 p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 shrink-0 text-brand" size={19} /><div><p className="text-sm font-bold">{provider.applicationStatus === "Pending" ? "Application under review" : provider.applicationStatus === "Approved" ? "Application approved" : "Before you submit"}</p><p className="mt-1 text-xs leading-5 text-slate-500">{provider.applicationStatus === "Pending" ? "You can update your profile while the application is pending. The review team will see your latest saved details." : provider.applicationStatus === "Approved" ? "There’s nothing to resubmit. Update your profile or directory visibility when needed." : "Check the requirements below before sending your application to the review team."}</p></div></div></div>
            <dl className="grid gap-3 sm:grid-cols-2">{[
              ["Contact", provider.phone && provider.city ? `${provider.phone} · ${provider.city}` : "Add phone and city"],
              ["Services", provider.serviceCategories?.length ? provider.serviceCategories.join(", ") : "Select service categories"],
              ["Skills", provider.skills?.length ? provider.skills.join(", ") : "Add your skills"],
              ["Documents", hasIdentityProof ? "Identity proof uploaded" : "Add an identity proof document"],
              ["Profile photo", provider.profilePhoto ? "Uploaded" : "Missing"],
              ["Location", provider.serviceLocation || "Add service area"]
            ].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-100 bg-white p-3.5"><dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</dt><dd className="mt-1.5 text-sm font-semibold text-slate-700">{value}</dd></div>)}</dl>
            {canSubmit && completion < 100 && <p className="provider-workspace__check-summary">Your saved checklist has {checklistTotal - completedItems} remaining. <button type="button" className="provider-dashboard__text-action" onClick={() => selectSection(nextSection)}>Go to the next section <ArrowRight size={15} aria-hidden="true" /></button></p>}
            {canSubmit && <form onSubmit={handleSubmit(submitApplication)} className="mt-6 border-t border-slate-100 pt-5"><button disabled={submitting} className="btn-primary">{submitting ? "Submitting…" : <><Send size={16} />Submit application</>}</button><p className="mt-2 text-xs text-slate-400">You can save a draft from the other sections at any time.</p></form>}
            {provider.applicationStatus === "Pending" && <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">Your application is already with our review team. You can continue saving profile updates while it is pending.</p>}
          </>}
        </section>
      </div>
    </div>
  );
}
