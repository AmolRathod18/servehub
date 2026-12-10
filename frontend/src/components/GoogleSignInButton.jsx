import { useEffect, useRef, useState } from "react";
import "./GoogleSignInButton.css";

const GOOGLE_IDENTITY_SCRIPT = "https://accounts.google.com/gsi/client";
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
export const isGoogleSignInConfigured = Boolean(googleClientId);
let googleScriptPromise;

function loadGoogleIdentityServices() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id);
  if (googleScriptPromise) return googleScriptPromise;

  googleScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GOOGLE_IDENTITY_SCRIPT;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.accounts?.id) resolve(window.google.accounts.id);
      else {
        script.remove();
        googleScriptPromise = undefined;
        reject(new Error("Google Identity Services did not initialize"));
      }
    };
    script.onerror = () => {
      script.remove();
      googleScriptPromise = undefined;
      reject(new Error("Google Identity Services could not be loaded"));
    };
    document.head.appendChild(script);
  });

  return googleScriptPromise;
}

export default function GoogleSignInButton({ onCredential, disabled = false }) {
  const buttonRef = useRef(null);
  const onCredentialRef = useRef(onCredential);
  const disabledRef = useRef(disabled);
  const [loadError, setLoadError] = useState("");

  onCredentialRef.current = onCredential;
  disabledRef.current = disabled;

  useEffect(() => {
    if (!googleClientId) return undefined;
    let active = true;

    loadGoogleIdentityServices()
      .then((identityServices) => {
        if (!active || !buttonRef.current) return;
        identityServices.initialize({
          client_id: googleClientId,
          auto_select: false,
          callback: ({ credential }) => {
            if (disabledRef.current) return;
            if (typeof credential !== "string" || !credential) {
              setLoadError("Google did not return a credential. Please try again.");
              return;
            }
            onCredentialRef.current(credential);
          }
        });
        const width = Math.min(buttonRef.current.clientWidth || 360, 400);
        buttonRef.current.replaceChildren();
        identityServices.renderButton(buttonRef.current, {
          type: "standard",
          theme: "outline",
          size: "large",
          text: "continue_with",
          shape: "rectangular",
          logo_alignment: "left",
          width: String(width)
        });
      })
      .catch(() => {
        if (active) setLoadError("Google sign-in could not be loaded. Check your connection and try again.");
      });

    return () => {
      active = false;
      buttonRef.current?.replaceChildren();
    };
  }, []);

  return (
    <div className={`sh-google-signin${disabled ? " sh-google-signin--disabled" : ""}`} aria-disabled={disabled}>
      {googleClientId ? (
        <div className="sh-google-signin__mount" ref={buttonRef}>
          <span className="sh-google-signin__status">Loading Google sign-in…</span>
        </div>
      ) : (
        <p className="sh-google-signin__status" role="status">Google sign-in is not configured for this environment.</p>
      )}
      {loadError && <p className="sh-google-signin__error" role="alert">{loadError}</p>}
    </div>
  );
}
