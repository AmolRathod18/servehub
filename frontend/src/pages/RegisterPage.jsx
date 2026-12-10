import { ArrowUpRight } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { useState } from "react";
import toast from "react-hot-toast";
import { useAuth } from "../context/AuthContext.jsx";
import { getErrorMessage } from "../services/api.js";
import { getAuthDestination } from "../services/authNavigation.js";
import GoogleSignInButton from "../components/GoogleSignInButton.jsx";
import AuthPageFrame from "../layouts/AuthPageFrame.jsx";
import AuthPasswordField from "../components/AuthPasswordField.jsx";

export default function RegisterPage({ accountType = "provider" }) {
  const { register: createAccount, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const { register, handleSubmit, watch, formState: { errors } } = useForm();
  const password = watch("password");
  const isCustomer = accountType === "customer";

  async function submit(values) {
    setSubmitError("");
    setBusy(true);
    try {
      const user = await createAccount({ name: values.name.trim(), email: values.email.trim(), phone: values.phone.trim(), password: values.password, accountType });
      toast.success(isCustomer ? "Customer account created. You can now book a service." : "Account created. Let's complete your profile.");
      navigate(getAuthDestination(user.role, location.state?.from), { replace: true });
    } catch (error) { setSubmitError(getErrorMessage(error)); }
    finally { setBusy(false); }
  }

  async function submitGoogleCredential(credential) {
    setSubmitError("");
    setGoogleBusy(true);
    try {
      const user = await loginWithGoogle({ credential, role: accountType });
      toast.success("Signed in with Google.");
      navigate(getAuthDestination(user.role, location.state?.from), { replace: true });
    } catch (error) { setSubmitError(getErrorMessage(error)); }
    finally { setGoogleBusy(false); }
  }

  return (
    <AuthPageFrame
      label="Join ServeHub"
      title={isCustomer ? "Create a customer account" : "Register as a provider"}
      description={isCustomer ? "Find verified professionals and manage your service bookings." : "Set up your account, then create your professional profile for review."}
      highlights={isCustomer ? ["Book services from verified professionals", "Track requests and get booking updates"] : ["Build a profile around your services", "Submit your verification documents privately"]}
    >
      <h2>Set up your account</h2>
      <form noValidate onSubmit={handleSubmit(submit)} className="sh-auth__form">
        {submitError && <p className="sh-auth__error sh-auth__error--server" role="alert">{submitError}</p>}
        <label className="sh-auth__field">
          <span>Full name</span>
          <input
            className="sh-auth__input"
            autoComplete="name"
            placeholder="Your full name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "register-name-error" : undefined}
            {...register("name", { required: "Name is required", minLength: { value: 2, message: "Enter at least 2 characters" } })}
          />
          {errors.name && <span id="register-name-error" className="sh-auth__error">{errors.name.message}</span>}
        </label>

        <label className="sh-auth__field">
          <span>Email address</span>
          <input
            className="sh-auth__input"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "register-email-error" : undefined}
            {...register("email", { required: "Email is required", pattern: { value: /^\S+@\S+\.\S+$/, message: "Enter a valid email address" } })}
          />
          {errors.email && <span id="register-email-error" className="sh-auth__error">{errors.email.message}</span>}
        </label>

        <label className="sh-auth__field">
          <span>Phone number</span>
          <input
            className="sh-auth__input"
            type="tel"
            autoComplete="tel"
            placeholder="Include your country code"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "register-phone-error" : undefined}
            {...register("phone", {
              required: "Phone number is required",
              minLength: { value: 7, message: "Enter a valid phone number" },
              maxLength: { value: 30, message: "Phone number is too long" }
            })}
          />
          {errors.phone && <span id="register-phone-error" className="sh-auth__error">{errors.phone.message}</span>}
        </label>

        <AuthPasswordField label="Password" autoComplete="new-password" placeholder="At least 8 characters"
          registration={register("password", { required: "Password is required", minLength: { value: 8, message: "Use at least 8 characters" } })}
          error={errors.password?.message} />

        <AuthPasswordField label="Confirm password" autoComplete="new-password" placeholder="Repeat your password"
          registration={register("confirmPassword", { required: "Please confirm your password", validate: (value) => value === password || "Passwords do not match" })}
          error={errors.confirmPassword?.message} />

        <button type="submit" disabled={busy || googleBusy} className="sh-auth__submit">
          {busy ? "Creating account…" : isCustomer ? "Create customer account" : "Create provider account"}
          {!busy && <ArrowUpRight size={17} />}
        </button>
      </form>

      <div className="sh-google-divider" role="separator" aria-label="Or continue with Google"><span>OR</span></div>
      <GoogleSignInButton onCredential={submitGoogleCredential} disabled={busy || googleBusy} />
      <div className="sh-auth__links">
        <p>{isCustomer ? "Want to offer services?" : "Looking to book a service?"} <Link to={isCustomer ? "/register" : "/register/customer"} state={location.state}>{isCustomer ? "Register as a provider" : "Create a customer account"}</Link></p>
        <p>Already have an account? <Link to="/login" state={location.state}>Sign in</Link>.</p>
      </div>
    </AuthPageFrame>
  );
}
