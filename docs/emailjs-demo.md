# Demo password reset and activity emails with EmailJS

This is a localhost-only demo. It cannot use the production site or the shared MongoDB Atlas database. It sends only to the one to five addresses you explicitly allow, never forwards real users' reset links, and does not change the production Resend setup.

## EmailJS dashboard

Use a separate Gmail account for the sender, not a personal or work inbox you use every day. In **Email Services**, add Gmail, connect that account, and note the Service ID. In **Account → Security**, select **Server-side** API access and require the private key where that is a separate control. Keep the Account public/private keys in backend credentials only. Avoid changing the security settings of an EmailJS account that another website uses for browser forms.

Create two templates. Set the To Email field in both to `{{to_email}}`. Never put an extra fixed address in Cc/Bcc. Use ordinary escaped double braces.

1. **ServeHub Demo Password Reset**. Subject: `[DEMO] Reset your ServeHub password`. Body: `You requested a ServeHub demo password reset. Open {{reset_link}} within {{expires_minutes}} minutes. If this wasn't you, ignore the message.` Make the URL a link if desired. **Disable email history for this template** in its settings before enabling recovery; the reset link is a credential. If the dashboard cannot disable history, leave demo resets off.
2. **ServeHub Demo Notification**. Subject: `{{subject}}`. Body: `{{message}}`. Use an HTML element with `white-space: pre-wrap` if using an HTML template so the line breaks remain readable.

## Isolated ServeHub test

Use an isolated loopback MongoDB replica set (MongoDB transactions require a replica set). Never replace your usual production-connected configuration with this in a running ServeHub instance. In a separate checkout or shell, set these backend-only values privately:

```dotenv
NODE_ENV=development
MONGODB_URI=mongodb://127.0.0.1:27017/servehub_email_demo?replicaSet=rs0
SERVEHUB_EMAIL_PROVIDER=emailjs
EMAILJS_SERVICE_ID=
EMAILJS_PUBLIC_KEY=
EMAILJS_PRIVATE_KEY=
EMAILJS_RESET_TEMPLATE_ID=
EMAILJS_NOTIFICATION_TEMPLATE_ID=
EMAILJS_DEMO_RECIPIENTS=
EMAILJS_RESET_HISTORY_DISABLED=true
PASSWORD_RESET_WEB_ORIGIN=http://localhost:5173
NOTIFICATION_EMAIL_WEB_ORIGIN=http://localhost:5173
NOTIFICATION_EMAIL_ENABLED=true
```

Fill `EMAILJS_DEMO_RECIPIENTS` with inboxes you control, comma-separated (no more than five). Set a dedicated local JWT secret as described in the README. Start the frontend and backend against these test settings, create disposable accounts, and test only with accounts you own. Use a customer or provider for recovery; admin recovery is not part of this feature. Customers and providers need a verified inbox (Google sign-in or completed recovery) to receive booking/application mail. For a password-based demo account, reset it successfully first to establish inbox ownership. Reset links are single-use as usual.

Check the inbox for a reset link, use it at localhost, and confirm it cannot be reused. Then have a disposable provider accept a sample booking and check for `[DEMO] ServeHub: Booking confirmed`. EmailJS demo booking alerts are attempted only once per event to avoid duplicate mail when delivery is ambiguous. Real production notifications use the separate [Resend setup](email-notifications.md).

Do not paste keys in chat, commit them, put them in Vite variables, or screenshot credentials or reset links.
