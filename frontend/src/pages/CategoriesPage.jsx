import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle, Search } from "lucide-react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../services/api.js";
import PublicPageIntro from "../components/PublicPageIntro.jsx";
import { CategoryCard } from "../components/PublicCatalogCards.jsx";
import "./CategoriesPage.css";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    api.get("/public/categories")
      .then(({ data }) => { if (active) setCategories(data.categories); })
      .catch((requestError) => { if (active) setError(getErrorMessage(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [attempt]);

  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const visible = categories.filter(({ name, description }) => {
    const summary = [name, description].filter(Boolean).join(" ").toLowerCase();
    return terms.every((term) => summary.includes(term));
  });

  function retry() {
    setLoading(true);
    setError("");
    setAttempt((previous) => previous + 1);
  }

  return (
    <main id="main-content" className="sh-public-page sh-category-index">
      <PublicPageIntro eyebrow="Service categories" title="Find the right kind of expertise."
        description="Start with an area of expertise, then explore the services available in that category.">
        <Link to="/professionals">Find approved professionals <ArrowRight size={16} aria-hidden="true" /></Link>
      </PublicPageIntro>
      <section className="sh-shell sh-category-index__section" aria-labelledby="categories-title">
        <div className="sh-category-index__heading">
          <div>
            <p className="sh-public-eyebrow">The directory</p>
            <h2 id="categories-title">Browse categories</h2>
          </div>
          <Link className="sh-inline-link" to="/services">Browse all services <ArrowRight size={16} aria-hidden="true" /></Link>
        </div>

        {categories.length > 0 && !error && (
          <div className="sh-category-index__tools">
            <label htmlFor="category-search">
              <span>Search categories</span>
              <span className="sh-category-index__input">
                <Search size={18} aria-hidden="true" />
                <input id="category-search" type="search" placeholder="Search by name or keyword"
                  value={query} onChange={(event) => setQuery(event.target.value)} />
              </span>
            </label>
            <p role="status">{visible.length} {visible.length === 1 ? "category" : "categories"}{terms.length ? " found" : ""}</p>
          </div>
        )}

        {loading ? (
          <div className="sh-category-index__state" role="status"><LoaderCircle className="animate-spin" aria-hidden="true" />Loading categories…</div>
        ) : error ? (
          <div className="sh-category-index__state">
            <h3>Categories couldn’t be loaded</h3>
            <p>{error}</p>
            <button type="button" onClick={retry}>Try again</button>
          </div>
        ) : visible.length ? (
          <div className="sh-catalog-category-grid">
            {visible.map((category) => <CategoryCard key={category.slug} category={category} />)}
          </div>
        ) : categories.length ? (
          <div className="sh-category-index__state">
            <h3>No matching categories</h3>
            <p>Try another keyword or clear the search to see all categories.</p>
            <button type="button" onClick={() => {
              setQuery("");
              document.getElementById("category-search")?.focus();
            }}>Clear search</button>
          </div>
        ) : (
          <div className="sh-category-index__state">
            <h3>No categories are available yet</h3>
            <p>Check back when ServeHub publishes service categories.</p>
          </div>
        )}
      </section>
    </main>
  );
}
