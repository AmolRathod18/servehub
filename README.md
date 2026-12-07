# ServeHub — Service Provider Onboarding Portal

ServeHub is a MERN onboarding and application-review portal for service providers and administrators. Providers can maintain a draft profile, upload private verification documents, submit an application, and track review outcomes. Admins can search and filter providers, review profiles and documents, and approve or reject pending applications.

## Technology

- **Frontend:** React, Vite, Tailwind CSS, React Router, Axios, React Hook Form, React Hot Toast, Lucide React
- **Backend:** Node.js, Express, Mongoose, MongoDB, JWT, bcryptjs, Multer, Express Validator

## Prerequisites

- Node.js 20 or newer and npm
- MongoDB running locally or a MongoDB connection string

## Setup

1. Copy `.env.example` to `.env` in the project root and set `MONGODB_URI`, `JWT_SECRET`, and admin credentials. For Atlas, replace `YOUR_PASSWORD` in the URI with your database user's URL-encoded password. Use a random `JWT_SECRET` of at least 32 characters and an admin password of at least 12 characters.
2. Install root and app dependencies:

   ```powershell
   npm install
   Push-Location backend; npm install; Pop-Location
   Push-Location frontend; npm install; Pop-Location
   ```

3. Ensure MongoDB is available at the configured URI.
4. Create or update the administrator account:

   ```powershell
   npm run seed:admin
   ```

5. Start the API and frontend:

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
| `JWT_SECRET` | Secret used to sign access tokens (minimum 32 characters) |
| `JWT_EXPIRES_IN` | JWT lifetime (default `7d`) |
| `CLIENT_URL` | Allowed frontend origin(s), comma-separated |
| `ADMIN_NAME` | Name for the seeded administrator |
| `ADMIN_EMAIL` | Email for the seeded administrator |
| `ADMIN_PASSWORD` | Password for the seeded administrator (minimum 12 characters) |
| `MAX_FILE_SIZE_MB` | Maximum upload size per file (default `5`) |
| `VITE_API_URL` | Optional frontend API base URL (default `/api`); set in `frontend/.env` if needed |
| `VITE_PUBLIC_CONTACT_EMAIL` | Public contact address for the website footer and contact page; optional |

Never commit `.env`. Provider registration only creates provider accounts; admins are provisioned with the seed script.

## Application workflow

- New providers receive a `Draft` profile at registration.
- Providers may save profile updates and uploads while their application is `Draft`, `Pending`, or `Rejected`.
- Submitting validates the profile and changes status to `Pending`; providers may continue to update their profile until an admin decision.
- Admins can approve or reject only `Pending` applications. Rejection remarks are required.
- A rejected provider can update and resubmit. The new submission clears the previous decision metadata.
- Approved profiles are read-only in this release.
- Approved providers can opt into or out of public directory listings. Their contact details, private address, and verification documents are excluded from public responses.
- Each admin decision is recorded in provider review history. Admins can manage service categories and feature approved providers who have opted into public listing.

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
| `POST` | `/api/auth/register` | Public | Register provider |
| `POST` | `/api/auth/login` | Public | Sign in |
| `GET` | `/api/auth/me` | Authenticated | Current account |
| `GET` | `/api/providers/me` | Provider | Get own profile |
| `PUT` | `/api/providers/me` | Provider | Save editable profile |
| `POST` | `/api/providers/upload` | Provider | Upload `profilePhoto` and/or `documents` as multipart form data |
| `POST` | `/api/providers/submit` | Provider | Validate and submit application |
| `GET` | `/api/providers/status` | Provider | Get own application status |
| `GET` | `/api/providers/files/:filename` | Provider | Read own private uploaded file |
| `PATCH` | `/api/providers/me/public-listing` | Provider | Enable or disable public directory listing |
| `GET` | `/api/admin/dashboard/stats` | Admin | Dashboard counts |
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
| `GET` | `/api/health` | Public | API health check |

Provider registration collects the provider's full name, email, phone number, and password. Provider profiles also support an optional date of birth and country, state, city, area, and address.

Provider list query parameters: `search`, `status`, `category`, `location`, `page`, `limit`. Location filtering checks country, state, city, service area, and address. Uploads are limited to JPEG, PNG, WebP, or PDF; profile photos must be images. Verification documents are tagged as identity proof, address proof, or a relevant certificate. At least one identity proof is required for submission. Files are stored under `backend/uploads` and are **not** served as public static files.

The public website includes category and service browsing, search suggestions, a location selector, approved opted-in professional listings, About, How It Works, Become a Provider, Contact, Privacy, and Terms pages. Service catalog details are informational: ServeHub does not provide bookings, appointments, payments, ratings, or real-time availability. The Privacy and Terms pages are drafts and require owner/legal review before production use.

The backend creates the initial category and informational service catalog with idempotent insert-only seed operations after connecting to MongoDB. Existing catalog edits are not overwritten. Admins can add, feature, restore, or archive categories in the protected dashboard.

## File structure

```text
frontend/src/       React pages, reusable components, layouts, auth context, API service
backend/src/        Express routes/controllers, services, Mongoose models, validation and middleware
backend/uploads/    Private local upload storage (excluded from version control)
docs/               API collection and demonstration plan
docs/screenshots/   Public landing, login, and registration screenshots
```

Public page routes: `/`, `/about`, `/services`, `/categories`, `/services/category/:categorySlug`, `/services/:serviceSlug`, `/professionals`, `/professionals/:providerId`, `/how-it-works`, `/become-a-provider`, `/contact`, `/privacy`, and `/terms`. Authentication routes remain `/login`, `/admin/login`, and `/register`; protected provider and admin workspaces remain `/provider` and `/admin`.

Screenshots: [Landing page](docs/screenshots/landing-page.png), [Login](docs/screenshots/login-page.png), and [Registration](docs/screenshots/registration-page.png).

## Verification

```powershell
npm run build
node --check backend/src/server.js
```

Full API integration requires a reachable MongoDB instance and configured environment variables. Admin review can be tested using the seeded admin account and a provider application submitted through the UI or Postman.

## Production notes

Local disk uploads are appropriate only for a single-instance development/demo deployment. For production, use private object storage, enforce HTTPS, configure backups and retention, add rate limiting and audit logging, and define an operational policy for sensitive identity documents. Email notifications, Swagger documentation, Docker, dark mode, and deployment automation are intentionally left as later enhancements.
