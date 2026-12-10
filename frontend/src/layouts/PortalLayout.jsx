import { useEffect, useRef, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { CalendarDays, ChevronDown, ClipboardList, LayoutDashboard, LogOut, Menu, ShieldCheck, Tags, Users, X } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import NotificationBell from "../components/NotificationBell.jsx";
import "./PortalLayout.css";

export default function PortalLayout({ role }) {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef(null);
  const sidebarRef = useRef(null);
  const menuTriggerRef = useRef(null);
  const closeMenuRef = useRef(null);
  const contentRef = useRef(null);
  const [desktop, setDesktop] = useState(() => window.matchMedia("(min-width: 1024px)").matches);
  const drawerOpen = open && !desktop;
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const admin = role === "admin";
  const customer = role === "customer";
  const portalClass = admin ? "portal-admin" : "portal-provider";
  const links = admin
    ? [{ to: "/admin", label: "Overview", icon: LayoutDashboard }, { to: "/admin/providers", label: "Providers", icon: Users }, { to: "/admin/bookings", label: "Bookings", icon: CalendarDays }, { to: "/admin/services", label: "Services", icon: Tags }, { to: "/admin/categories", label: "Categories", icon: Tags }]
    : customer
      ? [{ to: "/customer/bookings", label: "My bookings", icon: ClipboardList }]
      : [{ to: "/provider", label: "Overview", icon: LayoutDashboard }, { to: "/provider/bookings", label: "My bookings", icon: CalendarDays }];

  useEffect(() => {
    const query = window.matchMedia("(min-width: 1024px)");
    function handleResize(event) {
      setDesktop(event.matches);
      if (event.matches) setOpen(false);
    }
    query.addEventListener("change", handleResize);
    return () => query.removeEventListener("change", handleResize);
  }, []);

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => {
    sidebarRef.current.inert = !desktop && !drawerOpen;
    contentRef.current.inert = drawerOpen;
    if (!drawerOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeMenuRef.current?.focus();
    function handleKeys(event) {
      if (event.key === "Escape") setOpen(false);
      if (event.key !== "Tab") return;
      const items = sidebarRef.current.querySelectorAll("a[href], button:not([disabled])");
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    document.addEventListener("keydown", handleKeys);
    return () => {
      document.body.style.overflow = previousOverflow;
      if (contentRef.current) contentRef.current.inert = false;
      document.removeEventListener("keydown", handleKeys);
      menuTriggerRef.current?.focus();
    };
  }, [desktop, drawerOpen]);

  function signOut() {
    setProfileMenuOpen(false);
    logout();
    navigate("/");
  }

  useEffect(() => {
    if (!profileMenuOpen) return undefined;
    function dismissOutside(event) {
      if (!profileMenuRef.current?.contains(event.target)) setProfileMenuOpen(false);
    }
    function dismissOnEscape(event) {
      if (event.key === "Escape") setProfileMenuOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [profileMenuOpen]);

  return (
    <div className={`min-h-screen bg-canvas ${portalClass}`}>
      {drawerOpen && <div aria-hidden="true" className="fixed inset-0 z-30 bg-slate-950/30 lg:hidden" onClick={() => setOpen(false)} />}
      <div id="portal-navigation" ref={sidebarRef} role={drawerOpen ? "dialog" : undefined} aria-modal={drawerOpen || undefined} aria-label={drawerOpen ? "Workspace navigation" : undefined} className={`portal-sidebar fixed inset-y-0 left-0 z-40 flex w-64 max-w-[calc(100%-2rem)] flex-col overflow-y-auto overscroll-contain border-r border-slate-100 bg-white px-5 py-6 transition-transform lg:translate-x-0 ${admin ? "portal-admin__sidebar" : "portal-provider__sidebar"} ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className={`mb-9 flex items-center justify-between${admin ? " portal-admin__brand-row" : " portal-provider__brand-row"}`}>
          <a href="/" className="flex items-center gap-3" aria-label="ServeHub home">
            <span className={admin ? "portal-admin__logo-plate" : "portal-provider__logo-plate"}><img src="/brand/servehub-logo.png" alt="ServeHub" /></span>
          </a>
          <button type="button" ref={closeMenuRef} className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg lg:hidden${admin ? " portal-admin__close" : " portal-provider__close"}`} aria-label="Close menu" onClick={() => setOpen(false)}><X size={20} /></button>
        </div>
        <div className={`mb-3 px-3 text-[11px] font-bold uppercase tracking-[.15em] text-slate-400${admin ? " portal-admin__section-label" : " portal-provider__section-label"}`}>{admin ? "Administration" : "Workspace"}</div>
        <nav className="space-y-1" aria-label="Workspace">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} end onClick={() => setOpen(false)} className={({ isActive }) => admin
              ? `portal-admin__nav-link${isActive ? " portal-admin__nav-link--active" : ""}`
              : `portal-provider__nav-link${isActive ? " portal-provider__nav-link--active" : ""}`}>
              <Icon size={18} />{label}
            </NavLink>
          ))}
        </nav>
        {!admin && !customer && <div className="portal-provider__sidebar-tip mt-auto rounded-2xl p-4">
          <ShieldCheck className="mb-2" size={20} />
          <p className="text-sm font-bold">Your next step starts here.</p>
          <p className="mt-1 text-xs leading-5">Complete your profile to submit it for review.</p>
        </div>}
        <div className={`${admin || customer ? "mt-auto" : "mt-5"} border-t border-slate-100 pt-4${admin ? " portal-admin__account" : " portal-provider__account"}`}>
          <div className="mb-3 flex items-center gap-3 px-2">
            <div className={`grid h-9 w-9 place-items-center rounded-full bg-violet-100 text-sm font-bold text-violet-700${admin ? " portal-admin__avatar" : " portal-provider__avatar"}`}>{user?.name?.slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0"><p className="truncate text-sm font-semibold">{user?.name}</p><p className="text-xs capitalize text-slate-400">{user?.role}</p></div>
          </div>
          <button onClick={signOut} className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-slate-500 hover:bg-slate-50${admin ? " portal-admin__signout" : " portal-provider__signout"}`}><LogOut size={17} />Sign out</button>
        </div>
      </div>
      <div ref={contentRef} className="min-w-0 lg:pl-64">
        <header className={`sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-100 bg-white/90 px-4 backdrop-blur sm:px-8${admin ? " portal-admin__topbar" : " portal-provider__topbar"}`}>
          <button type="button" ref={menuTriggerRef} className={`grid h-11 w-11 shrink-0 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden${admin ? " portal-admin__menu-button" : " portal-provider__menu-button"}`} aria-label="Open menu" aria-controls="portal-navigation" aria-expanded={drawerOpen} onClick={() => setOpen(true)}><Menu size={21} /></button>
          <div className="ml-auto flex min-w-0 items-center gap-2 text-sm text-slate-500 sm:gap-3">
            <NotificationBell />
            {!admin && !customer ? <div ref={profileMenuRef} className="portal-provider__profile-menu">
              <button type="button" className="portal-provider__profile-trigger" aria-expanded={profileMenuOpen} aria-controls="provider-profile-menu" aria-label="Open provider profile menu" onClick={() => setProfileMenuOpen((current) => !current)}>
                <span className="portal-provider__profile-avatar">{user?.name?.slice(0, 1).toUpperCase()}</span>
                <span className="portal-provider__profile-name"><strong>{user?.name?.split(" ")[0]}</strong><small>Provider account</small></span>
                <ChevronDown size={15} aria-hidden="true" />
              </button>
              {profileMenuOpen && <div className="portal-provider__profile-dropdown" id="provider-profile-menu">
                <div className="portal-provider__profile-details"><strong>{user?.name}</strong><span>{user?.email}</span></div>
                <Link to="/provider#profile" onClick={() => setProfileMenuOpen(false)}>My profile</Link>
                <Link to="/provider/bookings" onClick={() => setProfileMenuOpen(false)}>My bookings</Link>
                <Link to="/provider/bookings#availability" onClick={() => setProfileMenuOpen(false)}>Availability</Link>
                <button type="button" onClick={signOut}><LogOut size={15} />Sign out</button>
              </div>}
            </div> : <><span className="hidden shrink-0 sm:inline">Welcome back,</span><strong className="min-w-0 max-w-36 truncate text-ink">{user?.name?.split(" ")[0]}</strong></>}
          </div>
        </header>
        <main className={`mx-auto min-w-0 max-w-7xl px-4 py-5 sm:px-6 sm:py-8 xl:px-8${admin ? " portal-admin__main" : " portal-provider__main"}`}><Outlet /></main>
      </div>
    </div>
  );
}
