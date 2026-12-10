import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../services/api.js";
import { getAuthDestination } from "../services/authNavigation.js";
import GoogleSignInButton, { isGoogleSignInConfigured } from "../components/GoogleSignInButton.jsx";
import AuthPageFrame from "../layouts/AuthPageFrame.jsx";
import AuthPasswordField from "../components/AuthPasswordField.jsx";

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdminLogin = location.pathname === "/admin/login";
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [newAccountRole, setNewAccountRole] = useState("customer");
  const { register, handleSubmit, formState: { errors } } = useForm();

  async function submit(values) {
    setSubmitError("");
    setBusy(true);
    try {
      const user = await login(values);
      toast.success("Welcome back!");
      navigate(getAuthDestination(user.role, location.state?.from), { replace: true });
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally { setBusy(false); }
  }

  async function submitGoogleCredential(credential) {
    setSubmitError("");
    setGoogleBusy(true);
    try {
      const user = await loginWithGoogle({ credential, role: newAccountRole });
      toast.success("Signed in with Google.");
      navigate(getAuthDestination(user.role, location.state?.from), { replace: true });
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally { setGoogleBusy(false); }
  }

  return (
    <AuthPageFrame
      standalone={isAdminLogin}
      label={isAdminLogin ? "ServeHub administration" : "Your ServeHub account"}
      title={isAdminLogin ? "Admin sign in" : "Sign in"}
      description={isAdminLogin ? "Sign in to review applications and manage approvals." : "Access your bookings, profile, and service requests."}
    >
      <form noValidate onSubmit={handleSubmit(submit)} className="sh-auth__form">
        {!isAdminLogin && location.state?.passwordReset && <p className="sh-auth__success" role="status">Password updated. Sign in with your new password.</p>}
        {submitError && <p className="sh-auth__error sh-auth__error--server" role="alert">{submitError}</p>}
        <label className="sh-auth__field">
          <span>Email address</span>
          <input
            className="sh-auth__input"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            {...register("email", { required: "Email is required", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address" } })}
          />
          {errors.email && <span id="login-email-error" className="sh-auth__error">{errors.email.message}</span>}
        </label>

        <AuthPasswordField label="Password" autoComplete="current-password" placeholder="Your password"
          registration={register("password", { required: "Password is required" })}
          error={errors.password?.message} />

        {!isAdminLogin && <Link to="/forgot-password" className="sh-auth__recovery-link">Forgot password?</Link>}

        <button type="submit" disabled={busy || googleBusy} className="sh-auth__submit">
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>

      {!isAdminLogin && isGoogleSignInConfigured && <>
        <div className="sh-google-divider" role="separator" aria-label="Or continue with Google"><span>OR</span></div>
        <details className="sh-auth__google-role">
          <summary>New to ServeHub? Choose a role for Google sign-in</summary>
          <fieldset>
            <legend className="sr-only">Role for a new account</legend>
            <label><input type="radio" name="google-account-role" value="customer" checked={newAccountRole === "customer"} onChange={() => setNewAccountRole("customer")} />Customer</label>
            <label><input type="radio" name="google-account-role" value="provider" checked={newAccountRole === "provider"} onChange={() => setNewAccountRole("provider")} />Provider</label>
          </fieldset>
          <p>New Google accounts default to Customer. Existing accounts keep their role.</p>
        </details>
        <GoogleSignInButton onCredential={submitGoogleCredential} disabled={busy || googleBusy} />
      </>}
      <div className="sh-auth__links">
        {isAdminLogin ? <p>Not an admin? <Link to="/login">Go to regular sign-in</Link></p> : <>
          <p>New to ServeHub? <Link to="/register/customer" state={location.state}>Create a customer account</Link> or <Link to="/register" state={location.state}>register as a provider</Link>.</p>
          <p>Need help signing in? <Link to="/contact">Contact ServeHub</Link>.</p>
        </>}
      </div>
    </AuthPageFrame>
  );
}
