import { LockKeyhole } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useLocation } from "react-router-dom";
import "./AuthPageFrame.css";

export default function AuthPageFrame({ title, label, description, wide = false, standalone = false, children }) {
  const main = useRef(null);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    main.current?.focus({ preventScroll: true });
  }, [pathname]);

  return (
    <main ref={main} id="main-content" tabIndex={-1} className={`sh-auth${standalone ? " sh-auth--standalone" : ""}`}>
      <div className={`sh-shell sh-auth__shell${wide ? " sh-auth__shell--wide" : ""}`}>
        {standalone && <Link to="/" className="sh-auth__brand" aria-label="ServeHub home">
          <img src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
        </Link>}
        <div className="sh-auth__panel">
          <header className="sh-auth__intro">
            <p className="sh-auth__eyebrow"><LockKeyhole size={15} aria-hidden="true" /> {label}</p>
            <h1>{title}</h1>
            <p>{description}</p>
          </header>
          <div className="sh-auth__content">{children}</div>
        </div>
      </div>
    </main>
  );
}
