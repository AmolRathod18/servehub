import { Eye, EyeOff } from "lucide-react";
import { useId, useState } from "react";

export default function AuthPasswordField({ label, autoComplete, placeholder, registration, error }) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const Icon = shown ? EyeOff : Eye;
  return (
    <div className="sh-auth__field">
      <label htmlFor={id}>{label}</label>
      <div className="sh-auth__password">
        <input id={id} className="sh-auth__input" type={shown ? "text" : "password"}
          autoComplete={autoComplete} placeholder={placeholder}
          aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined} {...registration} />
        <button type="button" className="sh-auth__toggle" onClick={() => setShown((open) => !open)}
          aria-label={`${shown ? "Hide" : "Show"} ${label.toLowerCase()}`} aria-controls={id}>
          <Icon size={19} aria-hidden="true" />
        </button>
      </div>
      {error && <span id={`${id}-error`} className="sh-auth__error">{error}</span>}
    </div>
  );
}
