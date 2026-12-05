import { useEffect, useState } from "react";
import { FileText, Image as ImageIcon } from "lucide-react";
import { fetchPrivateFile } from "../services/api.js";

export default function PrivateFile({ url, name, image = false }) {
  const [objectUrl, setObjectUrl] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    let createdUrl = "";
    fetchPrivateFile(url)
      .then((result) => {
        createdUrl = result;
        if (active) setObjectUrl(result);
      })
      .catch(() => { if (active) setError("Preview unavailable"); });
    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [url]);

  if (error) return <span className="text-xs text-slate-400">{error}</span>;
  if (!objectUrl) return <span className="text-xs text-slate-400">Loading preview…</span>;
  return image
    ? <img src={objectUrl} alt={name} className="h-24 w-24 rounded-xl border border-slate-200 object-cover" />
    : <a className="inline-flex items-center gap-2 text-sm font-medium text-brand hover:underline" href={objectUrl} target="_blank" rel="noreferrer"><FileText size={16} />{name || "View document"}</a>;
}
