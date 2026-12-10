import { ArrowRight, ArrowUpRight, CalendarDays, ClipboardList, LockKeyhole, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import PublicPageIntro from "../components/PublicPageIntro.jsx";
import "./ContactPage.css";

const publicEmail = import.meta.env.VITE_PUBLIC_CONTACT_EMAIL || "amolrathod5655@gmail.com";

const helpLinks = [
  {
    icon: ClipboardList,
    title: "Provider applications",
    description: "Check your application status and read any review notes in your provider workspace.",
    label: "Open provider workspace",
    to: "/provider"
  },
  {
    icon: CalendarDays,
    title: "Service bookings",
    description: "Find your booking details, track its status, or review updates from your provider.",
    label: "Go to My Bookings",
    to: "/customer/bookings"
  }
];

export function ContactPage() {
  return (
    <main id="main-content" className="sh-public-page sh-contact-page">
      <PublicPageIntro eyebrow="Contact" title="How can we help?" description="Get in touch about ServeHub, or go straight to the place that has your booking or application updates." />
      <section className="sh-shell sh-contact-page__body" aria-label="Contact and support options">
        <div className="sh-contact-page__grid">
          <article className="sh-contact-page__email">
            <span className="sh-contact-page__icon" aria-hidden="true"><Mail size={22} /></span>
            <p className="sh-contact-page__eyebrow">General enquiries</p>
            <h2>Talk to ServeHub</h2>
            <p>Tell us what you need help with. For account questions, email us from the address you registered with so we can find your account.</p>
            <a className="sh-contact-page__email-link" href={`mailto:${publicEmail}`}>{publicEmail}<ArrowUpRight size={18} aria-hidden="true" /></a>
          </article>

          <div className="sh-contact-page__shortcuts">
            <h2>Find it in your account</h2>
            {helpLinks.map(({ icon: Icon, title, description, label, to }) => (
              <article className="sh-contact-page__shortcut" key={to}>
                <span className="sh-contact-page__shortcut-icon" aria-hidden="true"><Icon size={21} /></span>
                <div>
                  <h3>{title}</h3>
                  <p>{description}</p>
                  <Link to={to}>{label}<ArrowRight size={16} aria-hidden="true" /></Link>
                </div>
              </article>
            ))}
          </div>
        </div>
        <aside className="sh-contact-page__notice" aria-label="Account safety">
          <LockKeyhole size={20} aria-hidden="true" />
          <div><strong>Keep your details private</strong><p>Do not send passwords or identity documents by email. Upload verification documents only through your provider workspace.</p></div>
        </aside>
      </section>
    </main>
  );
}
