import { ArrowUpRight, BadgeCheck, MapPin } from "lucide-react";
import { Link } from "react-router-dom";

export function CategoryCard({ category, compact = false }) {
  return (
    <Link to={`/services/category/${category.slug}`} className={`sh-catalog-category${compact ? " sh-catalog-category--compact" : ""}`}>
      <img src={category.imageUrl} alt="" loading="lazy" decoding="async" />
      <span className="sh-catalog-category__copy">
        <strong>{category.name}</strong>
        {!compact && <small>{category.description}</small>}
        <span>Explore category <ArrowUpRight size={15} /></span>
      </span>
    </Link>
  );
}

export function ServiceCard({ service }) {
  return (
    <article className="sh-catalog-service">
      <Link to={`/services/${service.slug}`} className="sh-catalog-service__image" aria-label={`View ${service.title}`}>
        <img src={service.imageUrl} alt="" loading="lazy" decoding="async" />
        {service.featured && <span className="sh-catalog-service__badge">Featured</span>}
      </Link>
      <div className="sh-catalog-service__body">
        <p className="sh-catalog-service__category">{service.category?.name || "Service expertise"}</p>
        <h3><Link to={`/services/${service.slug}`}>{service.title}</Link></h3>
        <p className="sh-catalog-service__description">{service.description}</p>
        <div className="sh-catalog-service__meta">
          {service.startingPrice != null && <span>From {new Intl.NumberFormat(undefined, { style: "currency", currency: service.currency || "INR", maximumFractionDigits: 0 }).format(service.startingPrice)}</span>}
          {service.estimatedMinutes != null && <span>{service.estimatedMinutes} min overview</span>}
          <Link to={`/services/${service.slug}`} aria-label={`Read about ${service.title}`}><ArrowUpRight size={17} /></Link>
        </div>
      </div>
    </article>
  );
}

export function ProviderCard({ provider, showServiceArea = false }) {
  const place = [provider.city, provider.state].filter(Boolean).join(", ");
  return (
    <article className="sh-professional-card">
      <Link to={`/professionals/${provider.id}`} className="sh-professional-card__photo" aria-label={`View ${provider.name}'s profile`}>
        {provider.profilePhotoUrl
          ? <img src={`${import.meta.env.VITE_API_URL || "/api"}${provider.profilePhotoUrl.replace("/api", "")}`} alt="" width="58" height="58" loading="lazy" decoding="async" />
          : <span aria-hidden="true">{provider.name.slice(0, 1).toUpperCase()}</span>}
      </Link>
      <div className="sh-professional-card__body">
        <div className="sh-professional-card__name"><h3><Link to={`/professionals/${provider.id}`}>{provider.name}</Link></h3><BadgeCheck size={17} aria-label="Approved profile" />{provider.isFeatured && <span className="sh-professional-card__featured">Featured</span>}</div>
        <p className="sh-professional-card__location"><MapPin size={14} />{place || provider.serviceLocation || "Location not listed"}</p>
        {showServiceArea && place && provider.serviceLocation && provider.serviceLocation.toLowerCase() !== place.toLowerCase() &&
          <p className="sh-professional-card__experience">Service area: {provider.serviceLocation}</p>}
        <div className="sh-professional-card__tags">{provider.serviceCategories.slice(0, 2).map((category) => <span key={category}>{category}</span>)}</div>
        <p className="sh-professional-card__experience">{provider.experience} {provider.experience === 1 ? "year" : "years"} of experience</p>
      </div>
      <Link to={`/professionals/${provider.id}`} className="sh-professional-card__link">View profile <ArrowUpRight size={15} /></Link>
    </article>
  );
}

export function EmptyCatalog({ title, children }) {
  return <div className="sh-catalog-empty"><strong>{title}</strong><p>{children}</p></div>;
}


export function CatalogSkeleton({ kind = "services", label = "Loading results…" }) {
  const grid = { profiles: "sh-professional-grid", services: "sh-catalog-service-grid", categories: "sh-catalog-category-grid" }[kind];
  return <div role="status">
    <span className="sr-only">{label}</span>
    <div className={`${grid} sh-catalog-skeleton sh-catalog-skeleton--${kind}`} aria-hidden="true">
      {[0, 1, 2].map((item) => <div key={item}><i /><i /><i /></div>)}
    </div>
  </div>;
}
