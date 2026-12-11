import "./PublicPageIntro.css";

export default function PublicPageIntro({ eyebrow, title, description, children }) {
  return <header className="sh-page-intro">
    <div className="sh-shell sh-page-intro__inner">
      <div className="sh-page-intro__copy">
        <p className="sh-page-intro__eyebrow">{eyebrow}</p>
        <h1>{title}</h1>
        <p className="sh-page-intro__description">{description}</p>
      </div>
      {children && <div className="sh-page-intro__actions">{children}</div>}
    </div>
  </header>;
}
