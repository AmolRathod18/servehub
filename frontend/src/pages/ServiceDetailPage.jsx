import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight, Clock3, LoaderCircle } from "lucide-react";
import toast from "react-hot-toast";
import api, { getErrorMessage } from "../services/api.js";

function formatPrice(service) {
  if (service.startingPrice == null) return null;
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: service.currency || "INR",
    maximumFractionDigits: 0
  }).format(service.startingPrice);
}

export default function ServiceDetailPage() {
  const { serviceSlug } = useParams();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  useEffect(() => {
    let active = true;
    setLoading(true);
    setService(null);
    setLoadError("");
    api.get(`/public/services/${serviceSlug}`)
      .then(({ data }) => { if (active) setService(data.service); })
      .catch((error) => {
        if (active) {
          setLoadError(getErrorMessage(error));
          toast.error(getErrorMessage(error));
        }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [serviceSlug]);

  if (loading) return <main id="main-content" className="sh-public-page sh-public-loading"><LoaderCircle className="animate-spin" />Loading service details…</main>;
  if (!service) return <main id="main-content" className="sh-public-page"><div className="sh-shell sh-public-section"><h1>{loadError ? "Unable to load service details" : "Service details unavailable"}</h1>{loadError && <p role="status">{loadError}</p>}<Link className="sh-inline-link" to="/services"><ArrowLeft size={16} /> Back to services</Link></div></main>;

  const price = formatPrice(service);
  return (
    <main id="main-content" className="sh-public-page">
      <section className="sh-detail-hero">
        <div className="sh-shell sh-detail-hero__grid">
          <div>
            <Link className="sh-detail-back" to={`/services/category/${service.category.slug}`}><ArrowLeft size={15} />{service.category.name}</Link>
            <p className="sh-public-eyebrow">Service information</p>
            <h1>{service.title}</h1>
            <p>{service.description}</p>
            <div className="sh-detail-meta">
              {price && <span>Starting at {price}</span>}
              {service.estimatedMinutes != null && <span><Clock3 size={15} /> About {service.estimatedMinutes} minutes</span>}
            </div>
            <p className="sh-detail-note">To request this service, choose a professional with the matching bookable service and available time. The provider must accept your request. ServeHub does not process payments.</p>
            <Link className="sh-public-button" to={`/professionals?${new URLSearchParams({ category: service.category.slug, serviceSlug: service.slug, service: service.title })}`}>Explore verified professionals <ArrowRight size={17} /></Link>
          </div>
          <img src={service.imageUrl} alt="" />
        </div>
      </section>
    </main>
  );
}
