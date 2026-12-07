import { Outlet } from "react-router-dom";
import PublicFooter from "../components/PublicFooter.jsx";
import PublicHeader from "../components/PublicHeader.jsx";
import "../pages/PublicPages.css";

export default function PublicLayout() {
  return (
    <div className="sh-site">
      <a className="sh-skip-link" href="#main-content">Skip to content</a>
      <PublicHeader />
      <Outlet />
      <PublicFooter />
    </div>
  );
}
