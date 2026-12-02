# Hadiya Zone Portal — Operations, Break-Glass Security & Backup Runbook

## 1. Break-Glass Administrator Password Reset Policy
Because Hadiya Zone office staff do not yet rely on universal external government email delivery, password resets follow an audited Super Administrator break-glass procedure:

1. **Authorized Issuers**: Only an active `SUPER_ADMIN` (Zone ICT Directorate Lead or authorized deputy; minimum two active Super Admin accounts maintained in production) may issue a temporary password reset.
2. **Identity Verification Before Reset**:
   - The requesting `COMMUNICATION_OFFICER` or `DEPARTMENT_OFFICER` submits a ticket via `POST /api/auth/forgot-password` (or contacts the ICT desk directly if locked out).
   - Before issuing credentials, the Super Administrator verifies the staff member's identity out-of-band (official employee ID badge, department head confirmation, or registered phone call-back).
3. **Response Target (SLA)**:
   - Account lockouts and urgent operational resets: **within 2 business hours**.
   - Routine password reset requests: **same working day (<= 8 business hours)**.
4. **Immediate Session & Token Revocation**:
   - Calling `PATCH /api/admin/password-resets/:id` or `PUT /api/admin/users/:id` atomically increments `users.token_version = token_version + 1` and sets `must_change_password = 1`.
   - Every previously issued `hadiya_admin_token` cookie for that account is immediately rejected (`401`) on its next API call, and the event is permanently recorded in `audit_logs`.
   - Temporary passwords must never be shared in public chat groups and must be rotated immediately on first login.
5. **Emergency CLI Break-Glass (If All Super Admins Locked Out)**:
   - On the application host with OS/MySQL privileges, run `node src/utils/seedAdmins.js` or rotate the Super Admin hash in MySQL while incrementing `token_version = token_version + 1` and clearing `rate_limits` (`DELETE FROM rate_limits WHERE rate_key LIKE 'uid:%' OR rate_key LIKE 'id:%'`).

---

## 2. Private Uploads Storage, Backup & Malware Policy
Citizen attachments (`service_requests`), HR CVs/credentials (`vacancy_applications`), and procurement bids (`bid_submissions`) are stored in `server/private_uploads/` outside the Express static `/uploads` mount root and streamed exclusively through authenticated, department-isolated controllers with `X-Content-Type-Options: nosniff`.

1. **Pilot Daily Backup Schedule (Required Before Real Citizen Data)**:
   - Schedule a daily off-host / encrypted snapshot every night at **02:00 EAT** covering BOTH:
     - **MySQL Dump** (single-transaction consistent snapshot):
       ```bash
       mysqldump --single-transaction --routines --triggers -u "$DB_USER" -p"$DB_PASSWORD" hadiyaZoneAdministration | gzip > /backups/hz_db_$(date +%F).sql.gz
       ```
     - **Private Uploads Archive** (`server/private_uploads/`):
       ```bash
       tar -czf /backups/hz_private_uploads_$(date +%F).tar.gz -C /path/to/server private_uploads
       ```
   - Retain at least 30 daily backups and test quarterly restore verification.
2. **Upload Scanning Limitations & Pre-Wide-Scale Hardening**:
   - Currently `upload.middleware.js` enforces strict extension + MIME + magic-byte signature validation (`PDF`, `PNG`, `JPEG`, `WebP`, `DOCX` ZIP container + basic `vbaProject.bin` check).
   - Note: Basic byte scanning for macro markers inside DOCX/XLSX is not a full antivirus engine. Before Zone-wide public scale-out, integrate a ClamAV (`clamd`) scan hook prior to persisting private files and isolate `private_uploads/` onto dedicated encrypted object/block storage.

---

## 3. Reverse Proxy, Security Headers & Gateway Environment Variables
- `TRUST_PROXY`: Keep `false` (default) if Node is exposed directly to prevent spoofed `X-Forwarded-For` headers from bypassing MySQL-backed `rate_limits`. Set `TRUST_PROXY=1` (or your proxy subnet) **only** behind your single trusted Nginx/Caddy/ALB reverse proxy.
- `COOKIE_SECURE`: Must remain enabled (`true` in production over HTTPS) for `HttpOnly`, `SameSite=Strict` admin session cookies.
- **Notifications (`notification_outbox`)**:
  - `ETHIO_TELECOM_SMS_URL`, `ETHIO_TELECOM_SMS_TOKEN`, `ETHIO_TELECOM_SENDER_ID` (Amharic SMS dispatch on receipt, action-required, and resolution).
  - `EMAIL_GATEWAY_URL`, `EMAIL_GATEWAY_TOKEN` (email fallback for tenders and vacancies).
- **SLA Clock Job (`sla_job_runs`)**:
  - Runs automatically every `SLA_SYNC_INTERVAL_MS` (default `300000` ms = 5 minutes). Monitor `/api/admin/sla/scorecard` (`lastSyncRun.isStalled`) for stalled runs.
- **Fayda FIN & QR Vault Limitations**:
  - Stored `fayda_fin` values are format-validated (`12–16` digits) and do not perform live national Fayda e-KYC/biometric verification. QR vault codes confirm portal issuance and SHA-256 checksum integrity only.
