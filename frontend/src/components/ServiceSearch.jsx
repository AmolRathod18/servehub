import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, LocateFixed, MapPin, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../services/api.js";

function formatLocation(location) {
  return [location.city, location.state, location.country].filter(Boolean).join(", ");
}

export default function ServiceSearch({ compact = false, categories = [], categoriesLoading = false }) {
  const navigate = useNavigate();
  const suggestionsId = useId();
  const locationSuggestionsId = useId();
  const serviceInputId = useId();
  const locationInputId = useId();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState({ categories: [], services: [] });
  const [selectedService, setSelectedService] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [selectionError, setSelectionError] = useState("");
  const [locationQuery, setLocationQuery] = useState(() => localStorage.getItem("servehub_location") || "");
  const [locations, setLocations] = useState([]);
  const [locationOpen, setLocationOpen] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState("");
  const [geoError, setGeoError] = useState("");
  const [geoLoading, setGeoLoading] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const text = query.trim();
    if (!open || text.length < 2) {
      setSuggestions({ categories: [], services: [] });
      setError("");
      setLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLoading(true);
      api.get("/public/search", { params: { q: text }, signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            setSuggestions(data);
            setError("");
          }
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) setError(getErrorMessage(requestError));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 220);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, open]);

  useEffect(() => {
    if (compact) return undefined;
    const text = locationQuery.trim();
    if (!locationOpen || text.length < 2) {
      setLocations([]);
      setLocationError("");
      setLocationLoading(false);
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setLocationLoading(true);
      api.get("/public/locations", { params: { q: text }, signal: controller.signal })
        .then(({ data }) => {
          if (!controller.signal.aborted) {
            setLocations(data.locations);
            setLocationError("");
          }
        })
        .catch((requestError) => {
          if (!controller.signal.aborted) setLocationError(getErrorMessage(requestError));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLocationLoading(false);
        });
    }, 220);

    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [compact, locationQuery, locationOpen]);

  useEffect(() => {
    function dismiss(event) {
      if (!rootRef.current?.contains(event.target)) {
        setOpen(false);
        setLocationOpen(false);
      }
    }
    function handleKey(event) {
      if (event.key === "Escape") {
        setOpen(false);
        setLocationOpen(false);
      }
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", handleKey);
    };
  }, []);

  function chooseCategory(category) {
    setSelectedService({ slug: category.slug, label: category.name, categorySlug: category.slug });
    setQuery(category.name);
    setSelectionError("");
    setOpen(false);
  }

  function chooseService(service) {
    setSelectedService({
      slug: service.slug,
      label: service.title,
      categorySlug: service.category.slug
    });
    setQuery(service.title);
    setSelectionError("");
    setOpen(false);
  }

  function chooseSuggestion(type, item) {
    if (compact) {
      navigate(type === "category" ? `/services/category/${item.slug}` : `/services/${item.slug}`);
      setOpen(false);
      return;
    }
    if (type === "category") chooseCategory(item);
    else chooseService(item);
  }

  function chooseLocation(value) {
    setLocationQuery(value);
    setLocationError("");
    setGeoError("");
    setLocationOpen(false);
  }

  async function useMyLocation() {
    if (!navigator.geolocation) {
      setGeoError("Location access is not available in this browser. Enter your city or area instead.");
      return;
    }

    setGeoLoading(true);
    setGeoError("");
    try {
      const position = await new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: false,
          maximumAge: 300000,
          timeout: 10000
        });
      });
      const reverseGeocodeUrl = new URL("https://nominatim.openstreetmap.org/reverse");
      reverseGeocodeUrl.searchParams.set("format", "jsonv2");
      reverseGeocodeUrl.searchParams.set("addressdetails", "1");
      reverseGeocodeUrl.searchParams.set("zoom", "10");
      reverseGeocodeUrl.searchParams.set("lat", String(position.coords.latitude));
      reverseGeocodeUrl.searchParams.set("lon", String(position.coords.longitude));
      const response = await fetch(reverseGeocodeUrl, { headers: { Accept: "application/json" } });
      if (!response.ok) throw new Error("Location lookup failed");
      const result = await response.json();
      const address = result.address || {};
      const area = address.city || address.town || address.village || address.municipality || address.suburb || address.county;
      if (!area) throw new Error("No nearby area found");
      chooseLocation([area, address.state, address.country].filter(Boolean).join(", "));
    } catch (locationLookupError) {
      if (locationLookupError.code === 1) setGeoError("Location permission was denied. Enter your city or area instead.");
      else if (locationLookupError.code === 3) setGeoError("Could not get your location in time. Enter your city or area instead.");
      else setGeoError("Could not identify your area. Enter your city or area instead.");
    } finally {
      setGeoLoading(false);
    }
  }

  function submit(event) {
    event.preventDefault();
    if (compact) {
      const params = new URLSearchParams();
      if (query.trim()) params.set("query", query.trim());
      navigate(`/services${params.size ? `?${params.toString()}` : ""}`);
      setOpen(false);
      return;
    }

    if (!selectedService) {
      setSelectionError("Choose a service or category from the suggestions.");
      setOpen(true);
      return;
    }

    const params = new URLSearchParams();
    params.set("category", selectedService.categorySlug);
    params.set("service", selectedService.label);
    if (locationQuery.trim()) params.set("location", locationQuery.trim());
    if (locationQuery.trim()) localStorage.setItem("servehub_location", locationQuery.trim());
    else localStorage.removeItem("servehub_location");
    setOpen(false);
    setLocationOpen(false);
    navigate(`/professionals?${params.toString()}`);
  }

  const hasSuggestions = suggestions.categories.length || suggestions.services.length;

  if (compact) {
    return (
      <div ref={rootRef} className="sh-search sh-search--compact">
        <form className="sh-search__form" role="search" onSubmit={submit}>
          <Search size={18} aria-hidden="true" />
          <input
            aria-label="Search services and categories"
            aria-expanded={open}
            aria-controls={suggestionsId}
            autoComplete="off"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            placeholder="Search skills or services"
          />
          {loading && <LoaderCircle className="animate-spin" size={16} aria-label="Searching" />}
        </form>

        {open && query.trim().length >= 2 && (
          <div id={suggestionsId} className="sh-search__suggestions" role="listbox" aria-label="Search suggestions">
            {error ? (
              <p className="sh-search__message sh-search__message--error">{error}</p>
            ) : !loading && !hasSuggestions ? (
              <p className="sh-search__message">No matching categories or services. Press Enter to browse.</p>
            ) : (
              <>
                {suggestions.categories.map((category) => (
                  <button type="button" role="option" aria-selected="false" key={category.slug} onClick={() => chooseSuggestion("category", category)}>
                    <span>{category.name}</span><ArrowRight size={15} />
                  </button>
                ))}
                {suggestions.services.map((service) => (
                  <button type="button" role="option" aria-selected="false" key={service.slug} onClick={() => chooseSuggestion("service", service)}>
                    <span>{service.title}<small>{service.category?.name}</small></span><ArrowRight size={15} />
                  </button>
                ))}
              </>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={rootRef} className="sh-market-search">
      <form className="sh-market-search__form" role="search" onSubmit={submit}>
        <div className="sh-market-search__fields">
          <div className="sh-market-search__field sh-market-search__field--service">
            <label htmlFor={serviceInputId}>What service do you need?</label>
            <div className="sh-market-search__control">
              <Search size={18} aria-hidden="true" />
              <input
                id={serviceInputId}
                aria-label="Search services and categories"
                aria-expanded={open}
                aria-controls={suggestionsId}
                aria-autocomplete="list"
                autoComplete="off"
                value={query}
                onFocus={() => setOpen(true)}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setSelectedService(null);
                  setSelectionError("");
                  setOpen(true);
                }}
                placeholder="e.g. Home cleaning, electrician"
              />
              {loading && <LoaderCircle className="animate-spin" size={17} aria-label="Searching" />}
              {open && query.trim().length >= 2 && (
                <div id={suggestionsId} className="sh-market-search__suggestions" role="listbox" aria-label="Service suggestions">
                  {error ? <p className="sh-search__message sh-search__message--error">{error}</p>
                    : !loading && !hasSuggestions ? <p className="sh-search__message">No matching services yet. Try another service or category.</p>
                      : <>
                        {suggestions.categories.map((category) => (
                          <button type="button" role="option" aria-selected={selectedService?.slug === category.slug} key={category.slug} onClick={() => chooseSuggestion("category", category)}>
                            <span>{category.name}<small>Service category</small></span><ArrowRight size={15} />
                          </button>
                        ))}
                        {suggestions.services.map((service) => (
                          <button type="button" role="option" aria-selected={selectedService?.slug === service.slug} key={service.slug} onClick={() => chooseSuggestion("service", service)}>
                            <span>{service.title}<small>{service.category?.name}</small></span><ArrowRight size={15} />
                          </button>
                        ))}
                      </>}
                </div>
              )}
            </div>
            {selectionError && <p className="sh-market-search__error" role="alert">{selectionError}</p>}
          </div>

          <div className="sh-market-search__field sh-market-search__field--location">
            <label htmlFor={locationInputId}>Where do you need it?</label>
            <div className="sh-market-search__control">
              <MapPin size={18} aria-hidden="true" />
              <input
                id={locationInputId}
                aria-label="Search city, locality or area"
                aria-expanded={locationOpen}
                aria-controls={locationSuggestionsId}
                aria-autocomplete="list"
                autoComplete="off"
                value={locationQuery}
                onFocus={() => setLocationOpen(true)}
                onChange={(event) => {
                  setLocationQuery(event.target.value);
                  setLocationError("");
                  setGeoError("");
                  setLocationOpen(true);
                }}
                placeholder="City or area"
              />
              {locationLoading && <LoaderCircle className="animate-spin" size={17} aria-label="Searching locations" />}
              {locationOpen && locationQuery.trim().length >= 2 && (
                <div id={locationSuggestionsId} className="sh-market-search__suggestions" role="listbox" aria-label="Location suggestions">
                  {locationError ? <p className="sh-search__message sh-search__message--error">{locationError}</p>
                    : !locationLoading && locations.length === 0 ? <p className="sh-search__message">No listed profiles match yet. You can still search this area.</p>
                      : locations.map((location) => {
                        const value = formatLocation(location);
                        return <button type="button" role="option" aria-selected={value === locationQuery} key={value} onClick={() => chooseLocation(value)}><span>{value}</span><ArrowRight size={15} /></button>;
                      })}
                </div>
              )}
            </div>
            <button type="button" className="sh-market-search__geolocation" onClick={useMyLocation} disabled={geoLoading}>
              {geoLoading ? <LoaderCircle className="animate-spin" size={14} /> : <LocateFixed size={14} />}
              {geoLoading ? "Finding your area…" : "Use my location"}
            </button>
            {geoError && <p className="sh-market-search__error" role="alert">{geoError}</p>}
          </div>

          <button type="submit" className="sh-market-search__submit" disabled={!selectedService}>
            Find Professionals<ArrowRight size={17} />
          </button>
        </div>

        {(categoriesLoading || categories.length > 0) && (
          <div className="sh-market-search__popular">
            <span>Popular searches</span>
            <div className="sh-market-search__popular-items">
              {categoriesLoading ? [0, 1, 2, 3].map((item) => <i key={item} aria-hidden="true" />)
                : categories.slice(0, 4).map((category) => (
                  <button type="button" key={category.slug} aria-pressed={selectedService?.slug === category.slug} onClick={() => chooseCategory(category)}>{category.name}</button>
                ))}
            </div>
          </div>
        )}
      </form>
      <p className="sh-market-search__attribution">Public listings power location suggestions. “Use my location” sends coordinates to <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> once to identify your area; they aren’t stored.</p>
    </div>
  );
}
