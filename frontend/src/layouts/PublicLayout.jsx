import { Suspense } from "react";
import RouteLoading from "../components/RouteLoading.jsx";
import { Outlet } from "react-router-dom";
import PublicFooter from "../components/PublicFooter.jsx";
import PublicHeader from "../components/PublicHeader.jsx";
import "../pages/PublicPages.css";

export default function PublicLayout() {
  return (
    <div id="top" className="sh-site">
      <a className="sh-skip-link" href="#main-content">Skip to content</a>
      <PublicHeader />
      <Suspense fallback={<RouteLoading publicPage />}><Outlet /></Suspense>
      <PublicFooter />
    </div>
  );
}
