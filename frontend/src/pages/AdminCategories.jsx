import { useEffect, useState } from "react";
import { Archive, Check, LoaderCircle, Plus, Sparkles } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";

const emptyForm = { name: "", description: "", imageUrl: "", featured: false, sortOrder: 0 };

export default function AdminCategories() {
  const [categories, setCategories] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingId, setUpdatingId] = useState("");

  async function loadCategories() {
    try {
      const { data } = await api.get("/admin/categories");
      setCategories(data.categories);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadCategories(); }, []);

  async function createCategory(event) {
    event.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post("/admin/categories", {
        ...form,
        sortOrder: Number(form.sortOrder) || 0
      });
      setCategories((current) => [...current, data.category].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)));
      setForm(emptyForm);
      toast.success("Service category created");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  async function updateCategory(category, updates) {
    setUpdatingId(category._id);
    try {
      const { data } = await api.patch(`/admin/categories/${category._id}`, updates);
      setCategories((current) => current.map((item) => item._id === category._id ? data.category : item));
      toast.success(updates.active === false ? "Category archived" : "Category updated");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setUpdatingId("");
    }
  }

  async function archiveCategory(category) {
    if (!window.confirm(`Archive "${category.name}"? Existing provider profiles won't be changed.`)) return;
    setUpdatingId(category._id);
    try {
      const { data } = await api.delete(`/admin/categories/${category._id}`);
      setCategories((current) => current.map((item) => item._id === category._id ? data.category : item));
      toast.success("Category archived; existing provider profiles are unchanged");
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setUpdatingId("");
    }
  }

  return (
    <div>
      <div className="mb-7">
        <p className="text-sm font-semibold text-brand">Catalog management</p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Service categories</h1>
        <p className="mt-2 text-sm text-slate-500">Manage the categories providers can select and visitors can browse.</p>
      </div>

      <form onSubmit={createCategory} className="card mb-6 space-y-4">
        <div className="flex items-center gap-2 text-sm font-bold"><Plus size={17} className="text-brand" />Create a category</div>
        <div className="grid gap-4 md:grid-cols-2">
          <label className="form-label">Category name<input required minLength={2} maxLength={80} className="form-input" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label className="form-label">Image URL<input required type="url" pattern="https://.*" className="form-input" placeholder="https://…" value={form.imageUrl} onChange={(event) => setForm({ ...form, imageUrl: event.target.value })} /></label>
          <label className="form-label md:col-span-2">Description<textarea required minLength={10} maxLength={500} rows="3" className="form-input resize-y" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <label className="form-label">Display order<input type="number" min="0" max="10000" className="form-input" value={form.sortOrder} onChange={(event) => setForm({ ...form, sortOrder: event.target.value })} /></label>
          <label className="inline-flex items-center gap-2 self-end pb-3 text-sm font-medium text-slate-600"><input type="checkbox" className="h-4 w-4 accent-brand" checked={form.featured} onChange={(event) => setForm({ ...form, featured: event.target.checked })} />Feature on public pages</label>
        </div>
        <button type="submit" disabled={saving} className="btn-primary">{saving ? <LoaderCircle size={16} className="animate-spin" /> : <Plus size={16} />}{saving ? "Creating…" : "Create category"}</button>
      </form>

      {loading ? <div className="grid min-h-48 place-items-center text-slate-500"><LoaderCircle className="animate-spin" />Loading categories…</div> : (
        <div className="grid gap-3">
          {categories.map((category) => (
            <article key={category._id} className="card flex flex-col gap-4 sm:flex-row sm:items-center">
              <img src={category.imageUrl} alt="" className="h-20 w-full rounded-xl object-cover sm:w-28" loading="lazy" />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2"><h2 className="font-bold text-ink">{category.name}</h2><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${category.active ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>{category.active ? "Active" : "Archived"}</span></div>
                <p className="mt-1 text-xs leading-5 text-slate-500">{category.description}</p>
                <p className="mt-1 text-[10px] text-slate-400">/{category.slug} · order {category.sortOrder}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                <button type="button" disabled={updatingId === category._id || !category.active} onClick={() => updateCategory(category, { featured: !category.featured })} className={`btn-secondary inline-flex items-center gap-2 px-3 py-2 text-xs ${category.featured ? "text-amber-700" : ""}`}>
                  <Sparkles size={14} />{category.featured ? "Featured" : "Feature"}
                </button>
                {!category.active ? (
                  <button type="button" disabled={updatingId === category._id} onClick={() => updateCategory(category, { active: true })} className="btn-secondary inline-flex items-center gap-2 px-3 py-2 text-xs"><Check size={14} />Restore</button>
                ) : (
                  <button type="button" disabled={updatingId === category._id} onClick={() => archiveCategory(category)} className="btn-secondary inline-flex items-center gap-2 px-3 py-2 text-xs text-rose-700"><Archive size={14} />Archive</button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
