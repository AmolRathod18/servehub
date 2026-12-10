const rolePaths = new Map([
  ["admin", "/admin/bookings"],
  ["customer", "/customer/bookings"],
  ["provider", "/provider/bookings"]
]);
const bookingIdPattern = /^[a-f\d]{24}$/i;

export function getBookingNotificationUrl(role, bookingId) {
  const path = rolePaths.get(role) || "/";
  return rolePaths.has(role) && typeof bookingId === "string" && bookingIdPattern.test(bookingId)
    ? path + "?booking=" + bookingId.toLowerCase()
    : path;
}

export function getFocusedBookingId(searchParams) {
  const bookingId = searchParams.get("booking");
  return bookingId && bookingIdPattern.test(bookingId) ? bookingId.toLowerCase() : "";
}
