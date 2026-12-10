import { useState } from "react";
import { ArrowRight, ArrowUpRight, BriefcaseBusiness, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";
import "./HomeServiceSpotlight.css";

function startingPrice(service) {
  if (service.startingPrice == null || !Number.isFinite(Number(service.startingPrice))) return null;
  try {
    return new Intl.NumberFormat(undefined, {
      style: "currency",
      currency: service.currency || "INR",
      maximumFractionDigits: 2
    }).format(Number(service.startingPrice));
  } catch {
    return null;
  }
}

function SpotlightImage({ src }) {
  const [failed, setFailed] = useState(false);
  return <div className="sh-home-spotlight__photo" aria-hidden="true">
    {src && !failed
      ? <img src={src} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      : <BriefcaseBusiness size={38} strokeWidth={1.5} />}
  </div>;
}

export default function HomeServiceSpotlight({ services, loading, error }) {
  const [lead, ...more] = services.slice(0, 6);
  const price = lead && startingPrice(lead);
  return <section id="spotlight" className="sh-home-spotlight" aria-labelledby="featured-services-title">
    <div className="sh-shell">
      <header className="sh-home-spotlight__header">
        <div>
          <p className="sh-home-spotlight__eyebrow">In the spotlight</p>
          <h2 id="featured-services-title">Services worth a closer look</h2>
          <p className="sh-home-spotlight__intro">See what each service includes and find the right fit for the job.</p>
        </div>
        <Link to="/services" className="sh-home-spotlight__all">Browse all services <ArrowRight size={17} aria-hidden="true" /></Link>
      </header>
      {loading ? <div role="status"><span className="sr-only">Loading featured services…</span>
        <div className="sh-home-spotlight__layout sh-home-spotlight__placeholder" aria-hidden="true">
          <div className="sh-home-spotlight__lead" /><div className="sh-home-spotlight__more" />
        </div>
      </div> : !lead ? (
        <p className="sh-home-spotlight__state">{error ? "Featured services couldn’t load. Try refreshing, or open the full service catalog." : "No services are in the spotlight yet. Explore the full service catalog."}</p>
      ) : (
        <div className={`sh-home-spotlight__layout${more.length ? "" : " sh-home-spotlight__layout--single"}`}>
          <article className="sh-home-spotlight__lead">
            <SpotlightImage key={lead.imageUrl} src={lead.imageUrl} />
            <div className="sh-home-spotlight__lead-copy">
              <p className="sh-home-spotlight__lead-category">{lead.category?.name || "Service highlight"}</p>
              <h3>{lead.title}</h3>
              {lead.description && <p className="sh-home-spotlight__description">{lead.description}</p>}
              {(price || lead.estimatedMinutes > 0) && <ul className="sh-home-spotlight__details" aria-label="Service details">
                {price && <li>From {price}</li>}
                {lead.estimatedMinutes > 0 && <li><Clock3 size={14} aria-hidden="true" />About {lead.estimatedMinutes} min</li>}
              </ul>}
              <Link className="sh-home-spotlight__view" to={`/services/${lead.slug}`} aria-label={`View details for ${lead.title}`}>View service details <ArrowUpRight size={16} aria-hidden="true" /></Link>
            </div>
          </article>

          {more.length > 0 && <div className="sh-home-spotlight__more">
            <h3>More to explore</h3>
            <ul>
              {more.map((service) => (
                <li key={service.slug}>
                  <Link to={`/services/${service.slug}`}>
                    <span><strong>{service.title}</strong>{service.category?.name && <small>{service.category.name}</small>}</span>
                    <ArrowUpRight size={17} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          </div>}
        </div>
      )}
    </div>
  </section>;
}
