import { ArrowUpRight, Menu, X } from "lucide-react";
import { Link } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import LocationPicker from "./LocationPicker.jsx";
import ServiceSearch from "./ServiceSearch.jsx";

export default function PublicHeader() {
  const { user } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const destination = user ? (user.role === "admin" ? "/admin" : "/provider") : "/register";
  const ctaLabel = user ? "Dashboard" : "Become a Provider";
  const loginPath = user ? destination : "/login";

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header id="top" className="sh-header">
      <div className="sh-shell sh-header__inner">
        <div className="sh-header__top">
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
            <Link to="/" onClick={closeMenu}>Home</Link>
            <Link to="/about" onClick={closeMenu}>About</Link>
            <Link to="/services" onClick={closeMenu}>Services</Link>
            <Link to="/how-it-works" onClick={closeMenu}>How It Works</Link>
            <Link to={loginPath} className="sh-nav__login" onClick={closeMenu}>{user ? "Dashboard" : "Login"}</Link>
            <Link to={destination} className="sh-button sh-button--nav" onClick={closeMenu}>
              {ctaLabel}<ArrowUpRight size={16} />
            </Link>
            {!user && <Link to="/admin/login" className="sh-nav__admin-login" onClick={closeMenu}>Admin login</Link>}
          </nav>
        </div>
        <div className="sh-header__tools">
          <LocationPicker />
          <ServiceSearch compact />
        </div>
      </div>
    </header>
  );
}
