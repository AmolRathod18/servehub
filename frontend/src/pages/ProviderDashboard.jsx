import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { BadgeCheck, Check, ChevronRight, CircleAlert, Clock3, FileCheck2, LoaderCircle, Save, Send, ShieldCheck, Upload, UserRound, X } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import StatusBadge from "../components/StatusBadge.jsx";
import PrivateFile from "../components/PrivateFile.jsx";
import "./ProviderDashboard.css";

const categories = ["Cleaning", "Plumbing", "Electrical", "Beauty & Wellness", "Appliance Repair", "Painting", "Carpentry", "Pest Control", "Moving"];
const profilePath = "/providers/me";

export default function ProviderDashboard() {
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [activeSection, setActiveSection] = useState("profile");
  const [skillText, setSkillText] = useState("");
  const { register, handleSubmit, reset, watch, setValue, formState: { errors } } = useForm({
    defaultValues: { phone: "", address: "", city: "", state: "", serviceCategories: [], skills: [], experience: 0, description: "", serviceLocation: "", workExperience: [] }
  });
  const selectedCategories = watch("serviceCategories") || [];
  const canEdit = !provider || ["Draft", "Rejected"].includes(provider.applicationStatus);

  useEffect(() => {
    api.get(profilePath)
      .then(({ data }) => {
        const current = data.provider;
        setProvider(current);
        setSkillText((current.skills || []).join(", "));
        reset({
          phone: current.phone || "", address: current.address || "", city: current.city || "", state: current.state || "",
          serviceCategories: current.serviceCategories || [], skills: current.skills || [], experience: current.experience || 0,
          description: current.description || "", serviceLocation: current.serviceLocation || "",
          workExperience: current.workExperience || [],
          workOrganization: current.workExperience?.[0]?.organization || "",
          workRole: current.workExperience?.[0]?.role || "",
          workYears: current.workExperience?.[0]?.years ?? ""
        });
      })
      .catch((error) => toast.error(getErrorMessage(error)))
      .finally(() => setLoading(false));
  }, [reset]);

  const completion = useMemo(() => {
    if (!provider) return 0;
    const checks = [
      provider.phone, provider.address, provider.city, provider.state, provider.description, provider.serviceLocation,
      provider.serviceCategories?.length, provider.skills?.length, provider.profilePhoto, provider.documents?.length
    ];
    return Math.round((checks.filter(Boolean).length / checks.length) * 100);
  }, [provider]);

  async function saveProfile(values, quiet = false) {
    const payload = {
      ...values,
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
    if (!quiet) toast.success("Profile saved as draft");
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
  if (!provider) return <div className="provider-dashboard__load-error">We couldn’t load your provider profile. Refresh to try again.</div>;

  const nav = [
    { id: "profile", label: "Personal information", icon: UserRound },
    { id: "professional", label: "Professional details", icon: BadgeCheck },
    { id: "documents", label: "Documents", icon: FileCheck2 },
    { id: "review", label: "Review & submit", icon: Send }
  ];

  return (
    <div className="provider-dashboard">
      <div className="provider-dashboard__heading mb-7 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div><p className="provider-dashboard__eyebrow text-sm font-semibold text-brand">Provider workspace</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">My application</h1><p className="mt-2 text-sm text-slate-500">Keep your professional profile up to date and track your verification.</p></div>
        <div className="provider-dashboard__status-card flex items-center gap-3 rounded-2xl border border-slate-100 bg-white px-4 py-3 shadow-card"><span className="provider-dashboard__status-icon grid h-10 w-10 place-items-center rounded-xl bg-brand-light text-brand"><ShieldCheck size={20} /></span><div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Application status</p><div className="mt-1"><StatusBadge status={provider.applicationStatus} /></div></div></div>
      </div>

      {provider.applicationStatus === "Rejected" && <div className="provider-dashboard__notice provider-dashboard__notice--rejected mb-5 flex gap-3 rounded-2xl border border-rose-100 bg-rose-50 p-4"><CircleAlert className="mt-0.5 shrink-0 text-rose-600" size={19} /><div><p className="font-bold text-rose-800">Updates requested</p><p className="mt-1 text-sm leading-6 text-rose-700">{provider.rejectionRemarks || "Please update your application and resubmit it for review."}</p></div></div>}
      {provider.applicationStatus === "Pending" && <div className="provider-dashboard__notice provider-dashboard__notice--pending mb-5 flex gap-3 rounded-2xl border border-amber-100 bg-amber-50 p-4"><Clock3 className="mt-0.5 shrink-0 text-amber-700" size={19} /><div><p className="font-bold text-amber-900">Your application is under review</p><p className="mt-1 text-sm leading-6 text-amber-800">Your profile is locked while our team reviews it. We’ll show the outcome here.</p></div></div>}
      {provider.applicationStatus === "Approved" && <div className="provider-dashboard__notice provider-dashboard__notice--approved mb-5 flex gap-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4"><BadgeCheck className="mt-0.5 shrink-0 text-emerald-700" size={19} /><div><p className="font-bold text-emerald-900">You’re verified</p><p className="mt-1 text-sm text-emerald-800">Your application was approved. Your profile is available here for reference.</p></div></div>}

      <div className="provider-dashboard__overview mb-6 grid gap-4 md:grid-cols-[1fr_260px]">
        <div className="provider-dashboard__completion-card card">
          <div className="flex items-center justify-between"><div><p className="text-sm font-bold">Profile completion</p><p className="mt-1 text-xs text-slate-500">Complete every section before submitting.</p></div><span className="provider-dashboard__completion-value text-2xl font-extrabold text-brand">{completion}%</span></div>
          <div className="mt-4 h-2 rounded-full bg-slate-100"><div className="h-full rounded-full bg-brand transition-all" style={{ width: `${completion}%` }} /></div>
          <div className="provider-dashboard__completion-steps mt-4 flex flex-wrap gap-2">{["Personal", "Professional", "Documents"].map((item, index) => <span key={item} className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold ${completion > index * 30 ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}><Check size={13} />{item}</span>)}</div>
        </div>
        <div className="provider-dashboard__submitted card flex items-center justify-between md:block"><div><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Submitted</p><p className="mt-2 text-sm font-semibold">{provider.submittedAt ? new Date(provider.submittedAt).toLocaleDateString() : "Not submitted yet"}</p></div><ChevronRight className="text-slate-300 md:hidden" /></div>
      </div>

      <div className="provider-dashboard__workspace grid items-start gap-5 lg:grid-cols-[230px_1fr]">
        <nav className="provider-dashboard__tabs card flex gap-1 overflow-x-auto p-2 lg:sticky lg:top-24 lg:block lg:space-y-1" aria-label="Application sections">
          {nav.map(({ id, label, icon: Icon }) => <button key={id} onClick={() => setActiveSection(id)} aria-current={activeSection === id ? "step" : undefined} className={`provider-dashboard__tab flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-3 text-left text-xs font-semibold transition lg:w-full lg:text-sm ${activeSection === id ? "provider-dashboard__tab--active bg-brand-light text-brand" : "text-slate-500 hover:bg-slate-50"}`}><Icon size={17} />{label}</button>)}
        </nav>

        <section className="provider-dashboard__panel card">
          {activeSection === "profile" && <>
            <div className="provider-dashboard__panel-heading mb-6"><h2 className="text-lg font-extrabold">Personal information</h2><p className="mt-1 text-sm text-slate-500">Basic contact details so we know how to reach you.</p></div>
            <form onSubmit={handleSubmit(onSave)} className="space-y-5">
              <div className="provider-dashboard__form-grid grid gap-4 sm:grid-cols-2">
                <label className="form-label">Phone number<input disabled={!canEdit} className="form-input" placeholder="+91 98765 43210" {...register("phone", { maxLength: { value: 30, message: "Phone number is too long" } })} />{errors.phone && <span className="text-xs text-rose-600">{errors.phone.message}</span>}</label>
                <label className="form-label">City<input disabled={!canEdit} className="form-input" placeholder="Your city" {...register("city")} /></label>
                <label className="form-label sm:col-span-2">Street address<textarea disabled={!canEdit} rows="2" className="form-input resize-y" placeholder="House number, street, area" {...register("address")} /></label>
                <label className="form-label">State<input disabled={!canEdit} className="form-input" placeholder="Your state" {...register("state")} /></label>
              </div>
              <div className="provider-dashboard__photo-upload flex flex-col gap-4 rounded-2xl bg-slate-50 p-4 sm:flex-row sm:items-center">
                <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-slate-200 bg-white">{provider.profilePhoto ? <PrivateFile image url={`/providers/files/${provider.profilePhoto.filename}`} name="Profile photo" /> : <UserRound className="text-slate-300" />}</div>
                <div className="flex-1"><p className="text-sm font-bold">Profile photo</p><p className="mt-1 text-xs leading-5 text-slate-500">Use a clear JPEG, PNG, or WebP image. Maximum 5 MB.</p>{canEdit && <label className="btn-secondary mt-3 w-fit cursor-pointer px-3 py-2 text-xs">{uploading ? "Uploading…" : "Upload photo"}<input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(event) => uploadFiles(event, "profilePhoto")} /></label>}</div>
              </div>
              {canEdit && <button className="btn-primary" disabled={saving}><Save size={16} />{saving ? "Saving…" : "Save personal information"}</button>}
            </form>
          </>}

          {activeSection === "professional" && <>
            <div className="provider-dashboard__panel-heading mb-6"><h2 className="text-lg font-extrabold">Professional details</h2><p className="mt-1 text-sm text-slate-500">Help the review team understand your services and experience.</p></div>
            <form onSubmit={handleSubmit(onSave)} className="space-y-5">
              <div><span className="form-label">Service categories</span><div className="provider-dashboard__categories mt-3 grid gap-2 sm:grid-cols-2">{categories.map((category) => <label key={category} className={`provider-dashboard__category flex items-center gap-3 rounded-xl border p-3 text-sm font-medium transition ${selectedCategories.includes(category) ? "provider-dashboard__category--selected border-brand/30 bg-brand-light/60 text-brand" : "border-slate-100 text-slate-600"} ${!canEdit ? "opacity-70" : "cursor-pointer hover:border-slate-300"}`}><input type="checkbox" className="h-4 w-4 accent-brand" value={category} disabled={!canEdit} checked={selectedCategories.includes(category)} onChange={(event) => setValue("serviceCategories", event.target.checked ? [...selectedCategories, category] : selectedCategories.filter((item) => item !== category), { shouldDirty: true })} />{category}</label>)}</div></div>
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
            {canEdit && <label className={`provider-dashboard__document-drop mb-5 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50 px-5 text-center transition hover:border-brand/40 hover:bg-brand-light/30 ${uploading ? "pointer-events-none opacity-60" : ""}`}><span className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-white text-brand shadow-sm"><Upload size={20} /></span><span className="text-sm font-bold">{uploading ? "Uploading securely…" : "Choose an identity document"}</span><span className="mt-1 text-xs text-slate-400">PDF, JPEG, PNG, or WebP · up to 5 MB</span><input type="file" accept="application/pdf,image/jpeg,image/png,image/webp" className="sr-only" disabled={uploading} onChange={(event) => uploadFiles(event, "documents")} /></label>}
            {provider.documents?.length ? <div className="space-y-3">{provider.documents.map((document) => <div key={document.filename} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-slate-50 text-brand"><FileCheck2 size={18} /></span><div><p className="max-w-[220px] truncate text-sm font-bold">{document.originalName}</p><p className="mt-1 text-xs text-slate-400">{(document.size / 1024 / 1024).toFixed(2)} MB · Added {new Date(document.uploadedAt).toLocaleDateString()}</p></div></div><PrivateFile url={`/providers/files/${document.filename}`} name="View document" /></div>)}</div> : <div className="rounded-xl bg-slate-50 px-4 py-5 text-center text-sm text-slate-500">No identity documents uploaded yet.</div>}
          </>}

          {activeSection === "review" && <>
            <div className="provider-dashboard__panel-heading mb-6"><h2 className="text-lg font-extrabold">Review & submit</h2><p className="mt-1 text-sm text-slate-500">Check your details before sending your application for verification.</p></div>
            <div className="provider-dashboard__review-note mb-5 rounded-2xl border border-slate-100 bg-slate-50 p-4"><div className="flex items-start gap-3"><ShieldCheck className="mt-0.5 shrink-0 text-brand" size={19} /><div><p className="text-sm font-bold">Ready for review?</p><p className="mt-1 text-xs leading-5 text-slate-500">Once submitted, your profile is locked until a decision is made. Make sure your information and documents are accurate.</p></div></div></div>
            <dl className="grid gap-3 sm:grid-cols-2">{[
              ["Contact", provider.phone && provider.city ? `${provider.phone} · ${provider.city}` : "Add phone and city"],
              ["Services", provider.serviceCategories?.length ? provider.serviceCategories.join(", ") : "Select service categories"],
              ["Skills", provider.skills?.length ? provider.skills.join(", ") : "Add your skills"],
              ["Documents", `${provider.documents?.length || 0} identity document(s)`],
              ["Profile photo", provider.profilePhoto ? "Uploaded" : "Missing"],
              ["Location", provider.serviceLocation || "Add service area"]
            ].map(([label, value]) => <div key={label} className="rounded-xl border border-slate-100 bg-white p-3.5"><dt className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</dt><dd className="mt-1.5 text-sm font-semibold text-slate-700">{value}</dd></div>)}</dl>
            {canEdit && <form onSubmit={handleSubmit(submitApplication)} className="mt-6 border-t border-slate-100 pt-5"><button disabled={submitting || provider.applicationStatus === "Pending"} className="btn-primary">{submitting ? "Submitting…" : <><Send size={16} />Submit application</>}</button><p className="mt-2 text-xs text-slate-400">You can save a draft from the other sections at any time.</p></form>}
            {provider.applicationStatus === "Pending" && <p className="mt-5 rounded-xl bg-amber-50 p-4 text-sm font-semibold text-amber-800">Your application is already with our review team.</p>}
          </>}
        </section>
      </div>
    </div>
  );
}
