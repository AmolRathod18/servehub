# Password recovery

Customers and providers can request a password-reset email from the sign-in page. The admin sign-in remains separate and doesn't support public self-service recovery. Google sign-in remains available. The email link expires after 20 minutes and can only be used once. Setting a new password ends older ServeHub sessions.

## Email configuration

Set these on the backend only (the root `.env` for local development, or the API service environment in production):

- `RESEND_API_KEY`: a sending key for the verified sender's domain. Never put this in Git, a chat, or the Vite environment.
- `PASSWORD_RESET_FROM`: an approved sender, for example `ServeHub <no-reply@example.com>` using your verified domain.
- `PASSWORD_RESET_WEB_ORIGIN`: the exact frontend origin the email should open, with no path. Use `http://localhost:5173` for local development only, or your HTTPS ServeHub URL for production. The API will never use a request Host header to construct reset links.

Restart the API after configuring mail. Without these settings the app reports that reset email is unavailable; it does not pretend to send. Use a disposable customer account and an inbox you control for your first email delivery check. Do not point a local reset test at a real customer account. Backend tests stub the mail provider and do not send email.

## Deployment

Deploy the matching frontend and backend together. The rate limits are per process and use Express's trusted client IP. If deploying behind a proxy or across multiple instances, review the proxy configuration and add a shared or gateway-level limit before relying on this feature at scale. Never trust arbitrary forwarded client IP headers. Review operational delivery failures and confirm mail arrives before making the flow generally available.
