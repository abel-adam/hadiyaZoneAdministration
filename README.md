# Hadiya Zone Administration — Official Digital Public Services & Governance Platform

Official web portal, digital e-services engine, e-GP procurement system, civil service recruitment portal, and multi-role governance platform for **Hadiya Zone Administration** (Central Ethiopia Regional State, Hosaena).

---

## System Architecture

```mermaid
flowchart LR
  Citizen["Citizens / Vendors (EN / አማ / HD)"] -->|HTTPS + Dual Calendar| Client["React 19 + Vite 8 + Tailwind v4"]
  Admin["3-Role Staff (Super Admin / Comm / Dept)"] -->|HttpOnly JWT + CSRF| Client
  Client -->|/api/public, /api/auth, /api/admin| Api["Express 5 API + Helmet + Rate Limiters"]
  Api -->|Parameterized SQL + FOR UPDATE| MySQL[("MySQL 8 (Single Consolidated Schema)")]
  Api -->|Quarantined Files + Magic-Byte Scan| Storage["uploads/ & private_uploads/"]
  Api -->|/api-docs| Docs["OpenAPI 3.0.3 Reference"]
```

---

## Key Platform Capabilities

- **3-Role Governance & Strict Organizational Isolation:**
  - `SUPER_ADMIN`: Zone Chief & IT Governance Console — monitors platform delivery, manages roles/permissions (`role_permissions`), resolves password reset tickets, administers Woredas & Offices directories, and maintains portal settings. Enforces **one administrator account per office** plus **unique email and username** checks.
  - `COMMUNICATION_OFFICER` (**Four-Eyes Editorial Control**): Zone Communication Affairs — drafts, localizes (`EN`, `አማ`, `HD`), and submits News, Official Notices, Procurement Tenders, Events, Initiatives, Public Services, Tourism/Culture entries, and Official Documents. Peer Communication Officers review and publish via the Peer Review Queue.
  - `DEPARTMENT_OFFICER` (**Office-Isolated Desk Accounts**): Each office has a dedicated desk account handling its own Citizen E-Service Applications (`HZ-SRV-*`), Officer-Assigned Office Visits (`HZ-APT-*`), Citizen Complaints/Inquiries (`HZ-FDB-*`), Civil Service Vacancies (`HZ-JOB-*`), and e-GP Bid Evaluations (`HZ-BID-*`).
- **e-GP Procurement Sealed Envelope Standard:** Enforces non-expired Trade Licenses & Tax Clearances, mandatory CPO security references, UTC closing cutoffs, **server-side sealing of financial offers and BoQs until closing passes and formal committee bid opening (`POST /api/admin/tenders/:id/open-bids`)**, bidder Q&A clarifications, and public contract award notices.
- **Civil Service Vacancy Recruitment Pipeline:** Multi-stage workflow (`SUBMITTED` -> `UNDER_SCREENING` -> `ELIGIBLE` -> `SHORTLISTED` -> `EXAM` -> `INTERVIEW_SCHEDULED` -> `OFFER_EXTENDED` -> `SELECTED` -> `HIRED`, plus `DISQUALIFIED`/`NOT_SELECTED`), anti-duplicate checks (Email, Phone, National/Kebele ID, Fayda FIN), and server-side deadline locks.
- **Officer-Assigned Office Visits & Atomic Slot Control:** Citizens submit service applications online (`POST /api/public/service-requests`); Department Officers then assign Hosaena office visit slots (`office_slot_configs`, `office_holiday_blocks`, row-locked `FOR UPDATE` transactions), while citizens can track or self-cancel booked visits (`HZ-APT-*`) via `/track`.
- **Verified Official Document Vault (`/verify/:code`):** SHA-256 hashes (`document_verifications`) printed as QR seals on official notices, contract awards, service receipts, appointment passes, job receipts, and sealed bid confirmations.
- **Fayda Digital ID & Dual Calendar Support:** 12–16 digit `fayda_fin` format validation, synchronized Gregorian (`GC`) and Ethiopian Calendar (`EC`) dates, and `EN` / `አማ` / `HD` localization.

---

## Technology Stack

- **Frontend:** React 19, Vite 8, React Router v7, Tailwind CSS v4, Framer Motion, Lucide Icons, Axios, `qrcode.react`
- **Backend:** Node.js (v20+ recommended), Express 5, MySQL 8 (`mysql2`), JWT (`jsonwebtoken`), `bcryptjs`, Multer, Helmet, CORS, magic-byte & OOXML ZIP validation (`upload.middleware.js`)
- **Database:** MySQL 8.0+ using one single consolidated SQL file: `database/hadiya zone website db.sql`

---

## Repository Structure

```text
hadiyaZoneAdministration/
├── client/
│   ├── public/                     # Static public images & favicon
│   ├── src/
│   │   ├── components/             # Common UI (`PageHero`, `DualDateBadge`, `QrConfirmationSlip`, `ScheduleCalendar`), home sections, layout, admin subpanels
│   │   ├── context/                # `AuthContext` & `LanguageContext` (EN / አማ / HD)
│   │   ├── features/               # Domain UI modules (`services/`, `procurement/`, `dashboard/`, `admin/`)
│   │   ├── pages/
│   │   │   ├── public/             # Home, Initiatives, News, Offices, Woredas, Services, Vacancies, Procurement, TrackStatus, VerifyDocument, Tourism, Documents, Gallery, Contact, About
│   │   │   └── admin/              # Overview, Approvals Queue, Content Studio, ServiceRequests, Vacancies, ProcurementSubmissions, Users/Roles, Settings
│   │   ├── services/               # Axios API clients (`api.js`, `portalService.js`)
│   │   └── utils/                  # `ethiopianCalendar.js`, `dateSchedule.js`, `recentTickets.js`, permissions & exports
│   ├── tests/portal.test.mjs       # Client utility & RBAC tests
│   └── vite.config.mjs             # Vite dev proxy (`/api` and `/uploads` -> `http://localhost:5000`)
├── database/
│   └── hadiya zone website db.sql  # Complete single-file MySQL 8 schema + reference & showcase data
└── server/
    ├── .env.example                # Environment variable template
    ├── private_uploads/            # Non-static protected uploads (`service_requests/`, `vacancy_applications/`, `bid_submissions/`)
    ├── uploads/                    # Publicly served images & downloadable portal PDFs
    ├── src/
    │   ├── config/db.js            # MySQL pool & `withTransaction` helper
    │   ├── controllers/            # Thin HTTP controllers & admin domain controllers
    │   ├── middleware/             # `auth`, `rateLimiter`, `upload`, `validate`, `errorHandler`
    │   ├── routes/                 # Modular domain routers mounted in `api.routes.js`
    │   ├── services/               # Business logic, state machines & transactions
    │   └── utils/                  # `ethiopianCalendar.js`, `stateMachines.js`, `seedAdmins.js`, `resetSuperAdmin.js`, `validators.js`, `auditLogger.js`
    ├── tests/api.test.js           # Automated API, RBAC, concurrency, e-GP, SLA & security test suite (`node --test`)
    └── server.js                   # Express app entrypoint
```

---

## Setup & Running Locally (Step-by-Step)

### Prerequisites
- **Node.js** `>= 20.x` and **npm**
- **MySQL** `8.0+` running on `127.0.0.1:3306` (or your configured host/port)

### 1. Import the Database (Single SQL File)
All **40 tables** and essential system bootstrap data (RBAC roles, permissions, content categories, portal settings, and the initial Super Admin account) are contained in one file: `database/hadiya zone website db.sql` (~49 KB). All offices, woredas, staff accounts, media, news, services, vacancies, and tenders start clean so administrators can add them directly from the Admin Panel.

Run from the project root:
```bash
mysql -u root -p < "database/hadiya zone website db.sql"
```
*(Or open `database/hadiya zone website db.sql` in MySQL Workbench / phpMyAdmin and execute it.)*

### 2. Configure Backend Environment (`server/.env`)
Create `server/.env` from `server/.env.example`:
```bash
cd server
cp .env.example .env
```
Update `server/.env` with your local/production values:
- `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_USER=root`, `DB_PASSWORD=<your_mysql_password>`, `DB_NAME=hadiyaZoneAdministration`
- `CLIENT_URL=http://localhost:5173` (or your production frontend URL; comma-separated for multiple origins)
- `JWT_SECRET=<at_least_32_random_characters>` (required; server rejects short/weak secrets)
- `COOKIE_SECURE=false` for local HTTP (`true` in HTTPS production)
- `TRUST_PROXY=false` (`1` only if deployed behind a single trusted reverse proxy such as Nginx/Caddy)

### 3. Install Dependencies & Start the Backend
```bash
cd server
npm install
npm run dev      # development with nodemon (or `npm start` for production)
```
The API server starts on `http://localhost:5000` (health check: `GET /api/health`, Swagger/OpenAPI docs: `http://localhost:5000/api-docs`).

### 4. Install Dependencies & Start the Frontend
In a second terminal:
```bash
cd client
npm install
npm run dev      # starts Vite dev server on http://localhost:5173
```
In development, `client/vite.config.mjs` automatically proxies `/api` and `/uploads` requests to `http://localhost:5000`.
For production deployment where frontend and backend are on different origins, set `VITE_API_URL=https://api.yourdomain.gov.et/api` before running `npm run build` in `client/`.

---

## Administrator Accounts & Recovery

### Default Seeded Account (Included in `database/hadiya zone website db.sql`)
- **IT Super Admin (`SUPER_ADMIN`):** `superadmin@hadiyazone.gov.et` (username: `abel.superadmin`)
- **Default password:** `Hadiya@2026` *(change immediately via Profile → Change Password after signing in)*

After signing in as Super Admin, you can add **Government Offices**, **Woredas**, and **Communication / Department Officers** directly from the Admin Panel.

### Creating Initial Super Admin on an Empty `users` Table
If you clear the `users` table in production, set `SEED_ADMIN_NAME`, `SEED_ADMIN_USERNAME`, `SEED_ADMIN_EMAIL`, and `SEED_ADMIN_PASSWORD` in `server/.env` and run:
```bash
cd server
npm run seed
```

### Break-Glass Super Admin Password Reset
If a `SUPER_ADMIN` is locked out and no second `SUPER_ADMIN` is available to reset them from the Admin UI (**Users & Roles → Password Resets**), run the CLI recovery script on the server:
```bash
cd server
npm run reset-superadmin -- <email-or-username> "<NewStrongPassword!1>"
```

---

## Automated Testing & Production Build

Run backend API, RBAC, concurrency, e-GP, SLA & security tests (`server/`):
```bash
cd server
npm test
```

Run frontend build & unit tests (`client/`):
```bash
cd client
npm run build
npm test
```
