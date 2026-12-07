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
import ProviderDashboard from "./pages/ProviderDashboard.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminProviders from "./pages/AdminProviders.jsx";
import AdminProviderDetails from "./pages/AdminProviderDetails.jsx";
import AdminCategories from "./pages/AdminCategories.jsx";

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? user.role === "admin" ? "/admin" : "/provider" : "/"} replace />;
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
        <Route path="/admin/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
      </Route>
      <Route element={<RouteGuard role="provider" />}>
        <Route element={<PortalLayout role="provider" />}>
          <Route path="/provider" element={<ProviderDashboard />} />
        </Route>
      </Route>
      <Route element={<RouteGuard role="admin" />}>
        <Route element={<PortalLayout role="admin" />}>
          <Route path="/admin" element={<AdminDashboard />} />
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
