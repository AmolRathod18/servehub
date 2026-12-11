import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useAuth } from "../context/AuthContext.jsx";
import AuthPageFrame from "../layouts/AuthPageFrame.jsx";
import AuthPasswordField from "../components/AuthPasswordField.jsx";
import api, { getErrorMessage } from "../services/api.js";

// Reset endpoints are public. Do not attach existing session credentials.
const recoveryRequest = { headers: { Authorization: false } };

export function ForgotPasswordPage() {
  const [error, setError] = useState("");
  const [result, setResult] = useState("");
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  async function requestLink({ email }) {
    setError("");
    try {
      const { data } = await api.post("/auth/forgot-password", { email: email.trim() }, recoveryRequest);
      setResult(data.message);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  return <AuthPageFrame standalone label="Account recovery" title="Forgot your password?" description="Enter the email address you use for your ServeHub account.">
    {result ? <div className="sh-auth__success" role="status"><strong>Check your email</strong><p>{result}</p></div>
      : <form noValidate className="sh-auth__form" onSubmit={handleSubmit(requestLink)}>
        {error && <p className="sh-auth__error sh-auth__error--server" role="alert">{error}</p>}
        <label className="sh-auth__field">
          <span>Email address</span>
          <input type="email" className="sh-auth__input" autoComplete="email" placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "recovery-email-error" : undefined}
            {...register("email", { required: "Email is required", maxLength: 254, pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address" } })} />
          {errors.email && <span className="sh-auth__error" id="recovery-email-error">{errors.email.message || "Email address is too long"}</span>}
        </label>
        <button type="submit" className="sh-auth__submit" disabled={isSubmitting}>{isSubmitting ? "Requesting…" : "Send reset link"}</button>
      </form>}
    <div className="sh-auth__links">
      <p><Link to="/login">Back to sign in</Link></p>
      <p>Use Google to sign in? You can still choose <strong>Continue with Google</strong> on the sign-in page.</p>
    </div>
  </AuthPageFrame>;
}

export function ResetPasswordPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const token = new URLSearchParams(location.hash.slice(1)).get("token") || "";
  const validLink = /^[a-f0-9]{64}$/.test(token);
  const [error, setError] = useState("");
  const { getValues, register, handleSubmit, formState: { errors, isSubmitting } } = useForm();

  async function updatePassword({ password }) {
    if (!validLink) return;
    setError("");
    try {
      await api.post("/auth/reset-password", { token, password }, recoveryRequest);
      logout();
      navigate("/login", { replace: true, state: { passwordReset: true } });
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  return <AuthPageFrame standalone label="Account recovery" title="Create a new password" description="Choose a new password for your ServeHub account.">
    {validLink ? <form noValidate className="sh-auth__form" onSubmit={handleSubmit(updatePassword)}>
      {error && <p className="sh-auth__error sh-auth__error--server" role="alert">{error}</p>}
      <AuthPasswordField label="New password" autoComplete="new-password" placeholder="At least 8 characters"
        registration={register("password", {
          required: "Enter a new password",
          minLength: { value: 8, message: "Use at least 8 characters" },
          validate: (value) => new TextEncoder().encode(value).length <= 72 || "Choose a shorter password"
        })} error={errors.password?.message} />
      <AuthPasswordField label="Confirm new password" autoComplete="new-password" placeholder="Re-enter your password"
        registration={register("confirmPassword", { required: "Confirm your password", validate: (value) => value === getValues("password") || "Passwords don’t match" })}
        error={errors.confirmPassword?.message} />
      <button type="submit" className="sh-auth__submit" disabled={isSubmitting}>{isSubmitting ? "Updating…" : "Update password"}</button>
    </form> : <p className="sh-auth__error sh-auth__error--server" role="alert">This reset link is missing or invalid. Request a new one.</p>}
    <div className="sh-auth__links"><p><Link to="/forgot-password">Request a new link</Link></p><p><Link to="/login">Back to sign in</Link></p></div>
  </AuthPageFrame>;
}
