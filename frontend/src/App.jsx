import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useAuth } from "./context/AuthContext.jsx";
import RouteGuard from "./components/RouteGuard.jsx";
import PortalLayout from "./layouts/PortalLayout.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ServicesPage from "./pages/ServicesPage.jsx";
import CategoriesPage from "./pages/CategoriesPage.jsx";
import CategoryPage from "./pages/CategoryPage.jsx";
import ServiceDetailPage from "./pages/ServiceDetailPage.jsx";
import ProfessionalsPage from "./pages/ProfessionalsPage.jsx";
import PublicProviderPage from "./pages/PublicProviderPage.jsx";
import {
  AboutPage,
  BecomeProviderPage,
  ContactPage,
  HowItWorksPage,
  PrivacyPage,
  TermsPage
} from "./pages/StaticInfoPages.jsx";
import PublicLayout from "./layouts/PublicLayout.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminProviders from "./pages/AdminProviders.jsx";
import AdminProviderDetails from "./pages/AdminProviderDetails.jsx";
import AdminCategories from "./pages/AdminCategories.jsx";
import CustomerBookings from "./pages/CustomerBookings.jsx";
import AdminBookings from "./pages/AdminBookings.jsx";
import AdminServices from "./pages/AdminServices.jsx";
import ProviderBookings from "./pages/ProviderBookings.jsx";

const ProviderDashboard = lazy(() => import("./pages/ProviderDashboard.jsx"));

function HomeRedirect() {
  const { user } = useAuth();
  const destination = user?.role === "admin" ? "/admin" : user?.role === "customer" ? "/customer/bookings" : "/provider";
  return <Navigate to={user ? destination : "/"} replace />;
}

export default function App() {
  return <>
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
      <Route path="/admin/login" element={<LoginPage />} />
      <Route element={<RouteGuard role="customer" />}>
        <Route element={<PortalLayout role="customer" />}>
          <Route path="/customer/bookings" element={<CustomerBookings />} />
        </Route>
      </Route>
      <Route element={<RouteGuard role="provider" />}>
        <Route element={<PortalLayout role="provider" />}>
          <Route path="/provider" element={<Suspense fallback={<div className="grid min-h-64 place-items-center text-sm text-slate-500">Loading provider dashboard…</div>}><ProviderDashboard /></Suspense>} />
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
