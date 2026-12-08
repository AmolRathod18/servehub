const dashboardByRole = {
  admin: "/admin",
  customer: "/customer/bookings",
  provider: "/provider"
};

export function getAuthDestination(role, requestedPath) {
  const dashboard = dashboardByRole[role] || "/";
  const roleRoot = dashboard.split("/").slice(0, 2).join("/");
  if (
    typeof requestedPath === "string"
    && requestedPath.startsWith(`${roleRoot}/`)
    && !requestedPath.startsWith("//")
  ) {
    return requestedPath;
  }
  return dashboard;
}
