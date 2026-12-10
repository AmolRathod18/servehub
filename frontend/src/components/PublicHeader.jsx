import { ArrowUpRight, Menu, X } from "lucide-react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";

export default function PublicHeader() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const headerRef = useRef(null);
  const toggleRef = useRef(null);
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return undefined;
    function dismissOutside(event) {
      if (!headerRef.current?.contains(event.target)) setMenuOpen(false);
    }
    function dismissOnEscape(event) {
      if (event.key === "Escape") {
        setMenuOpen(false);
        toggleRef.current?.focus();
      }
    }
    const wideScreen = window.matchMedia("(min-width: 951px)");
    function handleResize(event) { if (event.matches) setMenuOpen(false); }
    wideScreen.addEventListener("change", handleResize);
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      wideScreen.removeEventListener("change", handleResize);
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [menuOpen]);
  const destination = user ? (user.role === "admin" ? "/admin" : user.role === "customer" ? "/customer/bookings" : "/provider") : "/register";

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header ref={headerRef} id="top" className={`sh-header${pathname === "/" ? " sh-header--hero" : ""}`}>
      <div className="sh-shell sh-header__inner">
        <div className="sh-header__top">
          <Link to="/" className="sh-brand" aria-label="ServeHub home" onClick={closeMenu}>
            <span className="sh-brand__plate">
              <img src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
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

          <nav id="primary-navigation" className={`sh-nav${menuOpen ? " sh-nav--open" : ""}`} aria-label="Main navigation">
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
