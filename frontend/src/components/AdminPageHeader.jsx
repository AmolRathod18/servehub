export default function AdminPageHeader({ section, title, description, children }) {
  return <header className="admin-page-header">
    <div className="admin-page-header__copy">
      <p className="admin-page-header__section">{section}</p>
      <h1>{title}</h1>
      <p className="admin-page-header__description">{description}</p>
    </div>
    {children && <div className="admin-page-header__actions">{children}</div>}
  </header>;
}
