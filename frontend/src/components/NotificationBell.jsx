import { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import api, { getErrorMessage } from "../services/api.js";
import { useAuth } from "../context/AuthContext.jsx";
import { getBookingNotificationUrl } from "../services/bookingLinks.js";

export default function NotificationBell() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [error, setError] = useState("");

  async function loadNotifications() {
    try {
      const { data } = await api.get("/notifications");
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  useEffect(() => { loadNotifications(); }, []);
  useEffect(() => {
    if (!open) return undefined;

    function dismissOutside(event) {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    }

    function dismissOnEscape(event) {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", dismissOutside);
    document.addEventListener("keydown", dismissOnEscape);
    return () => {
      document.removeEventListener("pointerdown", dismissOutside);
      document.removeEventListener("keydown", dismissOnEscape);
    };
  }, [open]);

  async function markAllRead() {
    try {
      await api.patch("/notifications/read-all");
      setNotifications((current) => current.map((item) => ({ ...item, readAt: item.readAt || new Date().toISOString() })));
      setUnreadCount(0);
      setError("");
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  }

  async function openNotification(notification) {
    if (!notification.readAt) {
      try {
        await api.patch(`/notifications/${notification.id}/read`);
        setNotifications((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
        setUnreadCount((count) => Math.max(0, count - 1));
      } catch (requestError) {
        setError(getErrorMessage(requestError));
        return;
      }
    }
    setOpen(false);
    navigate(getBookingNotificationUrl(user.role, notification.bookingId));
  }

  return (
    <div ref={containerRef} className="shrink-0">
      <button
        type="button"
        ref={triggerRef}
        className="relative grid h-11 w-11 shrink-0 place-items-center rounded-xl text-slate-500 hover:bg-slate-100"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ""}`}
        aria-expanded={open}
        onClick={() => {
          setOpen((current) => !current);
          if (!open) loadNotifications();
        }}
      >
        <Bell size={18} />
        {unreadCount > 0 && <span className="absolute -right-1 -top-1 grid min-h-4 min-w-4 place-items-center rounded-full bg-rose-600 px-1 text-[9px] font-bold text-white">{unreadCount > 99 ? "99+" : unreadCount}</span>}
      </button>
      {open && <section className="portal-notifications__panel absolute z-50 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl" aria-label="Notifications">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <div><h2 className="text-sm font-bold text-slate-800">Notifications</h2><p className="text-xs text-slate-500">{unreadCount} unread</p></div>
          <button type="button" className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-emerald-800 disabled:opacity-40" disabled={!unreadCount} onClick={markAllRead}><CheckCheck size={14} />Mark all read</button>
        </header>
        {error && <p className="px-4 py-3 text-xs text-rose-700" role="alert">{error}</p>}
        <div className="portal-notifications__list overflow-y-auto overscroll-contain">
          {notifications.length ? notifications.map((notification) => (
            <button type="button" key={notification.id} onClick={() => openNotification(notification)} className={`block w-full border-b border-slate-100 px-4 py-3 text-left hover:bg-slate-50 ${notification.readAt ? "" : "bg-emerald-50/60"}`}>
              <span className="flex items-start gap-2"><span className={`mt-1 h-2 w-2 shrink-0 rounded-full ${notification.readAt ? "bg-transparent" : "bg-emerald-600"}`} /><span className="min-w-0"><strong className="block text-xs text-slate-800">{notification.title}</strong><span className="mt-1 block text-xs leading-5 text-slate-600">{notification.message}</span><time className="mt-1 block text-[10px] text-slate-400">{new Date(notification.createdAt).toLocaleString()}</time></span></span>
            </button>
          )) : !error ? <p className="px-4 py-6 text-center text-xs text-slate-500">You’re all caught up.</p> : null}
        </div>
      </section>}
    </div>
  );
}
