import { ArrowLeft, ArrowUpRight, Check, LockKeyhole, ShieldCheck } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../services/api.js";
import "./LoginPage.css";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAdminLogin = location.pathname === "/admin/login";
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, formState: { errors } } = useForm();

  async function submit(values) {
    setBusy(true);
    try {
      const user = await login(values);
      toast.success("Welcome back!");
      const safeDestination = location.state?.from?.pathname;
      navigate(safeDestination || (user.role === "admin" ? "/admin" : "/provider"), { replace: true });
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally { setBusy(false); }
  }

  return (
    <main id="main-content" className="sh-login">
      <section className="sh-login__story" aria-labelledby="login-story-title">
        <div className="sh-login__glow sh-login__glow--top" aria-hidden="true" />
        <div className="sh-login__glow sh-login__glow--bottom" aria-hidden="true" />
        <Link to="/" className="sh-login__brand" aria-label="ServeHub home">
          <span className="sh-login__brand-plate">
            <img src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
          </span>
          <span>Provider onboarding</span>
        </Link>

        <div className="sh-login__story-copy">
          <p className="sh-login__eyebrow"><span /> {isAdminLogin ? "Secure administrator access" : "Your provider portal awaits"}</p>
          <h1 id="login-story-title">{isAdminLogin ? <>Review applications with <span>confidence and care.</span></> : <>Your next opportunity is <span>just around the corner.</span></>}</h1>
          <p className="sh-login__story-description">
            {isAdminLogin
              ? "Sign in to review provider applications, verify documents and manage decisions."
              : "Sign in to manage your professional profile, keep track of your application and continue your ServeHub journey."}
          </p>
          <ul className="sh-login__benefits">
            {isAdminLogin ? <>
              <li><Check size={15} /> Review provider profiles and submissions</li>
              <li><Check size={15} /> Verify documents securely</li>
              <li><Check size={15} /> Record clear approval decisions</li>
            </> : <>
              <li><Check size={15} /> Your profile and service details</li>
              <li><Check size={15} /> Application status and review notes</li>
              <li><Check size={15} /> A private space for verification documents</li>
            </>}
          </ul>
        </div>

        <div className="sh-login__preview" aria-label="Illustration of the provider workspace">
          <div className="sh-login__preview-header">
            <span className="sh-login__preview-icon"><ShieldCheck size={17} /></span>
            <span><small>SERVEHUB WORKSPACE</small><strong>Your application, all in one place</strong></span>
            <span className="sh-login__preview-label">PREVIEW</span>
          </div>
          <div className="sh-login__preview-items">
            <span><i className="sh-login__preview-dot sh-login__preview-dot--mint" />Profile</span>
            <span><i className="sh-login__preview-dot sh-login__preview-dot--lime" />Application</span>
            <span><i className="sh-login__preview-dot sh-login__preview-dot--soft" />Documents</span>
          </div>
        </div>

        <p className="sh-login__privacy"><LockKeyhole size={14} /> Private provider access. Clear application updates.</p>
      </section>

      <section className="sh-login__main" aria-labelledby="login-form-title">
        <div className="sh-login__form-wrap">
          <Link to="/" className="sh-login__back"><ArrowLeft size={16} /> Back to home</Link>
          <div className="sh-login__form-heading">
            <span className="sh-login__form-icon"><LockKeyhole size={21} /></span>
            <p className="sh-login__form-eyebrow">{isAdminLogin ? "Administrator account" : "Your ServeHub account"}</p>
            <h2 id="login-form-title">{isAdminLogin ? "Admin sign in." : "Welcome back."}</h2>
            <p>{isAdminLogin ? "Sign in to continue to the admin dashboard." : "Sign in to continue to your provider workspace."}</p>
          </div>

          <form onSubmit={handleSubmit(submit)} className="sh-login__form">
            <label className="sh-login__field">
              <span>Email address</span>
              <input
                className="sh-login__input"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "login-email-error" : undefined}
                {...register("email", { required: "Email is required" })}
              />
              {errors.email && <span id="login-email-error" className="sh-login__error">{errors.email.message}</span>}
            </label>

            <label className="sh-login__field">
              <span>Password</span>
              <input
                className="sh-login__input"
                type="password"
                autoComplete="current-password"
                placeholder="Your password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "login-password-error" : undefined}
                {...register("password", { required: "Password is required" })}
              />
              {errors.password && <span id="login-password-error" className="sh-login__error">{errors.password.message}</span>}
            </label>

            <button type="submit" disabled={busy} className="sh-login__submit">
              {busy ? "Signing in…" : "Sign in"}
              {!busy && <ArrowUpRight size={17} />}
            </button>
          </form>

          {!isAdminLogin && <p className="sh-login__signup">New to ServeHub? <Link to="/register">Create an account <ArrowUpRight size={13} /></Link></p>}
          {isAdminLogin && <p className="sh-login__signup">Provider? <Link to="/login">Sign in to your provider account <ArrowUpRight size={13} /></Link></p>}
          <p className="sh-login__form-privacy"><LockKeyhole size={13} /> Your account is protected with secure sign-in.</p>
        </div>
      </section>
    </main>
  );
}
