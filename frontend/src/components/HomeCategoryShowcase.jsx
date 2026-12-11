import { useState } from "react";
import { ArrowRight, ArrowUpRight, LayoutGrid } from "lucide-react";
import { Link } from "react-router-dom";
import { EmptyCatalog } from "./PublicCatalogCards.jsx";
import "./HomeCategoryShowcase.css";

function CategoryPhoto({ src }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="sh-category-showcase__photo" aria-hidden="true">
      {src && !failed ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} /> : <LayoutGrid size={30} />}
    </span>
  );
}

export default function HomeCategoryShowcase({ categories, loading, error }) {
  const shown = categories.slice(0, 5);
  return (
    <section id="services" className="sh-category-showcase" aria-labelledby="services-title">
      <div className="sh-shell">
        <header className="sh-category-showcase__heading">
          <div>
            <p className="sh-category-showcase__eyebrow"><span aria-hidden="true" /> Explore services</p>
            <h2 id="services-title">What can we help you with?</h2>
            <p className="sh-category-showcase__intro">Pick a category to see available services and find the right professional.</p>
          </div>
          <Link to="/categories" className="sh-category-showcase__all">View all categories <ArrowRight size={17} aria-hidden="true" /></Link>
        </header>

        {loading ? (
          <div role="status"><span className="sr-only">Loading service categories…</span>
            <ul className="sh-category-showcase__grid sh-category-showcase__grid--5 sh-category-showcase__placeholder" aria-hidden="true">
              {[0, 1, 2, 3, 4].map((index) => <li key={index} className={index === 0 ? "sh-category-showcase__primary" : undefined}><div className="sh-category-showcase__card" /></li>)}
            </ul>
          </div>
        ) : shown.length ? (
          <ul className={`sh-category-showcase__grid sh-category-showcase__grid--${shown.length}`}>
            {shown.map((category, index) => (
              <li key={category.slug} className={index === 0 ? "sh-category-showcase__primary" : undefined}>
                <Link className="sh-category-showcase__card" to={`/services/category/${category.slug}`}>
                  <CategoryPhoto key={category.imageUrl} src={category.imageUrl} />
                  <div className="sh-category-showcase__copy">
                    <div className="sh-category-showcase__copy-body">
                      <h3>{category.name}</h3>
                      {index === 0 && category.description && <span className="sh-category-showcase__description">{category.description}</span>}
                      <span className="sh-category-showcase__label" aria-hidden="true">Browse services</span>
                    </div>
                    <span className="sh-category-showcase__icon" aria-hidden="true"><ArrowUpRight size={19} /></span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyCatalog title={error ? "Categories couldn’t be loaded" : "No service categories published yet"}>
            {error ? "Try refreshing the page or opening the full category list." : "Browse the service catalog while new categories are being prepared."}
          </EmptyCatalog>
        )}
      </div>
    </section>
  );
}
