import { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  FileCheck2,
  LockKeyhole,
  Menu,
  ShieldCheck,
  Sparkles,
  UserRound,
  X
} from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import "./LandingPage.css";

const services = [
  {
    name: "Home cleaning",
    detail: "Make every space feel its best.",
    image: "photo-1581578731548-c64695cc6952",
    alt: "A professional preparing a clean, welcoming home",
    className: "sh-service--cleaning"
  },
  {
    name: "Electrical",
    detail: "Skilled hands. Safer homes.",
    image: "photo-1621905251918-48416bd8575a",
    alt: "An electrical professional working on a home installation",
    className: "sh-service--electrical"
  },
  {
    name: "Beauty & wellness",
    detail: "Care, craft and a personal touch.",
    image: "photo-1522335789203-aabd1fc54bc9",
    alt: "A beauty professional preparing tools for a client",
    className: "sh-service--beauty"
  },
  {
    name: "Plumbing",
    detail: "Experience you can trust, one repair at a time.",
    image: "photo-1607472586893-edb57bdc0e39",
    alt: "A plumbing professional working with fittings and hand tools",
    className: "sh-service--plumbing"
  }
];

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

function ServiceTile({ service, destination }) {
  return (
    <article className={`sh-service ${service.className}`}>
      <Link to={destination} className="sh-service__link" aria-label={`Add ${service.name} to your ServeHub profile`}>
        <img
          src={`https://images.unsplash.com/${service.image}?auto=format&fit=crop&w=1200&q=82`}
          alt={service.alt}
          loading="lazy"
          decoding="async"
        />
        <span className="sh-service__overlay" aria-hidden="true" />
        <span className="sh-service__copy">
          <span className="sh-service__eyebrow">A place for your craft</span>
          <span className="sh-service__title">{service.name}</span>
          <span className="sh-service__detail">{service.detail}</span>
        </span>
        <span className="sh-service__arrow" aria-hidden="true"><ArrowUpRight size={20} /></span>
      </Link>
    </article>
  );
}

export default function LandingPage() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const destination = user ? (user.role === "admin" ? "/admin" : "/provider") : "/register";
  const ctaLabel = user ? "Go to your dashboard" : "Become a Provider";

  useEffect(() => {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    return () => { root.style.scrollBehavior = previousBehavior; };
  }, []);

  useEffect(() => {
    if (!menuOpen) return undefined;
    function handleKeyDown(event) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [menuOpen]);

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <div className="landing-page">
      <a className="sh-skip-link" href="#main-content">Skip to content</a>

      <header id="top" className="sh-header">
        <div className="sh-shell sh-header__inner">
          <Link to="/" className="sh-brand" aria-label="ServeHub home" onClick={closeMenu}>
            <span className="sh-brand__plate">
              <img src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
            </span>
            <span className="sh-brand__caption">Provider onboarding</span>
          </Link>

          <button
            type="button"
            className="sh-menu-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          <nav id="primary-navigation" className={`sh-nav${menuOpen ? " sh-nav--open" : ""}`} aria-label="Main navigation">
            <a href="#top" onClick={closeMenu}>Home</a>
            <a href="#about" onClick={closeMenu}>About</a>
            <a href="#services" onClick={closeMenu}>Services</a>
            <a href="#how-it-works" onClick={closeMenu}>How It Works</a>
            <Link to={user ? destination : "/login"} className="sh-nav__login" onClick={closeMenu}>
              {user ? "Dashboard" : "Login"}
            </Link>
            <Link to={destination} className="sh-button sh-button--nav" onClick={closeMenu}>
              {ctaLabel}<ArrowUpRight size={16} />
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content">
        <section className="sh-hero" aria-labelledby="hero-title">
          <div className="sh-hero__glow sh-hero__glow--one" aria-hidden="true" />
          <div className="sh-hero__glow sh-hero__glow--two" aria-hidden="true" />
          <div className="sh-shell sh-hero__inner">
            <div className="sh-hero__copy">
              <Reveal className="sh-hero__content">
                <p className="sh-eyebrow sh-eyebrow--hero"><span /> A better beginning for your work</p>
                <h1 id="hero-title">Your Skills.<br />Your Profile.<br /><span>Your Next Opportunity.</span></h1>
                <p className="sh-hero__description">
                  Join ServeHub, build your professional profile, showcase your expertise and get verified through a simple, transparent onboarding process.
                </p>
                <div className="sh-hero__actions">
                  <Link to={destination} className="sh-button sh-button--lime">
                    {ctaLabel}<ArrowUpRight size={17} />
                  </Link>
                  <a className="sh-button sh-button--outline" href="#services">
                    Explore Services<ArrowDown size={16} />
                  </a>
                </div>
                <div className="sh-hero__trust">
                  <span><ShieldCheck size={16} /> Admin-reviewed applications</span>
                  <span><LockKeyhole size={15} /> Private document review</span>
                </div>
              </Reveal>
            </div>

            <div className="sh-hero__visual" aria-label="Illustration of the provider onboarding workspace">
              <div className="sh-hero__visual-grid" aria-hidden="true" />
              <div className="sh-hero__orbit sh-hero__orbit--outer" aria-hidden="true" />
              <div className="sh-hero__orbit sh-hero__orbit--inner" aria-hidden="true" />
              <div className="sh-profile-card">
                <div className="sh-profile-card__top">
                  <span className="sh-profile-card__brand"><span className="sh-mini-mark">S</span> SERVEHUB <span>/</span> YOUR PROFILE</span>
                  <span className="sh-preview-label">PREVIEW</span>
                </div>
                <div className="sh-profile-card__person">
                  <div className="sh-avatar"><UserRound size={25} /></div>
                  <div>
                    <span className="sh-profile-card__name">Your professional profile</span>
                    <span className="sh-profile-card__role">Provider workspace</span>
                  </div>
                  <BadgeCheck className="sh-profile-card__badge" size={21} />
                </div>
                <div className="sh-profile-card__completion">
                  <div><span>Profile completion</span><strong>82%</strong></div>
                  <div className="sh-progress"><span /></div>
                </div>
                <div className="sh-profile-card__fields">
                  <div><span>YOUR CATEGORY</span><strong>Home services</strong></div>
                  <div><span>EXPERIENCE</span><strong>Skills &amp; experience</strong></div>
                </div>
                <div className="sh-profile-card__document">
                  <span className="sh-document-icon"><FileCheck2 size={18} /></span>
                  <span><strong>Verification documents</strong><small>Shared securely for review</small></span>
                  <CheckCircle2 size={17} className="sh-document-check" />
                </div>
              </div>

              <div className="sh-status-float">
                <span className="sh-status-float__icon"><ShieldCheck size={17} /></span>
                <span><small>APPLICATION STATUS</small><strong><i /> Under admin review</strong></span>
              </div>
              <div className="sh-review-float">
                <span className="sh-review-float__icon"><Check size={16} /></span>
                <span><strong>Clear next steps</strong><small>Track updates in your workspace</small></span>
              </div>
              <p className="sh-hero__visual-caption">One place to build your profile and follow your application.</p>
            </div>
          </div>
          <a className="sh-hero__scroll" href="#services"><span>Scroll to explore</span><ArrowDown size={15} /></a>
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
              </Reveal>
            </div>

            <div className="sh-services__grid">
              {services.map((service, index) => (
                <Reveal key={service.name} className={service.className} delay={index * 70}>
                  <ServiceTile service={service} destination={destination} />
                </Reveal>
              ))}
            </div>
            <p className="sh-services__note"><ShieldCheck size={16} /> Applications are submitted for review by the ServeHub admin team.</p>
          </div>
        </section>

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

        <section id="contact" className="sh-final-cta sh-section" aria-labelledby="cta-title">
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

      <footer className="sh-footer">
        <div className="sh-shell">
          <div className="sh-footer__main">
            <div className="sh-footer__brand">
              <Link to="/" className="sh-brand sh-brand--footer" aria-label="ServeHub home">
                <span className="sh-brand__plate">
                  <img src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
                </span>
                <span className="sh-brand__caption">Provider onboarding</span>
              </Link>
              <p>A dedicated place to build your professional profile and follow your application through review.</p>
            </div>
            <div className="sh-footer__links">
              <div>
                <span className="sh-footer__label">Explore</span>
                <a href="#about">About</a>
                <a href="#services">Services</a>
                <a href="#how-it-works">How It Works</a>
                <a href="#verification">Verification</a>
              </div>
              <div>
                <span className="sh-footer__label">Your account</span>
                <Link to="/login">Login</Link>
                <Link to="/register">Register</Link>
                <a href="#contact">Contact</a>
              </div>
            </div>
            <div className="sh-footer__cta">
              <span className="sh-footer__label">Start with ServeHub</span>
              <p>Bring your skills and experience into focus.</p>
              <Link to={destination} className="sh-footer__cta-link">{ctaLabel}<ArrowUpRight size={15} /></Link>
            </div>
          </div>
          <div className="sh-footer__bottom">
            <span>© {new Date().getFullYear()} ServeHub. All rights reserved.</span>
            <span className="sh-footer__bottom-note">Provider onboarding · Admin-reviewed applications</span>
            <a href="#top">Back to top <ArrowUpRight size={14} /></a>
          </div>
        </div>
      </footer>
    </div>
  );
}
