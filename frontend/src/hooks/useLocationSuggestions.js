import { useEffect, useState } from "react";
import api, { getErrorMessage } from "../services/api.js";

export const locationKey = "servehub_location";
export const locationEvent = "servehub:location-change";

export function normalizeLocation(value) {
  return String(value || "").normalize("NFC").split(",").map((part) => part.trim().replace(/\s+/g, " ")).filter(Boolean).join(", ").slice(0, 100).trim();
}

export function locationLabel(item) {
  return item.label || [item.city, item.state, item.country].filter(Boolean).join(", ");
}

export function locationValue(item) {
  return normalizeLocation(item.value || locationLabel(item));
}

export function saveLocation(value) {
  const normalized = normalizeLocation(value);
  if (normalized) localStorage.setItem(locationKey, normalized);
  else localStorage.removeItem(locationKey);
  return normalized;
}

export default function useLocationSuggestions(query, { open = true, category = "", serviceSlug = "" } = {}) {
  const text = normalizeLocation(query);
  const key = JSON.stringify([text, category, serviceSlug]);
  const eligible = open && text.length >= 2;
  const [response, setResponse] = useState(null);

  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    const { signal } = controller;
    const timer = window.setTimeout(() => {
      api.get("/public/locations", { signal, params: { q: text, ...(category ? { category } : {}), ...(serviceSlug ? { serviceSlug } : {}) } })
        .then(({ data }) => { if (!signal.aborted) setResponse({ key, items: data.locations || [], error: "" }); })
        .catch((error) => { if (!signal.aborted) setResponse({ key, items: [], error: getErrorMessage(error) }); });
    }, 220);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [eligible, key, text, category, serviceSlug]);

  const current = eligible && response?.key === key ? response : null;
  return { locations: current?.items || [], loading: eligible && !current, error: current?.error || "" };
}
