const dashboardByRole = {
  admin: "/admin",
  customer: "/customer/bookings",
  provider: "/provider"
};

export function getAuthDestination(role, requested) {
  const dashboard = Object.hasOwn(dashboardByRole, role) ? dashboardByRole[role] : "/";
  const target = typeof requested === "string" ? requested
    : typeof requested?.pathname === "string" ? requested.pathname +
      (typeof requested.search === "string" && requested.search.startsWith("?") ? requested.search : "") +
      (typeof requested.hash === "string" && requested.hash.startsWith("#") ? requested.hash : "") : "";
  if (!target.startsWith("/") || target.startsWith("//") || dashboard === "/") return dashboard;

  try {
    const base = "https://servehub.example";
    const url = new URL(target, base);
    if (url.origin !== base) return dashboard;
    const allowedWorkspace = dashboard.split("/").slice(0, 2).join("/");
    const isBookingReturn = role === "customer" && /^\/professionals\/[0-9a-f]{24}\/?$/i.test(url.pathname);
    const isAuthPage = url.pathname.replace(/\/+$/, "") === "/admin/login";
    if (isBookingReturn || (!isAuthPage && (url.pathname === allowedWorkspace || url.pathname.startsWith(allowedWorkspace + "/")))) {
      return url.pathname + url.search + url.hash;
    }
  } catch { /* malformed destinations use the role dashboard */ }
  return dashboard;
}
