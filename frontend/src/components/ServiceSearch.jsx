import { useEffect, useId, useRef, useState } from "react";
import { ArrowRight, LoaderCircle, Search } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../services/api.js";

export default function ServiceSearch({ compact = false }) {
  const navigate = useNavigate();
  const suggestionsId = useId();
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState({ categories: [], services: [] });
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const rootRef = useRef(null);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setSuggestions({ categories: [], services: [] });
      setError("");
      setLoading(false);
      return undefined;
    }

    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      api.get("/public/search", { params: { q: text } })
        .then(({ data }) => {
          if (active) {
            setSuggestions(data);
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

  function submit(event) {
    event.preventDefault();
    const params = new URLSearchParams();
    if (query.trim()) params.set("query", query.trim());
    setOpen(false);
    navigate(`/services${params.size ? `?${params.toString()}` : ""}`);
  }

  function openSuggestion(path) {
    setOpen(false);
    navigate(path);
  }

  const hasSuggestions = suggestions.categories.length || suggestions.services.length;

  return (
    <div ref={rootRef} className={`sh-search${compact ? " sh-search--compact" : ""}`}>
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
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  key={category.slug}
                  onClick={() => openSuggestion(`/services/category/${category.slug}`)}
                >
                  <span>{category.name}</span><ArrowRight size={15} />
                </button>
              ))}
              {suggestions.services.map((service) => (
                <button
                  type="button"
                  role="option"
                  aria-selected="false"
                  key={service.slug}
                  onClick={() => openSuggestion(`/services/${service.slug}`)}
                >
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
