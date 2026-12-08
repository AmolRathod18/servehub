import { ArrowRight, BadgeCheck, FileCheck2, LockKeyhole, Mail, ShieldCheck, UserRoundPlus } from "lucide-react";
import { Link } from "react-router-dom";

const publicEmail = import.meta.env.VITE_PUBLIC_CONTACT_EMAIL || "amolrathod5655@gmail.com";

function InfoHero({ eyebrow, title, description }) {
  return (
    <section className="sh-public-hero sh-public-hero--compact">
      <div className="sh-shell">
        <p className="sh-public-eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
    </section>
  );
}

export function AboutPage() {
  return (
    <main id="main-content" className="sh-public-page">
      <InfoHero eyebrow="About ServeHub" title="A clearer way to find trusted expertise." description="ServeHub helps customers discover verified professionals and request services, while giving providers a reviewed profile and a place to manage bookings." />
      <section className="sh-shell sh-public-section sh-info-grid">
        <article><span><UserRoundPlus size={19} /></span><h2>One professional profile</h2><p>Keep contact details, service categories, skills, experience and service areas together in one workspace.</p></article>
        <article><span><LockKeyhole size={19} /></span><h2>Private verification documents</h2><p>Identity documents are provided for authorized review and are not displayed in public profile listings.</p></article>
        <article><span><BadgeCheck size={19} /></span><h2>A reviewed public presence</h2><p>Only approved providers who enable public listing can appear in the verified-professional directory.</p></article>
      </section>
      <section className="sh-public-section sh-public-section--muted">
        <div className="sh-shell sh-info-callout"><div><p className="sh-public-eyebrow">Our scope</p><h2>Onboarding, discovery and booking requests.</h2><p>Provider applications are reviewed by administrators. Eligible public profiles can receive appointment requests; providers confirm or decline each request. ServeHub does not process payments.</p></div><Link className="sh-public-button" to="/how-it-works">How it works <ArrowRight size={16} /></Link></div>
      </section>
    </main>
  );
}

export function HowItWorksPage() {
  const steps = [
    ["01", "Create your account", "Register as a provider and start a draft professional profile."],
    ["02", "Complete your profile", "Add categories, skills, experience, service location and profile photo. Upload the identity document needed for review."],
    ["03", "Submit for review", "Submit your completed profile. The admin team reviews your details and documents."],
    ["04", "Track the outcome", "Follow your status in the provider workspace. If changes are requested, update your profile and resubmit."]
  ];
  return (
    <main id="main-content" className="sh-public-page">
      <InfoHero eyebrow="How it works" title="A transparent path from discovery to service." description="Providers complete review and availability setup; customers request a time and track the provider’s decision." />
      <section className="sh-shell sh-public-section">
        <div className="sh-process-list">{steps.map(([number, title, description]) => <article key={number}><span>{number}</span><div><h2>{title}</h2><p>{description}</p></div></article>)}</div>
        <div className="sh-info-callout sh-info-callout--inline"><ShieldCheck size={22} /><p>Applications are reviewed by ServeHub administrators. Submitting an application does not guarantee approval or a specific service outcome.</p></div>
        <div className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 sm:p-7"><p className="sh-public-eyebrow">For customers</p><h2 className="mt-2 text-xl font-extrabold text-slate-900">Request a service</h2><ol className="mt-4 grid gap-3 text-sm text-slate-600 sm:grid-cols-2"><li>1. Create a customer account and choose an eligible public professional.</li><li>2. Select a bookable service, date and available time, then add the service location.</li><li>3. Submit the request and track its Pending, Accepted, or other status in My Bookings.</li><li>4. The provider reviews the request; an in-app notification reports status changes.</li></ol><Link className="sh-public-button mt-5" to="/professionals">Find professionals <ArrowRight size={16} /></Link></div>
      </section>
    </main>
  );
}

export function BecomeProviderPage() {
  return (
    <main id="main-content" className="sh-public-page">
      <InfoHero eyebrow="For service professionals" title="Bring your skills into focus." description="Build a professional profile, submit the information needed for verification and track your application in one place." />
      <section className="sh-shell sh-public-section sh-provider-intro">
        <div className="sh-provider-intro__copy"><p className="sh-public-eyebrow">Your next step</p><h2>Start with your experience. We’ll guide you through the rest.</h2><p>Choose your service categories, describe your skills, add your service area and upload the required identity document. After approval, opt into public listing and configure weekly hours to receive booking requests.</p><Link className="sh-public-button" to="/register">Create provider account <ArrowRight size={17} /></Link></div>
        <div className="sh-provider-intro__points"><p><FileCheck2 size={18} /> Documents are private and reviewed by authorized admins.</p><p><BadgeCheck size={18} /> Application decisions include clear status updates.</p><p><LockKeyhole size={18} /> Approved public profiles require your opt-in.</p></div>
      </section>
    </main>
  );
}

export function ContactPage() {
  return (
    <main id="main-content" className="sh-public-page">
      <InfoHero eyebrow="Contact" title="We’re here to help you find the right next step." description="For questions about an application, sign in to your provider workspace to view its current status and any review remarks." />
      <section className="sh-shell sh-public-section">
        <div className="sh-contact-card">
          <span><Mail size={21} /></span>
          <div><p className="sh-public-eyebrow">General enquiries</p><h2>Contact ServeHub</h2><p>Use this email for general questions about the ServeHub portal. Do not send identity documents by email.</p><a href={`mailto:${publicEmail}`}>{publicEmail} <ArrowRight size={16} /></a></div>
        </div>
        <p className="sh-contact-note">For provider account support, use the same email address used to register so the team can locate your application. Never include a password in an email.</p>
      </section>
    </main>
  );
}

export function PrivacyPage() {
  return (
    <main id="main-content" className="sh-public-page">
      <InfoHero eyebrow="Privacy notice · draft" title="Your information should be handled with care." description="This project-specific privacy notice describes information used for provider onboarding, customer bookings and account notifications. It needs owner and legal review before production publication." />
      <section className="sh-shell sh-public-section sh-legal-copy">
        <p className="sh-legal-draft"><LockKeyhole size={16} /> Draft copy — confirm the controller identity, retention periods, hosting region and applicable legal requirements before launch.</p>
        <h2>Information accounts submit</h2>
        <p>Provider accounts and profiles may include a name, email address, phone number, date of birth, address and location details, service categories, skills, work experience, profile description, profile photo and verification documents. Customer accounts include a name, email address and phone number. Customers also provide a service location and may add instructions when requesting a booking.</p>
        <h2>Why it is used</h2>
        <p>ServeHub uses account and profile information to authenticate users, maintain provider profiles, validate and review applications, process booking requests, communicate booking/application status through in-app notifications and support administrative functions.</p>
        <h2>Verification documents</h2>
        <p>Identity documents are private. They are intended for the provider and authorized administrators reviewing the application. They are not included in public provider profiles. Do not upload information that is not requested for verification.</p>
        <h2>Public provider profiles</h2>
        <p>A provider must be approved and enable public listing before a profile appears in the public directory. Public profiles may show a name, profile photo, service categories, skills, experience, description and service area. Contact details, full address and verification documents are excluded.</p>
        <h2>Booking information</h2>
        <p>A booking’s service location, instructions and participant contact details are available to the customer, the selected provider and authorized administrators for that booking. They are not included in public profiles or public search results. In-app notifications are stored with the account so they remain available after sign-out. Email notifications are not enabled.</p>
        <h2>Storage and retention</h2>
        <p>Uploaded files are stored by the application backend. The project owner must document the production storage provider, retention period, deletion process, backups and any processors before launch.</p>
        <h2>Your choices and questions</h2>
        <p>Providers can disable their public listing from the provider workspace. For privacy questions or requests, contact <a href={`mailto:${publicEmail}`}>{publicEmail}</a>. The final process for access, correction and deletion requests must be confirmed by the project owner.</p>
      </section>
    </main>
  );
}

export function TermsPage() {
  return (
    <main id="main-content" className="sh-public-page">
      <InfoHero eyebrow="Terms · draft" title="Clear expectations for using ServeHub." description="These project-specific draft terms cover provider onboarding and customer booking requests. They require owner and legal review before production use." />
      <section className="sh-shell sh-public-section sh-legal-copy">
        <p className="sh-legal-draft"><ShieldCheck size={16} /> Draft copy — confirm the legal entity, governing jurisdiction and final policy wording before launch.</p>
        <h2>What ServeHub provides</h2>
        <p>ServeHub provides account registration, provider profile management, document submission for administrative review, public browsing of eligible provider profiles and booking requests for enabled services.</p>
        <h2>Applications and decisions</h2>
        <p>Providers are responsible for submitting accurate and current information. An application is not approved merely because it has been submitted. Administrators may approve or reject pending applications and provide remarks. Rejected providers may update and resubmit their application.</p>
        <h2>Public information</h2>
        <p>Only approved providers who enable public listing may be displayed in the public professional directory. Providers should review their public profile and disable listing if they no longer want it displayed.</p>
        <h2>Booking requests and cancellations</h2>
        <p>A customer booking is a request until the provider accepts it. Available times depend on the provider’s schedule and an enabled service. Customers may cancel Pending requests at any time and Accepted bookings at least 24 hours before the start time. Providers or administrators may cancel active bookings with a recorded reason. ServeHub does not process payments or guarantee that a provider will accept a request.</p>
        <h2>Account security</h2>
        <p>Users must protect their sign-in credentials and promptly report suspected unauthorized access. Do not share passwords or send identity documents through general email.</p>
        <h2>Changes and contact</h2>
        <p>The portal and these terms may be updated. Questions about these draft terms can be sent to <a href={`mailto:${publicEmail}`}>{publicEmail}</a>. The governing jurisdiction and final dispute terms have not been specified.</p>
      </section>
    </main>
  );
}
