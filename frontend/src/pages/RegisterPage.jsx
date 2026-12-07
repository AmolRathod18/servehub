import { ArrowLeft, ArrowUpRight, Check, LockKeyhole, ShieldCheck, UserRoundPlus } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../services/api.js";
import "./RegisterPage.css";

export default function RegisterPage() {
  const { register: createAccount } = useAuth();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const { register, handleSubmit, watch, formState: { errors } } = useForm();
  const password = watch("password");

  async function submit(values) {
    setBusy(true);
    try {
      await createAccount({ name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim(), password: values.password });
      toast.success("Account created. Let's complete your profile.");
      navigate("/provider", { replace: true });
    } catch (error) { toast.error(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  return (
    <main id="main-content" className="sh-register">
      <section className="sh-register__story" aria-labelledby="register-story-title">
        <div className="sh-register__glow sh-register__glow--top" aria-hidden="true" />
        <div className="sh-register__glow sh-register__glow--bottom" aria-hidden="true" />
        <Link to="/" className="sh-register__brand" aria-label="ServeHub home">
          <span className="sh-register__brand-plate">
            <img src="/brand/servehub-logo.png" alt="ServeHub" width="1000" height="151" />
          </span>
          <span>Provider onboarding</span>
        </Link>

        <div className="sh-register__story-copy">
          <p className="sh-register__eyebrow"><span /> A better beginning for your work</p>
          <h1 id="register-story-title">Your skills deserve <span>to be seen.</span></h1>
          <p className="sh-register__story-description">
            Build your professional profile, share your experience and take the first step through a clear, admin-reviewed process.
          </p>
          <ul className="sh-register__benefits">
            <li><Check size={15} /> A profile shaped around your work</li>
            <li><Check size={15} /> Private document verification</li>
            <li><Check size={15} /> Application updates in one place</li>
          </ul>
        </div>

        <div className="sh-register__preview" aria-label="Illustration of the onboarding steps">
          <div className="sh-register__preview-heading">
            <span className="sh-register__preview-icon"><ShieldCheck size={17} /></span>
            <span><small>YOUR SERVEHUB JOURNEY</small><strong>A clear path from profile to review</strong></span>
            <span className="sh-register__preview-count">01 / 03</span>
          </div>
          <div className="sh-register__preview-steps">
            <span className="sh-register__preview-step sh-register__preview-step--active"><i />Create your profile</span>
            <span className="sh-register__preview-step"><i />Submit your details</span>
            <span className="sh-register__preview-step"><i />Get verified</span>
          </div>
        </div>

        <p className="sh-register__privacy"><LockKeyhole size={14} /> Your information is handled securely throughout onboarding.</p>
      </section>

      <section className="sh-register__main" aria-labelledby="register-form-title">
        <div className="sh-register__form-wrap">
          <Link to="/" className="sh-register__back"><ArrowLeft size={16} /> Back to home</Link>
          <div className="sh-register__form-heading">
            <span className="sh-register__form-icon"><UserRoundPlus size={21} /></span>
            <p className="sh-register__form-eyebrow">Create your provider account</p>
            <h2 id="register-form-title">Start with the basics.</h2>
            <p>Set up your login. You can complete your professional profile next.</p>
          </div>

          <form onSubmit={handleSubmit(submit)} className="sh-register__form">
            <label className="sh-register__field">
              <span>Full name</span>
              <input
                className="sh-register__input"
                autoComplete="name"
                placeholder="Your full name"
                aria-invalid={Boolean(errors.name)}
                aria-describedby={errors.name ? "register-name-error" : undefined}
                {...register("name", { required: "Name is required", minLength: { value: 2, message: "Enter at least 2 characters" } })}
              />
              {errors.name && <span id="register-name-error" className="sh-register__error">{errors.name.message}</span>}
            </label>

            <label className="sh-register__field">
              <span>Email address</span>
              <input
                className="sh-register__input"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                aria-invalid={Boolean(errors.email)}
                aria-describedby={errors.email ? "register-email-error" : undefined}
                {...register("email", { required: "Email is required", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address" } })}
              />
              {errors.email && <span id="register-email-error" className="sh-register__error">{errors.email.message}</span>}
            </label>

            <label className="sh-register__field">
              <span>Phone number</span>
              <input
                className="sh-register__input"
                type="tel"
                autoComplete="tel"
                placeholder="+1 555 0100"
                aria-invalid={Boolean(errors.phone)}
                aria-describedby={errors.phone ? "register-phone-error" : undefined}
                {...register("phone", {
                  required: "Phone number is required",
                  minLength: { value: 7, message: "Enter a valid phone number" },
                  maxLength: { value: 30, message: "Phone number is too long" }
                })}
              />
              {errors.phone && <span id="register-phone-error" className="sh-register__error">{errors.phone.message}</span>}
            </label>

            <label className="sh-register__field">
              <span>Password</span>
              <input
                className="sh-register__input"
                type="password"
                autoComplete="new-password"
                placeholder="At least 8 characters"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={errors.password ? "register-password-error" : undefined}
                {...register("password", { required: "Password is required", minLength: { value: 8, message: "Use at least 8 characters" } })}
              />
              {errors.password && <span id="register-password-error" className="sh-register__error">{errors.password.message}</span>}
            </label>

            <label className="sh-register__field">
              <span>Confirm password</span>
              <input
                className="sh-register__input"
                type="password"
                autoComplete="new-password"
                placeholder="Enter your password again"
                aria-invalid={Boolean(errors.confirmPassword)}
                aria-describedby={errors.confirmPassword ? "register-confirm-password-error" : undefined}
                {...register("confirmPassword", { required: "Please confirm your password", validate: (value) => value === password || "Passwords do not match" })}
              />
              {errors.confirmPassword && <span id="register-confirm-password-error" className="sh-register__error">{errors.confirmPassword.message}</span>}
            </label>

            <button type="submit" disabled={busy} className="sh-register__submit">
              {busy ? "Creating account…" : "Create provider account"}
              {!busy && <ArrowUpRight size={17} />}
            </button>
          </form>

          <p className="sh-register__signin">Already have an account? <Link to="/login">Sign in <ArrowUpRight size={13} /></Link></p>
          <p className="sh-register__form-privacy"><LockKeyhole size={13} /> Your details stay private and are used to set up your account.</p>
        </div>
      </section>
    </main>
  );
}
