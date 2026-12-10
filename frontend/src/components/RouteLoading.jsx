export default function RouteLoading({ publicPage = false }) {
  const Component = publicPage ? "main" : "div";
  return <Component id={publicPage ? "main-content" : undefined} className="sh-route-loading" role="status">
    <span>Loading page…</span>
    <div aria-hidden="true"><i /><i /><i /></div>
  </Component>;
}
