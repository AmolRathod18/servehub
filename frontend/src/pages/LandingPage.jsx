import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  LockKeyhole,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  UserRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage } from "../services/api.js";
import ServiceSearch from "../components/ServiceSearch.jsx";
import { CategoryCard, EmptyCatalog, ProviderCard, ServiceCard } from "../components/PublicCatalogCards.jsx";
import "./LandingPage.css";

const steps = [
  {
    number: "01",
    title: "Create Your Profile",
    description: "Tell us about yourself, your skills and the services you provide."
  },
  {
    number: "02",
    title: "Submit Your Details",
    description: "Add your experience and upload the documents needed for review."
  },
  {
    number: "03",
    title: "Get Verified",
    description: "Our admin team reviews your application and shares the outcome."
  }
];

const features = [
  {
    icon: UserRound,
    title: "Professional Profile Management",
    description: "Keep your details, service areas and professional story together."
  },
  {
    icon: Sparkles,
    title: "Skills and Experience Showcase",
    description: "Present the categories, skills and experience that make your work yours."
  },
  {
    icon: LockKeyhole,
    title: "Secure Document Uploads",
    description: "Provide identity documents for authorised review, not public display."
  },
  {
    icon: ArrowRight,
    title: "Transparent Application Tracking",
    description: "Follow your application from draft through review and decision."
  },
  {
    icon: ShieldCheck,
    title: "Application Review and Verification",
    description: "Get an admin decision with clear remarks when an update is needed."
  }
];

function Reveal({ children, className = "", delay = 0 }) {
  const elementRef = useRef(null);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) {
      element.classList.add("is-visible");
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        element.classList.add("is-visible");
        observer.unobserve(element);
      }
    }, { threshold: 0.12 });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={elementRef} className={`sh-reveal ${className}`.trim()} style={{ "--reveal-delay": `${delay}ms` }}>
      {children}
    </div>
  );
}

function SpotlightCarousel({ services }) {
  const carouselRef = useRef(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (services.length < 2 || paused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      const carousel = carouselRef.current;
      if (!carousel || carousel.scrollWidth <= carousel.clientWidth) return;

      const card = carousel.querySelector(".sh-catalog-service");
      const distance = card ? card.getBoundingClientRect().width + 18 : carousel.clientWidth;
      const atEnd = carousel.scrollLeft + carousel.clientWidth >= carousel.scrollWidth - 1;
      carousel.scrollTo({
        left: atEnd ? 0 : carousel.scrollLeft + distance,
        behavior: "smooth",
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [paused, services.length]);

  function move(direction) {
    const carousel = carouselRef.current;
    if (!carousel) return;
    const card = carousel.querySelector(".sh-catalog-service");
    const distance = card ? card.getBoundingClientRect().width + 18 : carousel.clientWidth;
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    carousel.scrollBy({ left: direction * distance, behavior });
  }

  return (
    <div
      className="sh-spotlight"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setPaused(false);
      }}
    >
      <div className="sh-spotlight__controls">
        <button type="button" aria-label="Previous featured service" disabled={services.length < 2} onClick={() => move(-1)}><ChevronLeft size={19} /></button>
        <button type="button" aria-label="Next featured service" disabled={services.length < 2} onClick={() => move(1)}><ChevronRight size={19} /></button>
      </div>
      <div ref={carouselRef} className="sh-spotlight__track" aria-label="Featured service highlights">
        {services.map((service) => <ServiceCard key={service.slug} service={service} />)}
      </div>
    </div>
  );
}

function HeroBackgroundCarousel({ categories }) {
  const slides = categories.filter((category) => category.imageUrl).slice(0, 5);
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );

  useEffect(() => {
    const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
    function updateMotionPreference(event) {
      setPrefersReducedMotion(event.matches);
    }
    motionPreference.addEventListener("change", updateMotionPreference);
    return () => motionPreference.removeEventListener("change", updateMotionPreference);
  }, []);

  useEffect(() => {
    if (slides.length < 2 || paused || prefersReducedMotion) return undefined;
    const timer = window.setInterval(() => {
      if (!document.hidden) setActiveIndex((current) => (current + 1) % slides.length);
    }, 5200);
    return () => window.clearInterval(timer);
  }, [paused, prefersReducedMotion, slides.length]);

  function move(direction) {
    if (!slides.length) return;
    setActiveIndex((current) => (current + direction + slides.length) % slides.length);
  }

  return (
    <div className="sh-hero-carousel" role="region" aria-label="Hero background slideshow">
      <div className="sh-hero__backgrounds" aria-hidden="true">
        {slides.map((category, index) => (
          <div
            className={`sh-hero__background-slide${index === activeIndex ? " is-active" : ""}`}
            key={category.slug}
            style={{ backgroundImage: `url("${category.imageUrl}")` }}
          />
        ))}
      </div>
      <div className="sh-hero__overlay" aria-hidden="true" />
      {slides.length > 1 && (
        <div
          className="sh-hero-carousel__controls"
          role="group"
          aria-label="Background slideshow controls"
        >
          <div className="sh-hero-carousel__indicators" role="group" aria-label="Choose a background image">
            {slides.map((category, index) => (
              <button
                type="button"
                key={category.slug}
                aria-label={`Show ${category.name} background`}
                aria-current={index === activeIndex ? "true" : undefined}
                onClick={() => setActiveIndex(index)}
              />
            ))}
          </div>
          <button
            type="button"
            className="sh-hero-carousel__toggle"
            aria-label={prefersReducedMotion
              ? "Automatic slideshow disabled by motion preference"
              : paused ? "Resume background slideshow" : "Pause background slideshow"}
            aria-pressed={paused || prefersReducedMotion}
            disabled={prefersReducedMotion}
            onClick={() => setPaused((current) => !current)}
          >
            {paused ? <Play size={16} /> : <Pause size={16} />}
          </button>
          <div className="sh-hero-carousel__arrows">
            <button type="button" aria-label="Previous background image" onClick={() => move(-1)}><ChevronLeft size={18} /></button>
            <button type="button" aria-label="Next background image" onClick={() => move(1)}><ChevronRight size={18} /></button>
          </div>
        </div>
      )}
    </div>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const [categories, setCategories] = useState([]);
  const [catalogServices, setCatalogServices] = useState([]);
  const [featuredProviders, setFeaturedProviders] = useState([]);
  const [recentProviders, setRecentProviders] = useState([]);
  const [catalogError, setCatalogError] = useState("");
  const destination = user
    ? user.role === "admin" ? "/admin" : user.role === "customer" ? "/customer/bookings" : "/provider"
    : "/register";
  const ctaLabel = user ? "Go to your dashboard" : "Become a Provider";

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.get("/public/categories", { signal })
      .then(({ data }) => {
        if (signal.aborted) return;
        setCategories(data.categories);
        setCatalogError("");
      })
      .catch((error) => {
        if (signal.aborted) return;
        setCatalogError(getErrorMessage(error));
        toast.error(getErrorMessage(error));
      });
    api.get("/public/services", { params: { sort: "featured", limit: 6 }, signal })
      .then(({ data }) => { if (!signal.aborted) setCatalogServices(data.services); })
      .catch((error) => { if (!signal.aborted) toast.error(getErrorMessage(error)); });
    api.get("/public/providers", { params: { featured: true, limit: 3 }, signal })
      .then(({ data }) => { if (!signal.aborted) setFeaturedProviders(data.providers); })
      .catch((error) => { if (!signal.aborted) toast.error(getErrorMessage(error)); });
    api.get("/public/providers", { params: { sort: "newest", limit: 3 }, signal })
      .then(({ data }) => { if (!signal.aborted) setRecentProviders(data.providers); })
      .catch((error) => { if (!signal.aborted) toast.error(getErrorMessage(error)); });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    return () => { root.style.scrollBehavior = previousBehavior; };
  }, []);

  return (
    <div className="landing-page">
      <main id="main-content">
        <section className="sh-hero" aria-labelledby="hero-title">
          <HeroBackgroundCarousel categories={categories} />
          <div className="sh-shell sh-hero__inner">
            <div className="sh-hero__copy">
              <Reveal className="sh-hero__content">
                <p className="sh-eyebrow sh-eyebrow--hero"><span /> Local services, trusted expertise</p>
                <h1 id="hero-title">Find Trusted Professionals for Your Everyday Needs</h1>
                <p className="sh-hero__description">Discover trusted local service providers and book the right professional with confidence.</p>
                <ServiceSearch categories={categories} />
                <div className="sh-hero__trust">
                  <span><ShieldCheck size={16} /> Approved professionals</span>
                  <span><LockKeyhole size={15} /> Secure booking requests</span>
                </div>
                <p className="sh-hero__provider-link">Are you a service professional? <Link to={destination}>{ctaLabel}<ArrowUpRight size={15} /></Link></p>
              </Reveal>
            </div>
          </div>
          <a className="sh-hero__scroll" href="#services"><span>Scroll to explore</span><ArrowDown size={15} /></a>
        </section>

        <section className="sh-feature-banner" aria-label="The ServeHub provider journey">
          <div className="sh-shell sh-feature-banner__inner">
            <div className="sh-feature-banner__heading">
              <p>The ServeHub difference</p>
              <h2>One profile.<br />A clearer way forward.</h2>
            </div>
            <ol className="sh-feature-banner__steps">
              {steps.map((step) => (
                <li key={step.number}>
                  <span>{step.number}</span>
                  <div>
                    <strong>{step.title}</strong>
                    <small>{step.description}</small>
                  </div>
                </li>
              ))}
            </ol>
            <Link to="/how-it-works">See how it works <ArrowUpRight size={17} /></Link>
          </div>
        </section>

        <section id="services" className="sh-services sh-section" aria-labelledby="services-title">
          <div className="sh-shell">
            <div className="sh-section-heading sh-section-heading--split">
              <Reveal>
                <p className="sh-eyebrow">Bring your skills into focus</p>
                <h2 id="services-title">One Platform.<br /><span>Many Skills.</span></h2>
              </Reveal>
              <Reveal className="sh-section-heading__aside" delay={100}>
                <p>Whatever your craft, create a profile that brings your services, experience and ambition together.</p>
                <span>Choose your categories in your provider profile <ArrowDown size={15} /></span>
                <Link className="sh-inline-link" to="/categories">Explore all categories <ArrowRight size={16} /></Link>
              </Reveal>
            </div>

            {categories.length
              ? <div className="sh-discovery__grid">{categories.map((category) => <CategoryCard key={category.slug} category={category} compact />)}</div>
              : <EmptyCatalog title={catalogError ? "Categories couldn't be loaded" : "No service categories published yet"}>{catalogError || "Browse the service catalog while new categories are being prepared."}</EmptyCatalog>}
            <p className="sh-services__note"><ShieldCheck size={16} /> Applications are submitted for review by the ServeHub admin team.</p>
          </div>
        </section>

        <section className="sh-public-section sh-public-section--muted" aria-labelledby="featured-services-title">
          <div className="sh-shell">
            <div className="sh-public-section__heading"><div><p className="sh-public-eyebrow">In the spotlight</p><h2 id="featured-services-title">Explore featured expertise.</h2></div><Link className="sh-inline-link" to="/services">Browse all services <ArrowRight size={16} /></Link></div>
            {catalogServices.length ? <SpotlightCarousel services={catalogServices} /> : <EmptyCatalog title="No service highlights published yet">Browse categories to explore professional skills and profiles.</EmptyCatalog>}
          </div>
        </section>

        {featuredProviders.length > 0 && <section className="sh-public-section" aria-labelledby="featured-professionals-title">
          <div className="sh-shell">
            <div className="sh-public-section__heading"><div><p className="sh-public-eyebrow">Featured public profiles</p><h2 id="featured-professionals-title">Approved professionals, in focus.</h2></div><Link className="sh-inline-link" to="/professionals">View directory <ArrowRight size={16} /></Link></div>
            <div className="sh-professional-grid">{featuredProviders.map((provider) => <ProviderCard key={provider.id} provider={provider} />)}</div>
          </div>
        </section>}

        {recentProviders.length > 0 && <section className="sh-public-section sh-public-section--muted" aria-labelledby="recent-professionals-title">
          <div className="sh-shell">
            <div className="sh-public-section__heading"><div><p className="sh-public-eyebrow">Recently approved</p><h2 id="recent-professionals-title">New professional profiles.</h2></div><Link className="sh-inline-link" to="/professionals?sort=newest">See all profiles <ArrowRight size={16} /></Link></div>
            <div className="sh-professional-grid">{recentProviders.map((provider) => <ProviderCard key={provider.id} provider={provider} />)}</div>
          </div>
        </section>}

        <section id="how-it-works" className="sh-journey sh-section" aria-labelledby="journey-title">
          <div className="sh-shell">
            <div className="sh-journey__heading">
              <Reveal>
                <p className="sh-eyebrow">A clear path from day one</p>
                <h2 id="journey-title">Your Journey <span>Starts Here.</span></h2>
              </Reveal>
              <Reveal className="sh-journey__intro" delay={100}>
                <p>ServeHub keeps provider onboarding straightforward, with a transparent review process at every step.</p>
              </Reveal>
            </div>
            <div className="sh-steps">
              {steps.map((step, index) => (
                <Reveal key={step.number} className="sh-step" delay={index * 80}>
                  <div className="sh-step__top"><span>{step.number}</span><span className="sh-step__line" /></div>
                  <h3>{step.title}</h3>
                  <p>{step.description}</p>
                  <span className="sh-step__icon" aria-hidden="true"><ArrowUpRight size={17} /></span>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        <section id="about" className="sh-platform sh-section" aria-labelledby="platform-title">
          <div className="sh-shell sh-platform__grid">
            <div className="sh-platform__copy">
              <Reveal>
                <p className="sh-eyebrow sh-eyebrow--light">Your professional home base</p>
                <h2 id="platform-title">Everything You Need <span>to Get Started.</span></h2>
                <p className="sh-platform__intro">Build a profile that reflects your work, then manage your application and documents in one dedicated space.</p>
              </Reveal>
              <div className="sh-feature-list">
                {features.map(({ icon: Icon, title, description }, index) => (
                  <Reveal key={title} className="sh-feature" delay={index * 45}>
                    <span className="sh-feature__icon"><Icon size={18} /></span>
                    <span><strong>{title}</strong><small>{description}</small></span>
                  </Reveal>
                ))}
              </div>
            </div>

            <Reveal className="sh-workspace-preview">
              <div className="sh-workspace-preview__top">
                <span className="sh-workspace-preview__brand"><span className="sh-mini-mark">S</span> MY WORKSPACE</span>
                <span className="sh-workspace-preview__menu">•••</span>
              </div>
              <div className="sh-workspace-preview__welcome">
                <span className="sh-workspace-preview__avatar"><UserRound size={21} /></span>
                <span><small>YOUR PROVIDER PROFILE</small><strong>Your next step, at a glance.</strong></span>
              </div>
              <div className="sh-workspace-preview__progress">
                <div><span>Application progress</span><strong>In progress</strong></div>
                <div className="sh-workspace-preview__bar"><span /></div>
              </div>
              <div className="sh-workspace-preview__checklist">
                <div className="sh-checklist-item sh-checklist-item--done"><span><Check size={14} /></span><span><strong>Personal information</strong><small>Your profile basics</small></span><b>Complete</b></div>
                <div className="sh-checklist-item sh-checklist-item--done"><span><Check size={14} /></span><span><strong>Skills &amp; experience</strong><small>Your professional details</small></span><b>Complete</b></div>
                <div className="sh-checklist-item sh-checklist-item--review"><span><FileCheck2 size={14} /></span><span><strong>Verification documents</strong><small>For admin review</small></span><b>Secure</b></div>
              </div>
              <div className="sh-workspace-preview__foot"><LockKeyhole size={14} /> Your documents are shared for review, not displayed publicly.</div>
            </Reveal>
          </div>
        </section>

        <section id="verification" className="sh-verification sh-section" aria-labelledby="verification-title">
          <div className="sh-verification__glow" aria-hidden="true" />
          <div className="sh-shell sh-verification__grid">
            <Reveal className="sh-verification__copy">
              <p className="sh-eyebrow sh-eyebrow--hero"><span /> A process built on clarity</p>
              <h2 id="verification-title">Trust Starts <span>With Verification.</span></h2>
              <p>Every application is reviewed by the ServeHub admin team. Your documents stay private, your status stays visible, and any requested updates come with clear remarks.</p>
              <div className="sh-verification__assurances">
                <span><CheckCircle2 size={17} /> Application review</span>
                <span><CheckCircle2 size={17} /> Document verification</span>
                <span><CheckCircle2 size={17} /> Approval or clear next steps</span>
              </div>
            </Reveal>

            <Reveal className="sh-review-card" delay={120}>
              <div className="sh-review-card__header">
                <span className="sh-review-card__icon"><ShieldCheck size={19} /></span>
                <span><small>APPLICATION REVIEW</small><strong>A transparent process</strong></span>
                <span className="sh-review-card__preview">PREVIEW</span>
              </div>
              <div className="sh-review-timeline">
                <div className="sh-review-step sh-review-step--complete">
                  <span className="sh-review-step__marker"><Check size={14} /></span>
                  <span><strong>Application submitted</strong><small>Your profile and details are received</small></span>
                  <b>Received</b>
                </div>
                <div className="sh-review-step sh-review-step--active">
                  <span className="sh-review-step__marker"><FileCheck2 size={14} /></span>
                  <span><strong>Documents reviewed</strong><small>Identity documents checked by admins</small></span>
                  <b>In review</b>
                </div>
                <div className="sh-review-step">
                  <span className="sh-review-step__marker"><BadgeCheck size={14} /></span>
                  <span><strong>Decision shared</strong><small>Outcome and any remarks in your workspace</small></span>
                  <b>Next</b>
                </div>
              </div>
              <div className="sh-review-card__outcomes">
                <span><CheckCircle2 size={15} /> Approved</span>
                <span><ArrowRight size={15} /> Update requested</span>
              </div>
            </Reveal>
          </div>
        </section>

        <section className="sh-public-section" aria-labelledby="faq-title">
          <div className="sh-shell sh-faq">
            <div><p className="sh-public-eyebrow">Good to know</p><h2 id="faq-title">A few common questions.</h2><p>Clear answers about discovery and provider onboarding.</p></div>
            <div className="sh-faq__items">
              <details><summary>Can I book a service through ServeHub?</summary><p>No. ServeHub is an onboarding and profile discovery portal. It does not provide appointment scheduling, orders or payments.</p></details>
              <details><summary>Who can appear in the public professional directory?</summary><p>Only providers with an approved application who have enabled public listing can appear. Private contact details and verification documents are not shown.</p></details>
              <details><summary>What happens after I submit my provider application?</summary><p>An administrator reviews your profile and documents. You can track the status in your workspace and update or resubmit a rejected application.</p></details>
              <details><summary>Are service prices and ratings shown?</summary><p>Only catalog information explicitly configured by ServeHub is displayed. The current directory does not show ratings unless genuine review data is available.</p></details>
            </div>
          </div>
        </section>

        <section id="provider-cta" className="sh-final-cta sh-section" aria-labelledby="cta-title">
          <div className="sh-shell">
            <Reveal className="sh-final-cta__panel">
              <div className="sh-final-cta__glow" aria-hidden="true" />
              <div className="sh-final-cta__copy">
                <p className="sh-eyebrow">Your skills deserve to be seen</p>
                <h2 id="cta-title">Ready to Put Your <span>Skills Forward?</span></h2>
                <p>Create your profile, showcase your experience and take the next step with ServeHub.</p>
              </div>
              <Link to={destination} className="sh-button sh-button--lime">
                {ctaLabel}<ArrowUpRight size={17} />
              </Link>
            </Reveal>
          </div>
        </section>
      </main>
    </div>
  );
}
