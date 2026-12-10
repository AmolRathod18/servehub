import { useEffect, useState } from "react";
import { ArrowLeft, BadgeCheck, BriefcaseBusiness, CheckCircle2, Clock3, FileCheck2, LoaderCircle, MapPin, Phone, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import StatusBadge from "../components/StatusBadge.jsx";
import PrivateFile from "../components/PrivateFile.jsx";

export default function AdminProviderDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [provider, setProvider] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [remarks, setRemarks] = useState("");
  const [featureBusy, setFeatureBusy] = useState(false);

  async function loadProvider() {
    try {
      const { data } = await api.get(`/admin/providers/${id}`);
      setProvider(data.provider);
      setRemarks("");
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setLoading(false); }
  }

  useEffect(() => { loadProvider(); }, [id]);

  async function decide(action) {
    if (action === "reject" && remarks.trim().length < 5) return toast.error("Add at least 5 characters explaining the rejection");
    setBusy(true);
    try {
      const { data } = await api.patch(`/admin/providers/${id}/${action}`, action === "reject" ? { remarks } : {});
      setProvider(data.provider);
      toast.success(action === "approve" ? "Application approved" : "Application rejected");
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  async function toggleFeatured() {
    setFeatureBusy(true);
    try {
      const { data } = await api.patch(`/admin/providers/${id}/feature`, { featured: !provider.isFeatured });
      setProvider(data.provider);
      toast.success(data.provider.isFeatured ? "Provider featured publicly" : "Provider removed from featured listings");
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setFeatureBusy(false); }
  }

  if (loading) return <div className="grid min-h-64 place-items-center text-slate-500"><LoaderCircle className="animate-spin" />Loading provider details…</div>;
  if (!provider) return <div className="card"><p className="font-bold">Provider not found</p><button className="btn-secondary mt-4" onClick={() => navigate("/admin/providers")}>Back to providers</button></div>;

  const user = provider.userId || {};
  const isPending = provider.applicationStatus === "Pending";
  return (
    <div>
      <Link to="/admin/providers" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-500 hover:text-brand"><ArrowLeft size={16} /> Back to providers</Link>
      <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div><p className="text-sm font-semibold text-brand">Application review</p><h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{user.name || "Provider profile"}</h1><p className="mt-1 text-sm text-slate-500">{user.email}</p></div>
        <StatusBadge status={provider.applicationStatus} />
      </div>
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="space-y-5">
          <section className="card">
            <div className="mb-5 flex items-center gap-2"><BriefcaseBusiness className="text-brand" size={19} /><h2 className="font-extrabold">Personal profile</h2></div>
            <div className="grid gap-5 sm:grid-cols-[110px_minmax(0,1fr)]">
              <div>{provider.profilePhoto ? <PrivateFile image url={`/admin/providers/${id}/files/${provider.profilePhoto.filename}`} name={`${user.name}'s profile photo`} /> : <div className="grid h-24 w-24 place-items-center rounded-2xl bg-slate-100 text-slate-300"><BadgeCheck size={30} /></div>}</div>
              <div className="grid gap-x-5 gap-y-4 sm:grid-cols-2">
                <Info label="Full name" value={user.name} /><Info label="Email" value={user.email} />
                <Info label="Phone" value={provider.phone} icon={Phone} /><Info label="Date of birth" value={provider.dateOfBirth ? new Date(provider.dateOfBirth).toLocaleDateString() : ""} />
                <Info label="Location" value={[provider.city, provider.state, provider.country].filter(Boolean).join(", ")} icon={MapPin} />
                <Info label="Address" value={provider.address} /><Info label="Service area" value={provider.serviceLocation} />
              </div>
            </div>
          </section>
          <section className="card">
            <div className="mb-5 flex items-center gap-2"><BadgeCheck className="text-brand" size={19} /><h2 className="font-extrabold">Professional information</h2></div>
            <div className="grid gap-4 sm:grid-cols-2"><Info label="Service categories" value={provider.serviceCategories?.join(", ")} /><Info label="Skills" value={provider.skills?.join(", ")} /><Info label="Years of experience" value={provider.experience ? `${provider.experience} years` : "Not provided"} /><Info label="Previous experience" value={provider.workExperience?.map((job) => [job.role, job.organization, job.years ? `${job.years} years` : ""].filter(Boolean).join(" · ")).join("; ")} /></div>
            <div className="mt-5 border-t border-slate-100 pt-4"><p className="text-xs font-bold uppercase tracking-wider text-slate-400">Professional description</p><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">{provider.description || "No description provided."}</p></div>
          </section>
          <section className="card">
            <div className="mb-5 flex items-center gap-2"><FileCheck2 className="text-brand" size={19} /><h2 className="font-extrabold">Identity documents</h2></div>
            {provider.documents?.length ? <div className="space-y-3">{provider.documents.map((document) => <div key={document.filename} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-100 p-4"><div><p className="text-sm font-bold">{document.originalName}</p><p className="mt-1 text-xs text-slate-400">{document.documentType === "certificate" ? "Relevant certificate" : `${document.documentType || "identity"} proof`} · {document.mimetype} · {(document.size / 1024 / 1024).toFixed(2)} MB · {new Date(document.uploadedAt).toLocaleDateString()}</p></div><PrivateFile url={`/admin/providers/${id}/files/${document.filename}`} name="Open document" /></div>)}</div> : <p className="text-sm text-slate-500">No verification documents were uploaded.</p>}
          </section>
        </div>
        <aside className="space-y-5 xl:sticky xl:top-24">
          <section className="card">
            <h2 className="font-extrabold">Review decision</h2>
            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between"><span className="text-slate-500">Submitted</span><span className="font-semibold">{provider.submittedAt ? new Date(provider.submittedAt).toLocaleString() : "Not submitted"}</span></div>
              {provider.reviewedAt && <div className="flex items-center justify-between"><span className="text-slate-500">Reviewed</span><span className="font-semibold">{new Date(provider.reviewedAt).toLocaleString()}</span></div>}
              {provider.reviewedBy && <div className="flex items-center justify-between"><span className="text-slate-500">Reviewer</span><span className="font-semibold">{provider.reviewedBy.name}</span></div>}
            </div>
            {provider.rejectionRemarks && <div className="mt-4 rounded-xl bg-rose-50 p-3 text-sm leading-6 text-rose-700"><strong>Previous remarks:</strong> {provider.rejectionRemarks}</div>}
            {isPending ? <div className="mt-5 space-y-3 border-t border-slate-100 pt-5">
              <button disabled={busy} onClick={() => decide("approve")} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-bold text-white hover:bg-emerald-700 disabled:opacity-60"><CheckCircle2 size={17} />{busy ? "Saving decision…" : "Approve application"}</button>
              <label className="form-label">Rejection remarks<textarea rows="4" maxLength="1000" className="form-input resize-y" value={remarks} onChange={(event) => setRemarks(event.target.value)} placeholder="Explain what needs to be corrected (at least 5 characters)." /></label>
              <button disabled={busy || remarks.trim().length < 5} onClick={() => decide("reject")} className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-white px-4 py-3 text-sm font-bold text-rose-700 hover:bg-rose-50 disabled:opacity-50"><XCircle size={17} />Reject with remarks</button>
            </div> : <div className="mt-5 flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs leading-5 text-slate-500"><Clock3 size={16} className="shrink-0" />Only pending applications can receive a new decision.</div>}
            {provider.applicationStatus === "Approved" && provider.publicListingEnabled && <button type="button" disabled={featureBusy} onClick={toggleFeatured} className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-bold text-amber-800 disabled:opacity-60"><Sparkles size={16} />{featureBusy ? "Saving…" : provider.isFeatured ? "Remove featured placement" : "Feature public profile"}</button>}
          </section>
          {provider.reviewHistory?.length > 0 && <section className="card">
            <h2 className="font-extrabold">Review history</h2>
            <ol className="mt-4 space-y-4">
              {[...provider.reviewHistory].reverse().map((entry, index) => (
                <li key={`${entry.reviewedAt}-${index}`} className="border-l-2 border-slate-200 pl-3">
                  <p className="text-sm font-bold">{entry.action}</p>
                  <p className="mt-1 text-xs text-slate-500">{entry.reviewedAt ? new Date(entry.reviewedAt).toLocaleString() : "Timestamp unavailable"} · {entry.reviewedBy?.name || "Administrator"}</p>
                  {entry.remarks && <p className="mt-2 text-xs leading-5 text-slate-600">{entry.remarks}</p>}
                </li>
              ))}
            </ol>
          </section>}
          <div className="flex gap-3 rounded-2xl border border-brand/10 bg-brand-light/60 p-4"><ShieldCheck size={18} className="mt-0.5 shrink-0 text-brand" /><p className="text-xs leading-5 text-slate-600">Identity documents are private. Review them only for this application and follow your organization’s data retention policy.</p></div>
        </aside>
      </div>
    </div>
  );
}

function Info({ label, value, icon: Icon }) {
  return <div><p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">{label}</p><p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-slate-700">{Icon && <Icon size={14} className="text-slate-400" />}{value || "Not provided"}</p></div>;
}
