import { ArrowUpRight, Menu, X } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import LocationPicker from "./LocationPicker.jsx";
import ServiceSearch from "./ServiceSearch.jsx";

export default function PublicHeader() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const destination = user ? (user.role === "admin" ? "/admin" : "/provider") : "/register";
  const isAccountPage = ["/login", "/admin/login", "/register"].includes(pathname);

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
            <NavLink to="/about" onClick={closeMenu}>About Us</NavLink>
            <NavLink to="/services" onClick={closeMenu}>Services</NavLink>
            <NavLink to="/categories" onClick={closeMenu}>Categories</NavLink>
            <NavLink to="/professionals" onClick={closeMenu}>Find Professionals</NavLink>
            <NavLink to="/contact" onClick={closeMenu}>Contact Us</NavLink>
            {!user && <NavLink to="/login" className="sh-nav__login" onClick={closeMenu}>Login</NavLink>}
            <NavLink to={destination} className="sh-button sh-button--nav" onClick={closeMenu}>
              {user ? "Dashboard" : "Register"}<ArrowUpRight size={16} />
            </NavLink>
          </nav>
        </div>
        {!isAccountPage && <div className="sh-header__tools">
          <LocationPicker />
          <ServiceSearch compact />
        </div>}
      </div>
    </header>
  );
}
