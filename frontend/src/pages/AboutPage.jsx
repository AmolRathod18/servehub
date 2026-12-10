import { ArrowRight, BadgeCheck, CalendarDays, LockKeyhole, Search, UserRoundPlus } from "lucide-react";
import { Link } from "react-router-dom";
import PublicPageIntro from "../components/PublicPageIntro.jsx";
import "./AboutPage.css";

const paths = [
  { icon: Search, label: "For customers", title: "Find help for the job", description: "Explore services and compare approved professionals by skill and service area. When a profile offers booking, request an available time and track the provider’s response.", href: "/professionals", action: "Find professionals" },
  { icon: UserRoundPlus, label: "For providers", title: "Build a profile people can find", description: "Put your experience, services, and availability in one place. Submit your profile for review, then choose whether to appear in the public directory once approved.", href: "/become-a-provider", action: "Become a provider" }
];

const principles = [
  { icon: BadgeCheck, title: "Profiles are reviewed", description: "The public directory only includes approved providers who choose to be listed." },
  { icon: LockKeyhole, title: "Documents stay private", description: "Identity documents are for authorized review. They aren’t displayed on public profiles." },
  { icon: CalendarDays, title: "Requests need confirmation", description: "Providers accept or decline booking requests. ServeHub doesn’t process payments." }
];

export function AboutPage() {
  return <main id="main-content" className="sh-public-page sh-about">
    <PublicPageIntro eyebrow="About ServeHub" title="Local skills, easier to find." description="ServeHub helps customers discover approved professionals and request services. It gives providers a place to build a profile, apply for review, and manage bookings.">
      <Link to="/professionals">Find professionals <ArrowRight size={16} aria-hidden="true" /></Link>
      <Link to="/how-it-works">How it works <ArrowRight size={16} aria-hidden="true" /></Link>
    </PublicPageIntro>
    <section className="sh-shell sh-about__section" aria-labelledby="about-paths-title">
      <h2 id="about-paths-title">What you can do on ServeHub</h2>
      <div className="sh-about__paths">
        {paths.map(({ icon: Icon, label, title, description, href, action }) => <article key={label} className="sh-about__path">
          <span className="sh-about__mark"><Icon size={22} aria-hidden="true" /></span>
          <p className="sh-about__label">{label}</p>
          <h3>{title}</h3>
          <p>{description}</p>
          <Link className="sh-inline-link" to={href}>{action} <ArrowRight size={16} aria-hidden="true" /></Link>
        </article>)}
      </div>
    </section>
    <section className="sh-about__trust" aria-labelledby="about-trust-title">
      <div className="sh-shell sh-about__section">
        <h2 id="about-trust-title">What to expect</h2>
        <ul>
          {principles.map(({ icon: Icon, title, description }) => <li key={title}>
            <Icon size={21} aria-hidden="true" /><h3>{title}</h3><p>{description}</p>
          </li>)}
        </ul>
      </div>
    </section>
  </main>;
}
