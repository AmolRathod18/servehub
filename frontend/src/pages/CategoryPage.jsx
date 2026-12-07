import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowRight, LoaderCircle, MapPin } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";
import { EmptyCatalog, ProviderCard, ServiceCard } from "../components/PublicCatalogCards.jsx";

export default function CategoryPage() {
  const { categorySlug } = useParams();
  const [category, setCategory] = useState(null);
  const [services, setServices] = useState([]);
  const [providers, setProviders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setCategory(null);
    setLoadError("");
    Promise.all([
      api.get(`/public/categories/${categorySlug}`),
      api.get("/public/services", { params: { category: categorySlug, limit: 12 } }),
      api.get("/public/providers", { params: { category: categorySlug, limit: 4 } })
    ])
      .then(([categoryResponse, serviceResponse, providerResponse]) => {
        if (!active) return;
        setCategory(categoryResponse.data.category);
        setServices(serviceResponse.data.services);
        setProviders(providerResponse.data.providers);
      })
      .catch((error) => {
        if (active) {
          setLoadError(getErrorMessage(error));
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [categorySlug]);

  if (loading) return <main id="main-content" className="sh-public-page sh-public-loading"><LoaderCircle className="animate-spin" />Loading category…</main>;
  if (!category) return <main id="main-content" className="sh-public-page"><div className="sh-shell sh-public-section"><EmptyCatalog title={loadError ? "Category couldn't be loaded" : "Category not found"}>{loadError || "Browse the active categories to find another area of expertise."}</EmptyCatalog><Link className="sh-inline-link" to="/services">Browse services <ArrowRight size={16} /></Link></div></main>;

  return (
    <main id="main-content" className="sh-public-page">
      <section className="sh-detail-hero">
        <div className="sh-shell sh-detail-hero__grid">
          <div><p className="sh-public-eyebrow">ServeHub category</p><h1>{category.name}</h1><p>{category.description}</p><Link className="sh-public-button" to={`/professionals?category=${category.slug}`}>Browse verified professionals <ArrowRight size={17} /></Link></div>
          <img src={category.imageUrl} alt="" />
        </div>
      </section>

      <section className="sh-shell sh-public-section" aria-labelledby="category-services-title">
        <div className="sh-public-section__heading"><div><p className="sh-public-eyebrow">Explore the work</p><h2 id="category-services-title">Service details</h2></div><Link className="sh-inline-link" to="/services">All services <ArrowRight size={16} /></Link></div>
        {services.length ? <div className="sh-catalog-service-grid">{services.map((service) => <ServiceCard key={service.slug} service={service} />)}</div> : <EmptyCatalog title="Service details are being prepared">You can still explore approved provider profiles for this category.</EmptyCatalog>}
      </section>

      <section className="sh-public-section sh-public-section--muted" aria-labelledby="category-providers-title">
        <div className="sh-shell">
          <div className="sh-public-section__heading"><div><p className="sh-public-eyebrow"><MapPin size={14} /> Approved and opted in</p><h2 id="category-providers-title">Verified professionals</h2></div><Link className="sh-inline-link" to={`/professionals?category=${category.slug}`}>View directory <ArrowRight size={16} /></Link></div>
          {providers.length ? <div className="sh-professional-grid">{providers.map((provider) => <ProviderCard key={provider.id} provider={provider} />)}</div> : <EmptyCatalog title="No public profiles in this category yet">Only approved providers who enable public listing appear here.</EmptyCatalog>}
        </div>
      </section>
    </main>
  );
}
