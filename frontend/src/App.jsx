import { lazy, Suspense, useLayoutEffect, useRef } from "react";
import { Navigate, Route, Routes, useLocation, useNavigationType } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useAuth } from "./context/AuthContext.jsx";
import RouteLoading from "./components/RouteLoading.jsx";
import RouteGuard from "./components/RouteGuard.jsx";
import PortalLayout from "./layouts/PortalLayout.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import PublicLayout from "./layouts/PublicLayout.jsx";

const LoginPage = lazy(() => import("./pages/LoginPage.jsx"));
const loadRecovery = () => import("./pages/PasswordRecovery.jsx");
const ForgotPasswordPage = lazy(() => loadRecovery().then(({ ForgotPasswordPage }) => ({ default: ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => loadRecovery().then(({ ResetPasswordPage }) => ({ default: ResetPasswordPage })));
const RegisterPage = lazy(() => import("./pages/RegisterPage.jsx"));
const ServicesPage = lazy(() => import("./pages/ServicesPage.jsx"));
const CategoriesPage = lazy(() => import("./pages/CategoriesPage.jsx"));
const CategoryPage = lazy(() => import("./pages/CategoryPage.jsx"));
const ServiceDetailPage = lazy(() => import("./pages/ServiceDetailPage.jsx"));
const ProfessionalsPage = lazy(() => import("./pages/ProfessionalsPage.jsx"));
const PublicProviderPage = lazy(() => import("./pages/PublicProviderPage.jsx"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard.jsx"));
const AdminProviders = lazy(() => import("./pages/AdminProviders.jsx"));
const AdminProviderDetails = lazy(() => import("./pages/AdminProviderDetails.jsx"));
const AdminCategories = lazy(() => import("./pages/AdminCategories.jsx"));
const CustomerBookings = lazy(() => import("./pages/CustomerBookings.jsx"));
const AdminBookings = lazy(() => import("./pages/AdminBookings.jsx"));
const AdminServices = lazy(() => import("./pages/AdminServices.jsx"));
const ProviderBookings = lazy(() => import("./pages/ProviderBookings.jsx"));

const ProviderDashboard = lazy(() => import("./pages/ProviderDashboard.jsx"));

const loadInfoPages = () => import("./pages/StaticInfoPages.jsx");
const AboutPage = lazy(() => loadInfoPages().then(({ AboutPage }) => ({ default: AboutPage })));
const BecomeProviderPage = lazy(() => loadInfoPages().then(({ BecomeProviderPage }) => ({ default: BecomeProviderPage })));
const ContactPage = lazy(() => loadInfoPages().then(({ ContactPage }) => ({ default: ContactPage })));
const HowItWorksPage = lazy(() => loadInfoPages().then(({ HowItWorksPage }) => ({ default: HowItWorksPage })));
const PrivacyPage = lazy(() => loadInfoPages().then(({ PrivacyPage }) => ({ default: PrivacyPage })));
const TermsPage = lazy(() => loadInfoPages().then(({ TermsPage }) => ({ default: TermsPage })));

function HomeRedirect() {
  const { user } = useAuth();
  const destination = user?.role === "admin" ? "/admin" : user?.role === "customer" ? "/customer/bookings" : "/provider";
  return <Navigate to={user ? destination : "/"} replace />;
}

function ScrollOnPageChange() {
  const { pathname, hash } = useLocation();
  const action = useNavigationType();
  const previousPath = useRef(pathname);
  useLayoutEffect(() => {
    if (previousPath.current !== pathname && !hash && action !== "POP") window.scrollTo(0, 0);
    previousPath.current = pathname;
  }, [pathname, hash, action]);
  return null;
}

export default function App() {
  return <>
    <ScrollOnPageChange />
    <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<LandingPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/categories" element={<CategoriesPage />} />
        <Route path="/services/category/:categorySlug" element={<CategoryPage />} />
        <Route path="/services/:serviceSlug" element={<ServiceDetailPage />} />
        <Route path="/professionals" element={<ProfessionalsPage />} />
        <Route path="/professionals/:providerId" element={<PublicProviderPage />} />
        <Route path="/how-it-works" element={<HowItWorksPage />} />
        <Route path="/become-a-provider" element={<BecomeProviderPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/register/customer" element={<RegisterPage accountType="customer" />} />
      </Route>
      <Route path="/forgot-password" element={<Suspense fallback={<RouteLoading publicPage />}><ForgotPasswordPage /></Suspense>} />
      <Route path="/reset-password" element={<Suspense fallback={<RouteLoading publicPage />}><ResetPasswordPage /></Suspense>} />
      <Route path="/admin/login" element={<Suspense fallback={<RouteLoading publicPage />}><LoginPage /></Suspense>} />
      <Route element={<RouteGuard role="customer" />}>
        <Route element={<PortalLayout role="customer" />}>
          <Route path="/customer/bookings" element={<CustomerBookings />} />
        </Route>
      </Route>
      <Route element={<RouteGuard role="provider" />}>
        <Route element={<PortalLayout role="provider" />}>
          <Route path="/provider" element={<ProviderDashboard />} />
          <Route path="/provider/bookings" element={<ProviderBookings />} />
        </Route>
      </Route>
      <Route element={<RouteGuard role="admin" />}>
        <Route element={<PortalLayout role="admin" />}>
          <Route path="/admin" element={<AdminDashboard />} />
          <Route path="/admin/bookings" element={<AdminBookings />} />
          <Route path="/admin/services" element={<AdminServices />} />
          <Route path="/admin/providers" element={<AdminProviders />} />
          <Route path="/admin/providers/:id" element={<AdminProviderDetails />} />
          <Route path="/admin/categories" element={<AdminCategories />} />
        </Route>
      </Route>
      <Route path="/app" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  </>;
}
