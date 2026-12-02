const express = require("express");

const router = express.Router();

const OPENAPI_SPEC = {
  openapi: "3.0.3",
  info: {
    title: "Hadiya Zone Administration Digital Portal API",
    version: "1.0.0",
    description:
      "REST API for Hadiya Zone public e-services, dual-calendar tracking, e-GP sealed tenders, civil service recruitment, verified QR document vault, Woreda SLA scorecard, and 3-role RBAC administration.",
  },
  servers: [{ url: "/api", description: "Primary Express API" }],
  tags: [
    { name: "Public", description: "Public content, directories, citizen feedback & QR verification" },
    { name: "Auth", description: "HttpOnly JWT authentication, CSRF & recovery" },
    { name: "E-Services & Tracker", description: "Service submissions, officer visits & 2FA ticket lookup" },
    { name: "Vacancies", description: "Civil service openings & recruitment screening" },
    { name: "Procurement", description: "e-GP sealed tenders, clarifications & contract awards" },
    { name: "Governance", description: "RBAC, users, password resets, SLA scorecard & audit trail" },
  ],
  paths: {
    "/": {
      get: {
        tags: ["Public"],
        summary: "Health & Readiness Check",
        responses: { 200: { description: "Database & API operational" } },
      },
    },
    "/public/home": {
      get: {
        tags: ["Public"],
        summary: "Load localized homepage portal bundle (?lang=en|am|hdy)",
        parameters: [{ name: "lang", in: "query", schema: { type: "string", enum: ["en", "am", "hdy"] } }],
        responses: { 200: { description: "Settings, offices, news, notices, events, services, documents" } },
      },
    },
    "/public/offices": {
      get: { tags: ["Public"], summary: "List active Hadiya Zone sector departments", responses: { 200: { description: "Active offices" } } },
    },
    "/public/woredas": {
      get: { tags: ["Public"], summary: "List all 13 woredas & city administrations", responses: { 200: { description: "Active woredas" } } },
    },
    "/public/verify/{code}": {
      get: {
        tags: ["Public"],
        summary: "Verify official document/receipt SHA-256 QR seal",
        parameters: [{ name: "code", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Verified record metadata" }, 404: { description: "Code not found" } },
      },
    },
    "/public/service-requests": {
      post: {
        tags: ["E-Services & Tracker"],
        summary: "Submit online citizen e-service application (multipart/form-data)",
        responses: { 201: { description: "Application created with HZ-SRV code & QR hash" } },
      },
    },
    "/public/track/{code}": {
      get: {
        tags: ["E-Services & Tracker"],
        summary: "Get non-PII status metadata for a reference code",
        parameters: [{ name: "code", in: "path", required: true, schema: { type: "string" } }],
        responses: { 200: { description: "Masked status metadata" }, 404: { description: "Not found" } },
      },
    },
    "/public/track/lookup": {
      post: {
        tags: ["E-Services & Tracker"],
        summary: "Verify second-factor credential to unlock full ticket details & official remarks",
        responses: { 200: { description: "Unlocked ticket details" }, 403: { description: "Verification mismatch" } },
      },
    },
    "/public/track/recover": {
      post: {
        tags: ["E-Services & Tracker"],
        summary: "2-factor citizen reference code recovery",
        responses: { 200: { description: "Matching tracking codes" } },
      },
    },
    "/public/vacancies": {
      get: { tags: ["Vacancies"], summary: "Browse open civil service job vacancies", responses: { 200: { description: "Open vacancies" } } },
    },
    "/public/vacancies/apply": {
      post: { tags: ["Vacancies"], summary: "Submit online vacancy application + CV/credentials", responses: { 201: { description: "Submitted HZ-JOB receipt" } } },
    },
    "/public/tenders": {
      get: { tags: ["Procurement"], summary: "Browse active e-GP public tenders", responses: { 200: { description: "Published tenders" } } },
    },
    "/public/tenders/awards": {
      get: { tags: ["Procurement"], summary: "Public contract awards register", responses: { 200: { description: "Awarded tenders" } } },
    },
    "/public/tenders/submit": {
      post: { tags: ["Procurement"], summary: "Submit sealed technical & financial vendor bid proposal", responses: { 201: { description: "Sealed HZ-BID receipt" } } },
    },
    "/auth/login": {
      post: { tags: ["Auth"], summary: "Authenticate staff account & issue HttpOnly JWT + CSRF cookies", responses: { 200: { description: "Authenticated session" }, 401: { description: "Invalid credentials" } } },
    },
    "/auth/logout": {
      post: { tags: ["Auth"], summary: "Revoke JWT via token_version increment & clear cookies (CSRF protected)", responses: { 200: { description: "Signed out" } } },
    },
    "/auth/forgot-password": {
      post: { tags: ["Auth"], summary: "Queue administrator password reset ticket by email or username", responses: { 200: { description: "Ticket queued safely" } } },
    },
    "/admin/overview-stats": {
      get: { tags: ["Governance"], summary: "Role-scoped SQL overview telemetry & KPIs", responses: { 200: { description: "Overview payload" } } },
    },
    "/admin/sla/scorecard": {
      get: { tags: ["Governance"], summary: "Woreda SLA Resolution Scorecard & active breach queue", responses: { 200: { description: "Scorecard & escalations" } } },
    },
    "/admin/users": {
      get: { tags: ["Governance"], summary: "List administrator accounts (SUPER_ADMIN)", responses: { 200: { description: "Users" }, 403: { description: "Forbidden" } } },
      post: { tags: ["Governance"], summary: "Create staff account with password policy (SUPER_ADMIN + CSRF)", responses: { 201: { description: "Created" } } },
    },
    "/admin/password-resets": {
      get: { tags: ["Governance"], summary: "List pending & resolved password reset tickets (SUPER_ADMIN)", responses: { 200: { description: "Reset tickets" } } },
    },
    "/admin/service-requests": {
      get: { tags: ["E-Services & Tracker"], summary: "List department-scoped citizen e-service applications (DEPARTMENT_OFFICER)", responses: { 200: { description: "Requests" }, 403: { description: "Forbidden for non-department roles" } } },
    },
    "/admin/tenders/submissions": {
      get: { tags: ["Procurement"], summary: "Inspect department sealed bids (DEPARTMENT_OFFICER)", responses: { 200: { description: "Bid register" } } },
    },
    "/admin/tenders/{tenderId}/open-bids": {
      post: { tags: ["Procurement"], summary: "Formal committee bid opening gate (requires closing date passed + CSRF)", responses: { 200: { description: "Financial envelopes unsealed" }, 409: { description: "Closing gate not reached" } } },
    },
    "/admin/reviews/{contentId}/decision": {
      post: { tags: ["Governance"], summary: "Four-eyes peer review decision (APPROVED / RETURNED / REJECTED)", responses: { 200: { description: "Decision recorded" } } },
    },
    "/admin/audit-logs": {
      get: { tags: ["Governance"], summary: "Immutable administrative audit trail (SQL-paginated)", responses: { 200: { description: "Audit log records" } } },
    },
  },
};

router.get("/api/openapi.json", (_req, res) => {
  return res.json(OPENAPI_SPEC);
});

router.get("/api-docs/app.js", (_req, res) => {
  res.type("application/javascript");
  return res.send(`
(async function () {
  const root = document.getElementById("spec-root");
  const res = await fetch("/api/openapi.json");
  const spec = await res.json();
  document.getElementById("api-title").textContent = spec.info.title + " v" + spec.info.version;
  document.getElementById("api-desc").textContent = spec.info.description;
  const rows = [];
  for (const [path, methods] of Object.entries(spec.paths)) {
    for (const [method, meta] of Object.entries(methods)) {
      const tag = (meta.tags && meta.tags[0]) || "General";
      const badgeClass = method === "get" ? "m-get" : method === "post" ? "m-post" : "m-put";
      rows.push(\`
        <div class="card">
          <div class="card-top">
            <span class="method \${badgeClass}">\${method.toUpperCase()}</span>
            <code class="path">/api\${path}</code>
            <span class="tag">\${tag}</span>
          </div>
          <p class="summary">\${meta.summary || ""}</p>
        </div>
      \`);
    }
  }
  root.innerHTML = rows.join("");
})();
  `.trim());
});

router.get("/api-docs", (_req, res) => {
  res.type("text/html").send(`<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>Hadiya Zone Portal — Interactive API Reference</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; background: #FAF8F5; color: #18191C; margin: 0; padding: 32px 20px; }
  .wrap { max-width: 960px; margin: 0 auto; }
  header { background: #181B20; color: #fff; padding: 24px 28px; border-radius: 20px; border-bottom: 4px solid #E5A124; margin-bottom: 24px; }
  .kicker { color: #E5A124; font-size: 11px; font-weight: 800; letter-spacing: 0.1em; text-transform: uppercase; margin: 0 0 6px; }
  h1 { margin: 0; font-size: 24px; }
  .desc { color: #d6d3d1; font-size: 13px; line-height: 1.5; margin: 8px 0 14px; }
  .links a { color: #FDE68A; font-size: 12px; font-weight: 700; text-decoration: none; margin-right: 16px; }
  .links a:hover { text-decoration: underline; }
  .card { background: #fff; border: 1px solid #e7e5e4; border-radius: 14px; padding: 14px 18px; margin-bottom: 10px; }
  .card-top { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
  .method { font-size: 11px; font-weight: 800; padding: 3px 9px; border-radius: 999px; color: #fff; }
  .m-get { background: #047857; }
  .m-post { background: #971A28; }
  .m-put { background: #b45309; }
  .path { font-size: 13px; font-weight: 700; color: #141517; }
  .tag { margin-left: auto; font-size: 11px; font-weight: 700; background: #f5f5f4; color: #57534e; padding: 2px 9px; border-radius: 999px; }
  .summary { margin: 8px 0 0; font-size: 13px; color: #57534e; }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <p class="kicker">Hadiya Zone Administration • OpenAPI 3.0.3</p>
      <h1 id="api-title">API Documentation</h1>
      <p id="api-desc" class="desc">Loading specification...</p>
      <div class="links">
        <a href="/api/openapi.json" target="_blank">Download OpenAPI JSON (/api/openapi.json)</a>
        <a href="/api" target="_blank">Live Healthcheck (/api)</a>
      </div>
    </header>
    <main id="spec-root"></main>
  </div>
  <script src="/api-docs/app.js"></script>
</body>
</html>`);
});

module.exports = router;
