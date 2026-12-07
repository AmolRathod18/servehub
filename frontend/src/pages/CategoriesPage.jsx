import { useEffect, useState } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { Link } from "react-router-dom";
import api, { getErrorMessage } from "../services/api.js";
import { CategoryCard, EmptyCatalog } from "../components/PublicCatalogCards.jsx";

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    api.get("/public/categories")
      .then(({ data }) => setCategories(data.categories))
      .catch((requestError) => setError(getErrorMessage(requestError)))
      .finally(() => setLoading(false));
  }, []);

  return (
    <main id="main-content" className="sh-public-page">
      <section className="sh-public-hero sh-public-hero--compact">
        <div className="sh-shell">
          <p className="sh-public-eyebrow">Service categories</p>
          <h1>Explore every field of expertise.</h1>
          <p>Browse the skills represented on ServeHub and open a dedicated page for each category.</p>
          <Link className="sh-public-button" to="/professionals">Find approved professionals <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section className="sh-shell sh-public-section" aria-labelledby="categories-title">
        <div className="sh-public-section__heading">
          <div>
            <p className="sh-public-eyebrow">Browse categories</p>
            <h2 id="categories-title">Choose an area of expertise.</h2>
          </div>
          <Link className="sh-inline-link" to="/services">Explore service details <ArrowRight size={16} /></Link>
        </div>

        {loading ? (
          <div className="sh-catalog-loading"><LoaderCircle className="animate-spin" />Loading categories…</div>
        ) : error ? (
          <EmptyCatalog title="Categories couldn't be loaded">{error}</EmptyCatalog>
        ) : categories.length ? (
          <div className="sh-catalog-category-grid">
            {categories.map((category) => <CategoryCard key={category.slug} category={category} />)}
          </div>
        ) : (
          <EmptyCatalog title="No categories are available yet">Please check back when ServeHub has published service categories.</EmptyCatalog>
        )}
      </section>
    </main>
  );
}
