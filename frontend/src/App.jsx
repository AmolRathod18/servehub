import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { useAuth } from "./context/AuthContext.jsx";
import RouteGuard from "./components/RouteGuard.jsx";
import PortalLayout from "./layouts/PortalLayout.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import LoginPage from "./pages/LoginPage.jsx";
import RegisterPage from "./pages/RegisterPage.jsx";
import ProviderDashboard from "./pages/ProviderDashboard.jsx";
import AdminDashboard from "./pages/AdminDashboard.jsx";
import AdminProviders from "./pages/AdminProviders.jsx";
import AdminProviderDetails from "./pages/AdminProviderDetails.jsx";

function HomeRedirect() {
  const { user } = useAuth();
  return <Navigate to={user ? user.role === "admin" ? "/admin" : "/provider" : "/"} replace />;
}

export default function App() {
  return <>
    <Toaster position="top-right" toastOptions={{ duration: 3500 }} />
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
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
        </Route>
      </Route>
      <Route path="/app" element={<HomeRedirect />} />
      <Route path="*" element={<HomeRedirect />} />
    </Routes>
  </>;
}
