import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, LoaderCircle, MapPin, Search, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import useLocationSuggestions, { locationEvent, locationKey, locationLabel, locationValue, normalizeLocation, saveLocation } from "../hooks/useLocationSuggestions.js";

export default function LocationPicker() {
  const navigate = useNavigate();
  const route = useLocation();
  const saved = localStorage.getItem(locationKey) || "";
  const [location, setLocation] = useState(saved);
  const [query, setQuery] = useState(saved);
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  const scope = route.pathname === "/professionals" ? new URLSearchParams(route.search) : null;
  const { locations, loading, error } = useLocationSuggestions(query, {
    open, category: scope?.get("category") || "", serviceSlug: scope?.get("serviceSlug") || ""
  });

  useEffect(() => {
    function syncLocation(event) {
      const next = normalizeLocation(event.detail?.location);
      setLocation(next);
      setQuery(next);
    }
    window.addEventListener(locationEvent, syncLocation);
    return () => window.removeEventListener(locationEvent, syncLocation);
  }, []);

  useEffect(() => {
    function dismiss(event) {
      if (!rootRef.current?.contains(event.target)) setOpen(false);
    }
    function handleKey(event) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function choose(value) {
    const selected = saveLocation(value);
    setLocation(selected);
    setQuery(selected);
    window.dispatchEvent(new CustomEvent(locationEvent, { detail: { location: selected } }));
    setOpen(false);
  }

  function useTypedLocation() {
    const value = normalizeLocation(query);
    choose(value);
    if (route.pathname === "/professionals") return;

    const params = new URLSearchParams();
    if (value) params.set("location", value);
    navigate({ pathname: "/professionals", search: params.toString() ? `?${params}` : "" });
  }

  return (
    <div ref={rootRef} className="sh-location">
      <button
        type="button"
        className="sh-location__trigger"
        aria-expanded={open}
        aria-controls="location-picker-panel"
        onClick={() => {
          setQuery(scope?.has("location") ? scope.get("location") : location);
          setOpen((current) => !current);
        }}
      >
        <MapPin size={17} aria-hidden="true" />
        <span>{(scope?.has("location") ? scope.get("location") : location) || "Choose a location"}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id="location-picker-panel" className="sh-location__panel" role="dialog" aria-label="Choose a service location">
          <div className="sh-location__panel-head">
            <div><strong>Choose an area</strong><small>Search by locality, city or PIN code.</small></div>
            <button type="button" aria-label="Close location selector" onClick={() => setOpen(false)}><X size={17} /></button>
          </div>
          <label className="sh-location__input">
            <Search size={16} aria-hidden="true" />
            <input
              autoFocus
              aria-label="Search location"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              maxLength={100}
              onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); useTypedLocation(); } }}
              placeholder="e.g. Hosa Road, Bengaluru"
            />
            {loading && <LoaderCircle size={15} className="animate-spin" aria-label="Searching locations" />}
          </label>
          {error && <p className="sh-location__message sh-location__message--error">{error}</p>}
          {!error && query.trim().length >= 2 && !loading && !locations.length && (
            <p className="sh-location__message">No matching suggestions. You can search what you typed.</p>
          )}
          {locations.length > 0 && (
            <div className="sh-location__results" role="listbox" aria-label="Available locations">
              {locations.map((item) => {
                const value = locationValue(item);
                return (
                  <button type="button" role="option" aria-selected={value === location} key={value} onClick={() => choose(value)}>
                    <MapPin size={15} /><span>{locationLabel(item)}</span>{value === location && <Check size={15} />}
                  </button>
                );
              })}
            </div>
          )}
          <div className="sh-location__actions">
            <button type="button" className="sh-location__clear" onClick={() => choose("")}>Clear location</button>
            <button type="button" className="sh-location__apply" onClick={useTypedLocation}>Browse profiles</button>
          </div>
        </div>
      )}
    </div>
  );
}
