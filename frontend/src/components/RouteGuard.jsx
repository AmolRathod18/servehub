import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";

export default function RouteGuard({ role }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-slate-500">Checking your session…</div>;
  if (!user) return <Navigate to={role === "admin" ? "/admin/login" : "/login"} replace state={{ from: location }} />;
  if (role && user.role !== role) {
    const destination = user.role === "admin" ? "/admin" : user.role === "customer" ? "/customer/bookings" : "/provider";
    return <Navigate to={destination} replace />;
  }
  return <Outlet />;
}
