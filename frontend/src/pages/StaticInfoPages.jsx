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
      <InfoHero eyebrow="About ServeHub" title="A clearer start for service professionals." description="ServeHub is a provider onboarding and verification portal built to help people present their professional experience and follow an application review." />
      <section className="sh-shell sh-public-section sh-info-grid">
        <article><span><UserRoundPlus size={19} /></span><h2>One professional profile</h2><p>Keep contact details, service categories, skills, experience and service areas together in one workspace.</p></article>
        <article><span><LockKeyhole size={19} /></span><h2>Private verification documents</h2><p>Identity documents are provided for authorized review and are not displayed in public profile listings.</p></article>
        <article><span><BadgeCheck size={19} /></span><h2>A reviewed public presence</h2><p>Only approved providers who enable public listing can appear in the verified-professional directory.</p></article>
      </section>
      <section className="sh-public-section sh-public-section--muted">
        <div className="sh-shell sh-info-callout"><div><p className="sh-public-eyebrow">Our scope</p><h2>Onboarding, discovery and verification.</h2><p>ServeHub is not a booking, scheduling or payment platform. Provider applications are reviewed by administrators, and public discovery is limited to provider information explicitly enabled for display.</p></div><Link className="sh-public-button" to="/how-it-works">How it works <ArrowRight size={16} /></Link></div>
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
      <InfoHero eyebrow="How it works" title="A transparent path from profile to review." description="ServeHub helps service professionals prepare an application and understand what happens at each step." />
      <section className="sh-shell sh-public-section">
        <div className="sh-process-list">{steps.map(([number, title, description]) => <article key={number}><span>{number}</span><div><h2>{title}</h2><p>{description}</p></div></article>)}</div>
        <div className="sh-info-callout sh-info-callout--inline"><ShieldCheck size={22} /><p>Applications are reviewed by ServeHub administrators. Submitting an application does not guarantee approval or a specific service outcome.</p></div>
      </section>
    </main>
  );
}

export function BecomeProviderPage() {
  return (
    <main id="main-content" className="sh-public-page">
      <InfoHero eyebrow="For service professionals" title="Bring your skills into focus." description="Build a professional profile, submit the information needed for verification and track your application in one place." />
      <section className="sh-shell sh-public-section sh-provider-intro">
        <div className="sh-provider-intro__copy"><p className="sh-public-eyebrow">Your next step</p><h2>Start with your experience. We’ll guide you through the rest.</h2><p>Choose your service categories, describe your skills, add your service area and upload the required identity document. You can save a draft and return to it later.</p><Link className="sh-public-button" to="/register">Create provider account <ArrowRight size={17} /></Link></div>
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
      <InfoHero eyebrow="Privacy notice · draft" title="Your information should be handled with care." description="This project-specific privacy notice describes the information used by the current ServeHub onboarding experience. It needs owner and legal review before production publication." />
      <section className="sh-shell sh-public-section sh-legal-copy">
        <p className="sh-legal-draft"><LockKeyhole size={16} /> Draft copy — confirm the controller identity, retention periods, hosting region and applicable legal requirements before launch.</p>
        <h2>Information providers submit</h2>
        <p>Provider accounts and profiles may include a name, email address, phone number, date of birth, address and location details, service categories, skills, work experience, profile description, profile photo and verification documents.</p>
        <h2>Why it is used</h2>
        <p>ServeHub uses account and profile information to authenticate users, maintain provider profiles, validate and review applications, communicate application status and support the portal’s administrative functions.</p>
        <h2>Verification documents</h2>
        <p>Identity documents are private. They are intended for the provider and authorized administrators reviewing the application. They are not included in public provider profiles. Do not upload information that is not requested for verification.</p>
        <h2>Public provider profiles</h2>
        <p>A provider must be approved and enable public listing before a profile appears in the public directory. Public profiles may show a name, profile photo, service categories, skills, experience, description and service area. Contact details, full address and verification documents are excluded.</p>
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
      <InfoHero eyebrow="Terms · draft" title="Clear expectations for using ServeHub." description="These project-specific draft terms describe the current onboarding portal, not a customer booking service. They require owner and legal review before production use." />
      <section className="sh-shell sh-public-section sh-legal-copy">
        <p className="sh-legal-draft"><ShieldCheck size={16} /> Draft copy — confirm the legal entity, governing jurisdiction and final policy wording before launch.</p>
        <h2>What ServeHub provides</h2>
        <p>ServeHub provides account registration, provider profile management, document submission for administrative review, application status tracking and public browsing of eligible provider profiles.</p>
        <h2>Applications and decisions</h2>
        <p>Providers are responsible for submitting accurate and current information. An application is not approved merely because it has been submitted. Administrators may approve or reject pending applications and provide remarks. Rejected providers may update and resubmit their application.</p>
        <h2>Public information</h2>
        <p>Only approved providers who enable public listing may be displayed in the public professional directory. Providers should review their public profile and disable listing if they no longer want it displayed.</p>
        <h2>Not a booking platform</h2>
        <p>ServeHub currently does not arrange appointments, service orders, payments, warranties or real-time availability. Catalog descriptions are informational and do not guarantee that a particular service is available.</p>
        <h2>Account security</h2>
        <p>Users must protect their sign-in credentials and promptly report suspected unauthorized access. Do not share passwords or send identity documents through general email.</p>
        <h2>Changes and contact</h2>
        <p>The portal and these terms may be updated. Questions about these draft terms can be sent to <a href={`mailto:${publicEmail}`}>{publicEmail}</a>. The governing jurisdiction and final dispute terms have not been specified.</p>
      </section>
    </main>
  );
}
