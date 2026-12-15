import { ArrowUpRight } from "lucide-react";
import { Link } from "react-router-dom";

const publicEmail = import.meta.env.VITE_PUBLIC_CONTACT_EMAIL || "amolrathod5655@gmail.com";

export default function PublicFooter() {
  return (
    <footer className="sh-footer">
      <svg className="sh-footer__wordmark" aria-hidden="true" focusable="false">
        <defs>
          <text id="sh-footer-lettering" x="600" y="168" textAnchor="middle" textLength="1150" lengthAdjust="spacingAndGlyphs">SERVEHUB</text>
        </defs>
        <svg className="sh-footer__wordmark--wide" width="100%" height="100%" viewBox="0 29 1200 151" preserveAspectRatio="none">
          <use href="#sh-footer-lettering" />
        </svg>
        <svg className="sh-footer__wordmark--tall" width="100%" height="100%" viewBox="0 0 151 1200" preserveAspectRatio="none">
          <use href="#sh-footer-lettering" transform="translate(-29 1200) rotate(-90)" />
        </svg>
      </svg>
      <div className="sh-shell">
        <div className="sh-footer__main">
          <div className="sh-footer__brand">
            <Link to="/" className="sh-brand sh-brand--footer" aria-label="ServeHub home">
              <span className="sh-brand__plate">
                <img className="sh-brand-mark--on-dark" src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
              </span>
              <span className="sh-brand__caption">Provider onboarding</span>
            </Link>
            <p>A dedicated place to explore service expertise and follow provider applications through review.</p>
          </div>
          <div className="sh-footer__links">
            <div>
              <span className="sh-footer__label">Explore</span>
              <Link to="/about">About Us</Link>
              <Link to="/services">Services</Link>
              <Link to="/categories">Categories</Link>
              <Link to="/how-it-works">How It Works</Link>
              <Link to="/professionals">Find Professionals</Link>
            </div>
            <div>
              <span className="sh-footer__label">Information</span>
              <Link to="/contact">Contact Us</Link>
              <Link to="/privacy">Privacy</Link>
              <Link to="/terms">Terms</Link>
            </div>
            <div>
              <span className="sh-footer__label">Your account</span>
              <Link to="/login">Account login</Link>
              <Link to="/admin/login">Admin login</Link>
              <Link to="/register">Register as a provider</Link>
            </div>
          </div>
          <div className="sh-footer__cta">
            <span className="sh-footer__label">Start with ServeHub</span>
            <p>Bring your skills and experience into focus.</p>
            <Link to="/become-a-provider" className="sh-footer__cta-link">Become a provider<ArrowUpRight size={15} /></Link>
            <a className="sh-footer__email" href={`mailto:${publicEmail}`}>{publicEmail}</a>
          </div>
        </div>
        <div className="sh-footer__bottom">
          <span>© {new Date().getFullYear()} ServeHub. All rights reserved.</span>
          <span className="sh-footer__bottom-note">Provider onboarding · Admin-reviewed applications</span>
          <a href="#top">Back to top <ArrowUpRight size={14} /></a>
        </div>
      </div>
    </footer>
  );
}
