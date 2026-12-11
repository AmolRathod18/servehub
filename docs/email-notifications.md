# ServeHub email notifications

These are transactional updates, not marketing emails. Email is disabled by default and does not replace the in-app booking alerts.

| Recipient | Emails |
| --- | --- |
| Customer | Request received, provider accepts or declines, booking cancelled, service ready to confirm, booking automatically confirmed |
| Service provider | New request, cancellation, customer confirms completion or reports an issue, booking automatically confirmed, application received, application approved or returned for changes |
| Admin | Application submitted for review, customer reports a booking issue |

Email goes to the current account address. Public accounts must have linked a verified Google email or completed password recovery through their mailbox. Password-only sign-up does not verify ownership by itself. Admin addresses are operator-provisioned. Each message includes a link to the relevant signed-in page; there are no attachments, addresses, phone numbers, identity documents, or dispute/rejection notes. Routine in-app completion reminders do not duplicate as email.

## Enable on Render

1. Verify a sending domain in [Resend](https://resend.com/docs/dashboard/domains/introduction). Its default test sender can only email the exact inbox on your Resend account; it cannot deliver to other users.
2. In the **backend** environment, set `RESEND_API_KEY` to a sending key, `NOTIFICATION_EMAIL_FROM` to an address on the verified domain, and `NOTIFICATION_EMAIL_WEB_ORIGIN` to the public frontend origin (for example, `https://servehub-dusky.vercel.app`, without a route). Sender and origin may instead reuse `PASSWORD_RESET_FROM` and `PASSWORD_RESET_WEB_ORIGIN`. Never put the key in Git, chat, or a `VITE_` variable.
3. Test in a separate environment with disposable customer/provider/admin accounts and inboxes you control. Set `NOTIFICATION_EMAIL_ENABLED=true` there, exercise the booking and application paths, and confirm delivery in Resend and the inboxes. Once approved, set the same flag on Render to activate it for new events.

## Delivery behavior

Each new eligible event queues alongside the saved change in MongoDB. A background worker sends independently of the web request. No existing events are backfilled. Temporary failures retry with a stable Resend idempotency key; the queue expires after 12 hours to avoid stale messages and stay within Resend's 24-hour deduplication window. Pending requests and completion prompts are skipped if the booking has already moved on. The queue's “accepted” outcome means accepted by the email provider, not confirmed inbox delivery. Check the Resend dashboard for delivery and bounce status. Set the enable flag to `false` to stop both queueing and sending. A Render instance that spins down does not process the queue until it wakes again.

Local tests can use `npm --prefix backend test`; they do not send real mail.
