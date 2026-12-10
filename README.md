# ServeHub — Verified Services and Booking Platform

ServeHub is a MERN platform for verified service-provider profiles and customer booking requests. Providers can maintain a profile, upload private verification documents, submit an application, and manage availability after approval. Customers can request appointments with approved, publicly listed providers, while administrators manage reviews, bookable services, and bookings.

## Technology

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios, React Hook Form, React Hot Toast, Lucide React
- **Backend:** Node.js, Express, Mongoose, MongoDB, JWT, Google Auth Library, bcryptjs, Multer, Express Validator

## Prerequisites

- Node.js 20 or newer and npm
- MongoDB running as a replica set (or MongoDB Atlas) so booking and reservation transactions are supported

## Setup

1. Copy `.env.example` to `.env` in the project root and set `MONGODB_URI`, `JWT_SECRET`, and admin credentials. For Atlas, replace `YOUR_PASSWORD` in the URI with your database user's URL-encoded password. Use a random `JWT_SECRET` of at least 32 characters and an admin password of at least 12 characters.
2. Install root and app dependencies:

   ```powershell
   npm install
   Push-Location backend; npm install; Pop-Location
   Push-Location frontend; npm install; Pop-Location
   ```

3. Optionally copy `frontend/.env.example` to `frontend/.env` and set frontend environment values. See Google Sign-In setup below to enable Google authentication.
4. Ensure MongoDB is available at the configured URI.
5. Create or update the administrator account:

   ```powershell
   npm run seed:admin
   ```

6. Start the API and frontend:

   ```powershell
   npm run dev
   ```

   The frontend runs at `http://localhost:5173`; the API runs at `http://localhost:5000`. Vite proxies `/api` requests to the API.

For production frontend assets, use `npm run build`. Start the API with `npm start` from the project root (or `npm run start --prefix backend`). The built frontend needs to be served by a static host or reverse proxy configured to forward `/api` to the backend.

## Environment variables

| Variable | Description |
| --- | --- |
| `NODE_ENV` | Runtime environment |
| `PORT` | Express API port (default `5000`) |
| `MONGODB_URI` | MongoDB connection string |
| `UPLOAD_DIR` | Optional absolute upload directory; defaults to `backend/uploads` |
| `JWT_SECRET` | Secret used to sign access tokens (minimum 32 characters) |
| `JWT_EXPIRES_IN` | JWT lifetime (default `7d`) |
| `GOOGLE_CLIENT_ID` | Web OAuth client ID accepted by the backend token verifier |
| `GOOGLE_CLIENT_SECRET` | Optional server-only credential; not used by the Google ID-token flow |
| `ADMIN_NAME` | Name for the seeded administrator |
| `ADMIN_EMAIL` | Email for the seeded administrator |
| `ADMIN_PASSWORD` | Password for the seeded administrator (minimum 12 characters) |
| `MAX_FILE_SIZE_MB` | Maximum upload size per file (default `5`) |
| `VITE_API_URL` | Optional frontend API base URL (default `/api`); set in `frontend/.env` if needed |
| `VITE_GOOGLE_CLIENT_ID` | Public web OAuth client ID used by Google Identity Services; set in `frontend/.env` |
| `VITE_PUBLIC_CONTACT_EMAIL` | Public contact address for the website footer and contact page; optional |

Never commit `.env`. Email/password provider registration creates provider accounts; Google sign-up supports customer and provider accounts. Admins are provisioned with the seed script.

## Google Sign-In setup

1. In Google Cloud Console, create or select a project and configure its OAuth consent screen. Add test users while the consent screen is in testing.
2. Create an OAuth client ID with application type **Web application**.
3. Add each frontend origin under **Authorized JavaScript origins**, for example `http://localhost:5173` and `https://your-production-domain`.
4. This implementation uses the Google Identity Services popup credential callback, so it does not use a redirect URI. Leave **Authorized redirect URIs** empty; only add one if you later change to a redirect-based OAuth flow.
5. Copy the same client ID to `GOOGLE_CLIENT_ID` in the project-root `.env` and `VITE_GOOGLE_CLIENT_ID` in `frontend/.env`. Restart the API and Vite after changing environment variables.
6. Google ID-token verification uses the client ID and does not require the OAuth client secret. If Google provides a secret, keep it server-side only; never use a `VITE_` variable for it.

The login screen lets new users choose Customer or Provider. This choice is used only when creating a new account; existing accounts keep their stored role. Provider Google sign-ups begin with a Draft provider profile. Admin accounts must continue to use the administrator password login.

## Deployment

### Render backend

Configure the Web Service with the repository root directory set to `backend`, build command `npm ci`, start command `npm start`, and health check path `/api/health`. If the service root directory is the repository root instead, use `npm ci --prefix backend` as the build command and `npm start --prefix backend` as the start command so backend dependencies are installed.

Set these Render environment variables:

- `NODE_ENV=production`
- `MONGODB_URI`
- `JWT_SECRET` (at least 32 characters)
- `GOOGLE_CLIENT_ID` (same Web Client ID configured in Vercel)
- `JWT_EXPIRES_IN` (optional; defaults to `7d`)

Render supplies `PORT`; the server listens on that value and falls back to `5000` for local development. Google sign-in uses the ID-token popup flow, so `GOOGLE_CLIENT_SECRET` and a backend callback URL are not required. Startup failures include the original error for Render logs; Google configuration remains optional at startup.

Uploads currently use the local filesystem. Render's default filesystem is ephemeral, so attach a persistent disk mounted at `/var/data` and set `UPLOAD_DIR=/var/data/uploads` to retain uploaded images and documents across deploys. The MongoDB records store filenames and metadata, not image bytes. Existing files are not restored by this code: copy them from a still-available source before moving to the disk, or migrate/re-upload them from backups. If files are already missing from Render, they cannot be recovered from MongoDB alone. The public photo route remains limited to approved, publicly listed providers; verification documents continue to use authenticated routes.

### Vercel frontend

Set the project root directory to `frontend`, build command to `npm run build`, and output directory to `dist`. The included `frontend/vercel.json` rewrites client-side routes to the Vite entry point so direct navigation to `/services` works. Set:

- `VITE_API_URL=https://servehub-backend-f1e9.onrender.com/api`
- `VITE_GOOGLE_CLIENT_ID` (same Web Client ID configured in Render)

Redeploy after changing Vercel environment variables. Axios requests use paths such as `/public/providers`, so the `/api` prefix belongs in `VITE_API_URL` exactly once. Authentication uses Bearer JWT headers; cookies are not required.

The backend CORS allowlist includes `https://servehub-dusky.vercel.app`, `http://localhost:5173`, and preview origins matching this Vercel project/team hostname pattern only. It does not allow arbitrary `vercel.app` sites. Google Cloud Console must list the Vercel production site and local development origin as Authorized JavaScript origins. The popup flow does not use a redirect URI.

## Application workflow

- New providers receive a `Draft` profile at registration.
- Providers may save profile updates and uploads while their application is `Draft`, `Pending`, or `Rejected`.
- Submitting validates the profile and changes status to `Pending`; providers may continue to update their profile until an admin decision.
- Admins can approve or reject only `Pending` applications. Rejection remarks are required.
- A rejected provider can update and resubmit. The new submission clears the previous decision metadata.
- Approved profiles are read-only in this release.
- Approved providers can opt into or out of public directory listings. Their contact details, private address, and verification documents are excluded from public responses.
- Each admin decision is recorded in provider review history. Admins can manage service categories and feature approved providers who have opted into public listing.
- Customers register separately from providers and can book only services enabled by an administrator for an approved, opted-in professional.
- Providers configure weekly hours and a time zone. Services must have an administrator-configured booking duration; availability is offered in 30-minute increments.
- Booking requests reserve all affected provider time slots while Pending or Accepted. After a service ends, the provider marks it complete and the booking waits up to 24 hours for customer confirmation. Customers can confirm or report an issue; a reminder is sent after 12 hours, and a persisted worker auto-confirms after the deadline if no response is received.
- The API starts a one-minute confirmation worker after MongoDB connects. Deadlines and reminder delivery are persisted in MongoDB, so the worker can resume overdue actions after a restart; transaction guards prevent duplicate decisions or notifications across concurrent API instances.
- Completion decisions, issue remarks, actors, timestamps, reminders, and status history are stored with the booking. In Admin → Bookings, admins can resolve a disputed booking with a private resolution note. Both participants receive an in-app notification; the resolution does not mark the service complete or reopen the booking.
- The customer dashboard displays booking history as a timeline and derives an In Progress display from the accepted appointment's scheduled time window. Customers can submit one saved rating and review after a booking is Completed or Auto Confirmed.
- Customers can cancel Pending bookings at any time and Accepted bookings at least 24 hours before their start. All other cancellations require provider/admin action.
- Booking status updates create persisted in-app notifications for the relevant participants. Email notification delivery is not configured in this release.

## API summary

All private endpoints use `Authorization: Bearer <JWT>`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/public/categories` | Public | Browse active public categories |
| `GET` | `/api/public/categories/:slug` | Public | View a category |
| `GET` | `/api/public/services` | Public | Search, filter, sort, and paginate informational service listings |
| `GET` | `/api/public/services/:slug` | Public | View service information |
| `GET` | `/api/public/search?q=...` | Public | Get category and service suggestions |
| `GET` | `/api/public/locations?q=...` | Public | Search locations represented by opted-in approved profiles |
| `GET` | `/api/public/providers` | Public | Search, filter, sort, and paginate approved opted-in profiles |
| `GET` | `/api/public/providers/:id` | Public | View a public profile |
| `GET` | `/api/public/providers/:id/photo` | Public | View the photo of an approved opted-in profile |
| `GET` | `/api/public/providers/:id/booking-services` | Public | List bookable services offered by an eligible professional |
| `GET` | `/api/public/providers/:id/availability?serviceId=...&date=YYYY-MM-DD` | Public | List available appointment starts |
| `POST` | `/api/auth/register` | Public | Register provider |
| `POST` | `/api/auth/register/customer` | Public | Register customer |
| `POST` | `/api/auth/login` | Public | Sign in |
| `POST` | `/api/auth/google` | Public | Verify a Google ID token, link or create a customer/provider account, and issue the application JWT |
| `GET` | `/api/auth/me` | Authenticated | Current account |
| `GET` | `/api/providers/me` | Provider | Get own profile |
| `PUT` | `/api/providers/me` | Provider | Save editable profile |
| `POST` | `/api/providers/upload` | Provider | Upload `profilePhoto` and/or `documents` as multipart form data |
| `POST` | `/api/providers/submit` | Provider | Validate and submit application |
| `GET` | `/api/providers/status` | Provider | Get own application status |
| `GET` | `/api/providers/files/:filename` | Provider | Read own private uploaded file |
| `PATCH` | `/api/providers/me/public-listing` | Provider | Enable or disable public directory listing |
| `GET` | `/api/providers/me/availability` | Provider | Get weekly availability and time zone |
| `PUT` | `/api/providers/me/availability` | Provider | Save weekly availability |
| `GET` | `/api/providers/me/bookings` | Provider | View incoming and historical bookings |
| `PATCH` | `/api/providers/me/bookings/:id/accept` | Provider | Accept a pending request |
| `PATCH` | `/api/providers/me/bookings/:id/reject` | Provider | Reject a pending request with a reason |
| `PATCH` | `/api/providers/me/bookings/:id/cancel` | Provider | Cancel an active booking with a reason |
| `PATCH` | `/api/providers/me/bookings/:id/complete` | Provider | Request customer confirmation for an ended accepted booking |
| `POST` | `/api/customer/bookings` | Customer | Create a booking request |
| `GET` | `/api/customer/bookings` | Customer | View own bookings and history |
| `PATCH` | `/api/customer/bookings/:id/cancel` | Customer | Cancel an eligible own booking |
| `PATCH` | `/api/customer/bookings/:id/confirm-completion` | Customer | Confirm completion of an awaiting booking |
| `PATCH` | `/api/customer/bookings/:id/report-issue` | Customer | Report an issue with remarks for admin review |
| `POST` | `/api/customer/bookings/:id/review` | Customer | Submit a one-time rating and review for a completed booking |
| `GET` | `/api/notifications` | Authenticated | List notifications and unread count |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark an own notification as read |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all own notifications as read |
| `GET` | `/api/admin/dashboard/stats` | Admin | Live provider totals and booking counts grouped by status |
| `GET` | `/api/admin/categories` | Admin | List service categories |
| `POST` | `/api/admin/categories` | Admin | Create a service category |
| `PATCH` | `/api/admin/categories/:id` | Admin | Update category visibility, featured state, image, description, or order |
| `DELETE` | `/api/admin/categories/:id` | Admin | Archive a category without changing existing provider profiles |
| `GET` | `/api/admin/providers` | Admin | Search/filter/paginate provider records |
| `GET` | `/api/admin/providers/:id` | Admin | Provider details |
| `GET` | `/api/admin/providers/:providerId/files/:filename` | Admin | Read a provider’s private file |
| `PATCH` | `/api/admin/providers/:id/approve` | Admin | Approve pending application |
| `PATCH` | `/api/admin/providers/:id/reject` | Admin | Reject with `{ "remarks": "..." }` |
| `PATCH` | `/api/admin/providers/:id/feature` | Admin | Feature or unfeature an approved opted-in public profile |
| `GET` | `/api/admin/services` | Admin | List catalog services and booking settings |
| `PATCH` | `/api/admin/services/:id` | Admin | Enable/disable booking and set appointment duration |
| `GET` | `/api/admin/bookings` | Admin | Search, filter, and paginate all bookings |
| `GET` | `/api/admin/bookings/:id` | Admin | View booking details |
| `PATCH` | `/api/admin/bookings/:id/cancel` | Admin | Cancel an active booking with a reason |
| `GET` | `/api/health` | Public | API health check |

Provider and customer registration collect a name, email, phone number, and password. Provider profiles also support an optional date of birth and country, state, city, area, and address.

Provider list query parameters: `search`, `status`, `category`, `location`, `page`, `limit`. Location filtering checks country, state, city, service area, and address. Uploads are limited to JPEG, PNG, WebP, or PDF; profile photos must be images. Verification documents are tagged as identity proof, address proof, or a relevant certificate. At least one identity proof is required for submission. Files are stored under `backend/uploads` and are **not** served as public static files.

The public website includes category and service browsing, search suggestions, a location selector, approved opted-in professional listings, and booking requests. Customers, providers, and admins have separate protected booking views. ServeHub does not process payments or provide ratings. In-app notifications are stored in MongoDB; email and real-time socket delivery are not configured. The Privacy and Terms pages are drafts and require owner/legal review before production use.

The backend creates the initial category and service catalog with idempotent insert-only seed operations after connecting to MongoDB. Existing catalog edits are not overwritten. Catalog services are not bookable until an admin enables them and sets a duration in the protected Services dashboard. No sample bookings or notifications are seeded. Admins can add, feature, restore, or archive categories in the protected dashboard.

## File structure

```text
frontend/src/       React pages, reusable components, layouts, auth context, API service
backend/src/        Express routes/controllers, services, Mongoose models, validation and middleware
backend/uploads/    Private local upload storage (excluded from version control)
docs/               API collection and demonstration plan
docs/screenshots/   Public landing, login, and registration screenshots
```

Public page routes: `/`, `/about`, `/services`, `/categories`, `/services/category/:categorySlug`, `/services/:serviceSlug`, `/professionals`, `/professionals/:providerId`, `/how-it-works`, `/become-a-provider`, `/contact`, `/privacy`, and `/terms`. Authentication routes include `/login`, `/admin/login`, `/register` (provider), and `/register/customer`; protected workspaces include `/provider`, `/provider/bookings`, `/customer/bookings`, `/admin`, and `/admin/bookings`.

Screenshots: [Landing page](docs/screenshots/landing-page.png), [Login](docs/screenshots/login-page.png), and [Registration](docs/screenshots/registration-page.png).

## Verification

```powershell
Push-Location backend; npm test; Pop-Location
npm run build
node --check backend/src/server.js
```

Full API integration requires a reachable MongoDB instance and configured environment variables. Admin review can be tested using the seeded admin account and a provider application submitted through the UI or Postman.

## Production notes

Local disk uploads are appropriate only for a single-instance development/demo deployment. For production, use private object storage, enforce HTTPS, configure backups and retention, add rate limiting and audit logging, and define an operational policy for sensitive identity documents. Email notifications, Swagger documentation, Docker, dark mode, and deployment automation are intentionally left as later enhancements.
