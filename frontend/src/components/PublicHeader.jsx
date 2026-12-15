import { ArrowUpRight, Menu, ShieldCheck, X } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export default function PublicHeader() {
  const { user } = useAuth();
  const { pathname, key } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef(null);
  const toggleRef = useRef(null);
  const destination = user ? (user.role === "admin" ? "/admin" : user.role === "customer" ? "/customer/bookings" : "/provider") : "/register";

  function closeMenu() {
    setMenuOpen(false);
  }

  useEffect(() => {
    setMenuOpen(false);
  }, [key]);

  useEffect(() => {
    if (!menuOpen) return;
    function dismissOutside(event) {
      if (!navRef.current?.contains(event.target) && !toggleRef.current?.contains(event.target)) {
        setMenuOpen(false);
      }
    }
    function dismissOnEscape(event) {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      setMenuOpen(false);
      if (navRef.current?.contains(document.activeElement)) toggleRef.current?.focus();
    }
    document.addEventListener("pointerdown", dismissOutside, true);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside, true);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [menuOpen]);

  return (
    <header id="top" className={`sh-header${pathname === "/" ? " sh-header--hero" : ""}`}>
      <div className="sh-utility">
        <div className="sh-shell sh-utility__inner">
          <p className="sh-utility__note">
            <ShieldCheck size={15} aria-hidden="true" />
            Find verified local professionals
          </p>
          <nav className="sh-utility__links" aria-label="Quick links">
            <NavLink to="/how-it-works" onClick={closeMenu}>How it works</NavLink>
            <NavLink to="/become-a-provider" onClick={closeMenu}>
              Become a provider <ArrowUpRight size={13} aria-hidden="true" />
            </NavLink>
          </nav>
        </div>
      </div>
      <div className="sh-shell sh-header__inner">
        <div className="sh-header__top">
          <Link to="/" className="sh-brand" aria-label="ServeHub home" onClick={closeMenu}>
            <span className="sh-brand__plate">
              <img className="sh-brand-mark--on-dark" src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
            </span>
          </Link>

          <button
            type="button"
            ref={toggleRef}
            className="sh-menu-toggle"
            aria-label={menuOpen ? "Close navigation menu" : "Open navigation menu"}
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>

          <nav ref={navRef} id="primary-navigation" className={`sh-nav${menuOpen ? " sh-nav--open" : ""}`} aria-label="Main navigation">
            <NavLink to="/about" onClick={closeMenu}>About Us</NavLink>
            <NavLink to="/services" onClick={closeMenu}>Services</NavLink>
            <NavLink to="/categories" onClick={closeMenu}>Categories</NavLink>
            <NavLink to="/professionals" onClick={closeMenu}>Find Professionals</NavLink>
            <NavLink to="/contact" onClick={closeMenu}>Contact Us</NavLink>
            {!user && <NavLink to="/login" className="sh-nav__login" onClick={closeMenu}>Login</NavLink>}
            <NavLink to={destination} className="sh-button sh-button--nav" onClick={closeMenu}>
              {user ? user.role === "customer" ? "My Bookings" : "Dashboard" : "Register"}<ArrowUpRight size={16} />
            </NavLink>
          </nav>
        </div>
      </div>
    </header>
  );
}
