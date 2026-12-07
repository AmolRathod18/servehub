import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, LoaderCircle, MapPin, Search, X } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../services/api.js";

function formatLocation(location) {
  return [location.city, location.state, location.country].filter(Boolean).join(", ");
}

export default function LocationPicker() {
  const navigate = useNavigate();
  const route = useLocation();
  const saved = localStorage.getItem("servehub_location") || "";
  const [location, setLocation] = useState(saved);
  const [query, setQuery] = useState(saved);
  const [locations, setLocations] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef(null);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setLocations([]);
      setError("");
      return undefined;
    }
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api.get("/public/locations", { params: { q: text } })
        .then(({ data }) => {
          if (active) {
            setLocations(data.locations);
            setError("");
          }
        })
        .catch((requestError) => {
          if (active) setError(getErrorMessage(requestError));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 220);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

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
    setLocation(value);
    setQuery(value);
    localStorage.setItem("servehub_location", value);
    window.dispatchEvent(new CustomEvent("servehub:location-change", { detail: { location: value } }));
    setOpen(false);
  }

  function useTypedLocation() {
    const value = query.trim();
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
          setQuery(location);
          setOpen((current) => !current);
        }}
      >
        <MapPin size={17} aria-hidden="true" />
        <span>{location || "Choose a location"}</span>
        <ChevronDown size={15} aria-hidden="true" />
      </button>
      {open && (
        <div id="location-picker-panel" className="sh-location__panel" role="dialog" aria-label="Choose a service location">
          <div className="sh-location__panel-head">
            <div><strong>Choose an area</strong><small>Search listed areas or enter any location.</small></div>
            <button type="button" aria-label="Close location selector" onClick={() => setOpen(false)}><X size={17} /></button>
          </div>
          <label className="sh-location__input">
            <Search size={16} aria-hidden="true" />
            <input
              autoFocus
              aria-label="Search location"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="City, state or country"
            />
            {loading && <LoaderCircle size={15} className="animate-spin" aria-label="Searching locations" />}
          </label>
          {error && <p className="sh-location__message sh-location__message--error">{error}</p>}
          {!error && query.trim().length >= 2 && !loading && !locations.length && (
            <p className="sh-location__message">No approved profiles list this area yet. You can still filter the directory by it.</p>
          )}
          {locations.length > 0 && (
            <div className="sh-location__results" role="listbox" aria-label="Available locations">
              {locations.map((item) => {
                const value = formatLocation(item);
                return (
                  <button type="button" role="option" aria-selected={value === location} key={value} onClick={() => choose(value)}>
                    <MapPin size={15} /><span>{value}</span>{value === location && <Check size={15} />}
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
