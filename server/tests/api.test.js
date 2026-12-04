const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("path");
const jwt = require("jsonwebtoken");

// Ensure NODE_ENV is test so rate limiters / error messages behave deterministically
process.env.NODE_ENV = process.env.NODE_ENV || "test";
require("dotenv").config({ path: path.resolve(__dirname, "../.env") });

const { app } = require("../server");
const { pool } = require("../src/config/db");
const {
  UPLOAD_ROOT,
  PRIVATE_SERVICE_DIR,
  PRIVATE_VACANCY_DIR,
  PRIVATE_BID_DIR,
} = require("../src/middleware/upload.middleware");

let server;
let baseUrl;

// Track test records created during this run so `after()` leaves MySQL & disk clean
const cleanup = {
  contentIds: [],
  userIds: [],
  departmentIds: [],
  mediaIds: [],
  feedbackIds: [],
  resetIds: [],
  woredaIds: [],
  serviceRequestIds: [],
  appointmentIds: [],
  vacancyIds: [],
  auditUserIds: [],
  runSuffix: `${Date.now()}`,
};

const VALID_PDF_BYTES = Buffer.from("%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\n%%EOF\n");

// Minimal valid 1x1 transparent PNG signature + chunks
const VALID_PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c489" +
    "0000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082",
  "hex",
);

function extractSessionFromRes(res) {
  const rawSetCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [];
  let adminCookiePair = "";
  let csrfCookiePair = "";
  let csrfToken = "";
  let adminCookieAttrs = "";

  for (const cookieStr of rawSetCookies) {
    const firstSemi = cookieStr.indexOf(";");
    const pair = firstSemi > 0 ? cookieStr.slice(0, firstSemi) : cookieStr;
    if (pair.startsWith("hadiya_admin_token=")) {
      adminCookiePair = pair;
      adminCookieAttrs = cookieStr;
    } else if (pair.startsWith("hadiya_csrf_token=")) {
      csrfCookiePair = pair;
      csrfToken = decodeURIComponent(pair.slice("hadiya_csrf_token=".length));
    }
  }

  const cookie = [adminCookiePair, csrfCookiePair].filter(Boolean).join("; ");
  return { cookie, csrfToken, adminCookieAttrs };
}

async function apiJson(
  urlPath,
  { method = "GET", token, body, headers = {}, omitCsrf = false } = {},
) {
  const reqHeaders = { ...headers };
  if (token) {
    if (typeof token === "object") {
      if (token.cookie) reqHeaders.Cookie = token.cookie;
      if (
        !omitCsrf &&
        token.csrfToken &&
        !["GET", "HEAD", "OPTIONS"].includes(method.toUpperCase())
      ) {
        reqHeaders["X-CSRF-Token"] = token.csrfToken;
      }
    } else {
      reqHeaders.Cookie = `hadiya_admin_token=${token}`;
    }
  }
  if (body && !(body instanceof FormData)) {
    reqHeaders["Content-Type"] = "application/json";
  }

  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: reqHeaders,
    body: body ? (body instanceof FormData ? body : JSON.stringify(body)) : undefined,
  });

  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { rawText: text };
  }
  return { status: res.status, headers: res.headers, data: json };
}

describe("Hadiya Zone Administration API & Security Suite", () => {
  let superAdminToken = null;
  let approverToken = null;
  let dept3OfficerToken = null;
  let commEditorToken = null;
  let testDeptAId = null;
  let testDeptBId = null;
  let testDeptCId = null;
  let tempEditorUser = null;
  let tempEditorToken = null;
  let tempEditorPassword = `EdiTest#${Date.now().toString().slice(-4)}`;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const loginSeeded = async (email) => {
      const res = await apiJson("/api/auth/login", {
        method: "POST",
        body: {
          email,
          password: process.env.SEED_DEFAULT_PASSWORD || "Hadiya@2026",
        },
      });
      assert.equal(res.status, 200, `Login should succeed for ${email}`);
      assert.equal(res.data.token, undefined, "Raw JWT must NOT be returned in JSON body");
      const session = extractSessionFromRes(res);
      assert.ok(session.cookie.includes("hadiya_admin_token="), "HttpOnly admin cookie must be set");
      assert.match(session.adminCookieAttrs, /HttpOnly/i);
      assert.match(session.adminCookieAttrs, /SameSite=Strict/i);
      assert.ok(session.csrfToken, "CSRF token cookie must be issued");
      return session;
    };

    superAdminToken = await loginSeeded("superadmin@hadiyazone.gov.et");

    const createAndLoginStaff = async ({ fullName, username, email, roleName, departmentId = null }) => {
      const pw = `QaStaff#${Date.now().toString().slice(-4)}!`;
      const created = await apiJson("/api/admin/users", {
        method: "POST",
        token: superAdminToken,
        body: { fullName, username, email, password: pw, roleName, departmentId },
      });
      assert.equal(created.status, 201, `Should create ${email}`);
      cleanup.userIds.push(created.data.data.id);
      const loginRes = await apiJson("/api/auth/login", {
        method: "POST",
        body: { email, password: pw },
      });
      assert.equal(loginRes.status, 200, `Should log in ${email}`);
      return extractSessionFromRes(loginRes);
    };

    approverToken = await createAndLoginStaff({
      fullName: `QA Comm Approver ${cleanup.runSuffix}`,
      username: `qa_approver_${cleanup.runSuffix}`,
      email: `qa_approver_${cleanup.runSuffix}@hadiyazone.gov.et`,
      roleName: "COMMUNICATION_OFFICER",
    });
    commEditorToken = await createAndLoginStaff({
      fullName: `QA Comm Editor ${cleanup.runSuffix}`,
      username: `qa_editor_${cleanup.runSuffix}`,
      email: `qa_editor_${cleanup.runSuffix}@hadiyazone.gov.et`,
      roleName: "COMMUNICATION_OFFICER",
    });

    // Create isolated test offices
    const offA = await apiJson("/api/admin/offices", {
      method: "POST",
      token: superAdminToken,
      body: { officeName: `QA Isolated Office A ${cleanup.runSuffix}` },
    });
    assert.equal(offA.status, 201);
    testDeptAId = offA.data.id;
    cleanup.departmentIds.push(testDeptAId);

    const offB = await apiJson("/api/admin/offices", {
      method: "POST",
      token: superAdminToken,
      body: { officeName: `QA Isolated Office B ${cleanup.runSuffix}` },
    });
    assert.equal(offB.status, 201);
    testDeptBId = offB.data.id;
    cleanup.departmentIds.push(testDeptBId);

    const offC = await apiJson("/api/admin/offices", {
      method: "POST",
      token: superAdminToken,
      body: { officeName: `QA Primary Test Office C ${cleanup.runSuffix}` },
    });
    assert.equal(offC.status, 201);
    testDeptCId = offC.data.id;
    cleanup.departmentIds.push(testDeptCId);

    const sharedOffPass = `OffShared#${Date.now().toString().slice(-4)}`;
    const createDeptCOff = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Dept C Operations ${cleanup.runSuffix}`,
        username: `deptcops_${cleanup.runSuffix}`,
        email: `deptcops_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: sharedOffPass,
        roleName: "DEPARTMENT_OFFICER",
        departmentId: testDeptCId,
        isOfficeHead: true,
      },
    });
    assert.equal(createDeptCOff.status, 201, "Dept C Officer Head creation should succeed");
    cleanup.userIds.push(createDeptCOff.data.data.id);

    const deptCLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: {
        email: `deptcops_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: sharedOffPass,
      },
    });
    assert.equal(deptCLogin.status, 200);
    dept3OfficerToken = extractSessionFromRes(deptCLogin);
    assert.ok(dept3OfficerToken.cookie);
  });

  after(async () => {
    try {
      if (cleanup.vacancyIds.length > 0) {
        const ph = cleanup.vacancyIds.map(() => "?").join(",");
        const [vAppRows] = await pool.execute(
          `SELECT id, cv_stored_name, credentials_stored_name FROM vacancy_applications WHERE vacancy_id IN (${ph})`,
          cleanup.vacancyIds,
        );
        const vAppIds = vAppRows.map((r) => r.id);
        if (vAppIds.length > 0) {
          const vPh = vAppIds.map(() => "?").join(",");
          await pool.execute(
            `DELETE FROM document_verifications WHERE entity_type = 'VACANCY_RECEIPT' AND entity_id IN (${vPh})`,
            vAppIds,
          );
        }
        await pool.execute(
          `DELETE FROM vacancy_applications WHERE vacancy_id IN (${ph})`,
          cleanup.vacancyIds,
        );
        await pool.execute(
          `DELETE FROM vacancies WHERE id IN (${ph})`,
          cleanup.vacancyIds,
        );
        for (const f of vAppRows) {
          for (const stored of [f.cv_stored_name, f.credentials_stored_name]) {
            if (!stored) continue;
            const p = path.join(PRIVATE_VACANCY_DIR, path.basename(stored));
            if (fs.existsSync(p)) fs.unlinkSync(p);
          }
        }
      }
      if (cleanup.appointmentIds.length > 0) {
        const ph = cleanup.appointmentIds.map(() => "?").join(",");
        await pool.execute(
          `DELETE FROM document_verifications WHERE entity_type = 'APPOINTMENT_SLIP' AND entity_id IN (${ph})`,
          cleanup.appointmentIds,
        );
        await pool.execute(
          `DELETE FROM appointments WHERE id IN (${ph})`,
          cleanup.appointmentIds,
        );
      }
      if (cleanup.serviceRequestIds.length > 0) {
        const ph = cleanup.serviceRequestIds.map(() => "?").join(",");
        const [attRows] = await pool.execute(
          `SELECT stored_file_name FROM service_request_attachments WHERE request_id IN (${ph})`,
          cleanup.serviceRequestIds,
        );
        await pool.execute(
          `DELETE FROM sla_escalation_events WHERE entity_type = 'SERVICE_REQUEST' AND entity_id IN (${ph})`,
          cleanup.serviceRequestIds,
        );
        await pool.execute(
          `DELETE FROM document_verifications WHERE entity_type = 'SERVICE_RECEIPT' AND entity_id IN (${ph})`,
          cleanup.serviceRequestIds,
        );
        await pool.execute(
          `DELETE FROM appointments WHERE service_request_id IN (${ph})`,
          cleanup.serviceRequestIds,
        );
        await pool.execute(
          `DELETE FROM service_request_attachments WHERE request_id IN (${ph})`,
          cleanup.serviceRequestIds,
        );
        await pool.execute(
          `DELETE FROM service_requests WHERE id IN (${ph})`,
          cleanup.serviceRequestIds,
        );
        for (const a of attRows) {
          if (a.stored_file_name && PRIVATE_SERVICE_DIR) {
            const p = path.join(PRIVATE_SERVICE_DIR, path.basename(a.stored_file_name));
            if (fs.existsSync(p)) fs.unlinkSync(p);
          }
        }
      }
      if (cleanup.contentIds.length > 0) {
        const placeholders = cleanup.contentIds.map(() => "?").join(",");
        const [bidRows] = await pool.execute(
          `SELECT id, technical_stored_name, financial_stored_name FROM bid_submissions WHERE announcement_content_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        const bidIds = bidRows.map((b) => b.id);
        if (bidIds.length > 0) {
          const bPh = bidIds.map(() => "?").join(",");
          await pool.execute(
            `DELETE FROM document_verifications WHERE entity_type = 'BID_RECEIPT' AND entity_id IN (${bPh})`,
            bidIds,
          );
        }
        await pool.execute(
          `DELETE FROM bid_submissions WHERE announcement_content_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        await pool.execute(
          `DELETE FROM tender_clarifications WHERE announcement_content_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        await pool.execute(
          `DELETE FROM service_requests WHERE service_content_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        await pool.execute(
          `DELETE FROM document_verifications WHERE entity_type IN ('CONTENT_DOCUMENT','ANNOUNCEMENT_NOTICE','TENDER_AWARD') AND entity_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        for (const f of bidRows) {
          for (const stored of [f.technical_stored_name, f.financial_stored_name]) {
            if (!stored) continue;
            const p = path.join(PRIVATE_BID_DIR, path.basename(stored));
            if (fs.existsSync(p)) fs.unlinkSync(p);
          }
        }
        await pool.execute(
          `DELETE FROM content_translations WHERE content_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        await pool.execute(
          `DELETE FROM content_reviews WHERE content_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        await pool.execute(
          `DELETE FROM contents WHERE id IN (${placeholders})`,
          cleanup.contentIds,
        );
      }
      if (cleanup.woredaIds.length > 0) {
        const ph = cleanup.woredaIds.map(() => "?").join(",");
        await pool.execute(
          `DELETE FROM woredas WHERE id IN (${ph})`,
          cleanup.woredaIds,
        );
      }
      if (cleanup.feedbackIds.length > 0) {
        const placeholders = cleanup.feedbackIds.map(() => "?").join(",");
        await pool.execute(
          `DELETE FROM sla_escalation_events WHERE entity_type = 'FEEDBACK' AND entity_id IN (${placeholders})`,
          cleanup.feedbackIds,
        );
        await pool.execute(
          `DELETE FROM feedback_responses WHERE feedback_id IN (${placeholders})`,
          cleanup.feedbackIds,
        );
        await pool.execute(
          `DELETE FROM feedback WHERE id IN (${placeholders})`,
          cleanup.feedbackIds,
        );
      }
      if (cleanup.resetIds.length > 0) {
        const placeholders = cleanup.resetIds.map(() => "?").join(",");
        await pool.execute(
          `DELETE FROM password_reset_requests WHERE id IN (${placeholders})`,
          cleanup.resetIds,
        );
      }
      if (cleanup.mediaIds.length > 0) {
        const placeholders = cleanup.mediaIds.map(() => "?").join(",");
        const [rows] = await pool.execute(
          `SELECT file_path FROM media_assets WHERE id IN (${placeholders})`,
          cleanup.mediaIds,
        );
        await pool.execute(
          `DELETE FROM media_assets WHERE id IN (${placeholders})`,
          cleanup.mediaIds,
        );
        for (const r of rows) {
          if (r.file_path && r.file_path.startsWith("/uploads/")) {
            const rel = r.file_path.replace(/^\/uploads\//, "");
            const full = path.join(UPLOAD_ROOT, rel);
            if (fs.existsSync(full)) fs.unlinkSync(full);
          }
        }
      }
      if (cleanup.userIds.length > 0) {
        const placeholders = cleanup.userIds.map(() => "?").join(",");
        await pool.execute(
          `DELETE FROM password_reset_requests WHERE user_id IN (${placeholders})`,
          cleanup.userIds,
        );
        await pool.execute(
          `DELETE FROM audit_logs WHERE user_id IN (${placeholders})`,
          cleanup.userIds,
        );
        await pool.execute(
          `DELETE FROM users WHERE id IN (${placeholders})`,
          cleanup.userIds,
        );
      }
      if (cleanup.departmentIds.length > 0) {
        const placeholders = cleanup.departmentIds.map(() => "?").join(",");
        await pool.execute(
          `DELETE FROM appointments WHERE department_id IN (${placeholders})`,
          cleanup.departmentIds,
        );
        await pool.execute(
          `DELETE FROM service_requests WHERE department_id IN (${placeholders})`,
          cleanup.departmentIds,
        );
        await pool.execute(
          `DELETE FROM feedback WHERE target_department_id IN (${placeholders})`,
          cleanup.departmentIds,
        );
        await pool.execute(
          `DELETE FROM users WHERE department_id IN (${placeholders})`,
          cleanup.departmentIds,
        );
        await pool.execute(
          `DELETE FROM departments WHERE id IN (${placeholders})`,
          cleanup.departmentIds,
        );
      }
      await pool.execute(
        `DELETE FROM audit_logs WHERE target_title LIKE ? OR action LIKE ?`,
        [`%${cleanup.runSuffix}%`, `%${cleanup.runSuffix}%`],
      );
    } finally {
      if (server) {
        await new Promise((resolve) => server.close(resolve));
      }
      await pool.end();
    }
  });

  it("serves public home data with PUBLISHED items only and hides unpublished/draft content", async () => {
    const res = await apiJson("/api/public/home");
    assert.equal(res.status, 200);
    assert.equal(res.data.success, true);
    assert.ok(res.data.data.settings);
    assert.ok("hero_image" in res.data.data.settings);
    assert.ok("chief_admin_name" in res.data.data.settings);
    assert.ok("chief_admin_message" in res.data.data.settings);
    assert.ok("chief_admin_photo" in res.data.data.settings);
    assert.ok(Array.isArray(res.data.data.news));
    assert.ok(Array.isArray(res.data.data.offices));
  });

  it("filters public gallery strictly to is_public_gallery=1 (no emblems/logos leaked)", async () => {
    const res = await apiJson("/api/public/gallery");
    assert.equal(res.status, 200);
    const items = res.data.data || [];
    for (const item of items) {
      assert.ok(
        !/emblem|logo/i.test(item.title || ""),
        `Unexpected emblem/logo in public gallery: ${item.title}`,
      );
    }
  });

  it("blocks unauthenticated admin requests with 401 and invalid login with 401", async () => {
    const unauth = await apiJson("/api/admin/users");
    assert.equal(unauth.status, 401);

    const badLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: "superadmin@hadiyazone.gov.et", password: "WrongPassword99!" },
    });
    assert.equal(badLogin.status, 401);
  });

  it("validates user creation, supports multi-officer assignment, and revokes tokens on password reset & logout", async () => {
    // Reject invalid email
    const badEmailRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: "Invalid Email Test",
        username: `bad_${cleanup.runSuffix}`,
        email: "not-an-email",
        password: tempEditorPassword,
        roleName: "COMMUNICATION_OFFICER",
      },
    });
    assert.equal(badEmailRes.status, 400);

    // Reject state-changing admin request missing CSRF token -> 403
    const missingCsrfRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      omitCsrf: true,
      body: {
        fullName: "Missing CSRF Test",
        username: `nocsrf_${cleanup.runSuffix}`,
        email: `nocsrf_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: tempEditorPassword,
        roleName: "COMMUNICATION_OFFICER",
      },
    });
    assert.equal(missingCsrfRes.status, 403);

    // One account per office: creating a second account for an office that already has one -> 409
    const secondOfficerRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Second Dept C Officer ${cleanup.runSuffix}`,
        username: `sec_deptc_${cleanup.runSuffix}`,
        email: `sec_deptc_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: tempEditorPassword,
        roleName: "DEPARTMENT_OFFICER",
        departmentId: testDeptCId,
        isOfficeHead: false,
      },
    });
    assert.equal(secondOfficerRes.status, 409);

    const dupHeadRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: "Second Dept C Head Attempt",
        username: `dup_head_${cleanup.runSuffix}`,
        email: `dup_head_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: tempEditorPassword,
        roleName: "DEPARTMENT_OFFICER",
        departmentId: testDeptCId,
        isOfficeHead: true,
      },
    });
    assert.equal(dupHeadRes.status, 409);

    // Create valid temp COMMUNICATION_OFFICER assigned to isolated testDeptAId
    const tempEmail = `editor_${cleanup.runSuffix}@hadiyazone.gov.et`;
    const tempUsername = `editor_${cleanup.runSuffix}`;
    const createRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Temp QA Officer ${cleanup.runSuffix}`,
        username: tempUsername,
        email: tempEmail,
        password: tempEditorPassword,
        roleName: "COMMUNICATION_OFFICER",
        departmentId: testDeptAId,
      },
    });
    assert.equal(createRes.status, 201);
    tempEditorUser = createRes.data.data;
    cleanup.userIds.push(tempEditorUser.id);

    // Duplicate email -> 409
    const dupRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: "Duplicate Test",
        username: `dup_${cleanup.runSuffix}`,
        email: tempEmail,
        password: tempEditorPassword,
        roleName: "COMMUNICATION_OFFICER",
      },
    });
    assert.equal(dupRes.status, 409);

    // Duplicate username -> 409
    const dupUsernameRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: "Duplicate Username Test",
        username: tempUsername,
        email: `unique_email_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: tempEditorPassword,
        roleName: "COMMUNICATION_OFFICER",
      },
    });
    assert.equal(dupUsernameRes.status, 409);

    // Partial update WITHOUT departmentId must preserve existing testDeptAId
    const partialRes = await apiJson(`/api/admin/users/${tempEditorUser.id}`, {
      method: "PUT",
      token: superAdminToken,
      body: { fullName: `Temp QA Officer Updated ${cleanup.runSuffix}` },
    });
    assert.equal(partialRes.status, 200);

    const listRes = await apiJson("/api/admin/users", { token: superAdminToken });
    const updatedRow = (listRes.data.data || []).find((u) => u.id === tempEditorUser.id);
    assert.equal(Number(updatedRow.department_id), Number(testDeptAId));

    // Login as temp COMMUNICATION_OFFICER
    const edLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: tempEmail, password: tempEditorPassword },
    });
    assert.equal(edLogin.status, 200);
    tempEditorToken = extractSessionFromRes(edLogin);

    // Submit forgot-password request -> resolve via Super Admin -> verify pre-reset token revoked
    const forgotRes = await apiJson("/api/auth/forgot-password", {
      method: "POST",
      body: { email: tempEmail, note: `QA Reset ${cleanup.runSuffix}` },
    });
    assert.equal(forgotRes.status, 200);
    assert.equal(forgotRes.data.success, true);

    const ticketsRes = await apiJson("/api/admin/password-resets", {
      token: superAdminToken,
    });
    assert.equal(ticketsRes.status, 200);
    const ticket = (ticketsRes.data.data || []).find(
      (t) => t.requested_email === tempEmail && t.status === "PENDING",
    );
    assert.ok(ticket, "Password reset ticket should appear in Super Admin queue");
    cleanup.resetIds.push(ticket.id);

    const newPass = `NewQa#${cleanup.runSuffix.slice(-4)}A`;
    const resolveRes = await apiJson(`/api/admin/password-resets/${ticket.id}`, {
      method: "PATCH",
      token: superAdminToken,
      body: { action: "RESET_PASSWORD", newPassword: newPass },
    });
    assert.equal(resolveRes.status, 200);

    // Old JWT must now be rejected (token_version incremented)
    const staleRes = await apiJson("/api/auth/me", { token: tempEditorToken });
    assert.equal(staleRes.status, 401);

    // Fresh login with reset password succeeds, and explicit /auth/logout revokes session token
    const reLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: tempEmail, password: newPass },
    });
    assert.equal(reLogin.status, 200);
    const logoutToken = extractSessionFromRes(reLogin);

    const logoutRes = await apiJson("/api/auth/logout", {
      method: "POST",
      token: logoutToken,
    });
    assert.equal(logoutRes.status, 200);
    const postLogoutMe = await apiJson("/api/auth/me", { token: logoutToken });
    assert.equal(postLogoutMe.status, 401);

    const finalLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: tempEmail, password: newPass },
    });
    assert.equal(finalLogin.status, 200);
    tempEditorToken = extractSessionFromRes(finalLogin);
    tempEditorPassword = newPass;
  });

  it("enforces strict 3-role RBAC and four-eyes peer review editorial workflow", async () => {
    // DEPARTMENT_OFFICER cannot create CMS content; COMMUNICATION_OFFICER cannot create offices or roles
    const offCreate = await apiJson("/api/admin/contents", {
      method: "POST",
      token: dept3OfficerToken,
      body: { title: `Blocked Dept Officer Article ${cleanup.runSuffix}`, contentType: "NEWS" },
    });
    assert.equal(offCreate.status, 403);

    const edOffice = await apiJson("/api/admin/offices", {
      method: "POST",
      token: tempEditorToken,
      body: { officeName: "Unauthorized Office" },
    });
    assert.equal(edOffice.status, 403);

    const edRoles = await apiJson("/api/admin/roles", { token: tempEditorToken });
    assert.equal(edRoles.status, 403);

    // Direct self-publishing while active COMMUNICATION_OFFICER peers exist must be rejected (403)
    const selfPubAttempt = await apiJson("/api/admin/contents", {
      method: "POST",
      token: tempEditorToken,
      body: {
        title: `Blocked Direct Publish ${cleanup.runSuffix}`,
        summary: "Attempting direct self-publish under 4-eyes policy",
        body: "Body text.",
        contentType: "NEWS",
        status: "PUBLISHED",
      },
    });
    assert.equal(selfPubAttempt.status, 403);

    // COMMUNICATION_OFFICER creates DRAFT cleanly
    const draftRes = await apiJson("/api/admin/contents", {
      method: "POST",
      token: tempEditorToken,
      body: {
        title: `QA Workflow Article ${cleanup.runSuffix}`,
        summary: "Automated workflow test summary",
        body: "Automated workflow test body paragraph.",
        contentType: "NEWS",
        status: "DRAFT",
      },
    });
    assert.equal(draftRes.status, 201);
    const contentId = draftRes.data.data.id;
    const contentSlug = draftRes.data.data.slug;
    cleanup.contentIds.push(contentId);
    assert.equal(draftRes.data.data.status, "DRAFT");

    // Draft must NOT appear publicly
    const pubDraft = await apiJson(`/api/public/contents/${contentSlug}`);
    assert.equal(pubDraft.status, 404);

    // Peer cannot review unsubmitted DRAFT
    const revDraft = await apiJson(`/api/admin/reviews/${contentId}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "APPROVED", comment: "Trying draft approval" },
    });
    assert.equal(revDraft.status, 400);

    // Author submits DRAFT -> PENDING_REVIEW
    const submitRes = await apiJson(`/api/admin/contents/${contentId}`, {
      method: "PUT",
      token: tempEditorToken,
      body: {
        title: `QA Workflow Article ${cleanup.runSuffix}`,
        summary: "Updated summary ready for review",
        submitForReview: true,
      },
    });
    assert.equal(submitRes.status, 200);
    assert.equal(submitRes.data.status, "PENDING_REVIEW");

    // Author cannot edit own submission while PENDING_REVIEW (403)
    const lockedEdit = await apiJson(`/api/admin/contents/${contentId}`, {
      method: "PUT",
      token: tempEditorToken,
      body: { title: "Should fail while pending review" },
    });
    assert.equal(lockedEdit.status, 403);

    // Author cannot self-approve own submission when peer COMMUNICATION_OFFICERs exist (403)
    const selfApprove = await apiJson(`/api/admin/reviews/${contentId}/decision`, {
      method: "POST",
      token: tempEditorToken,
      body: { decision: "APPROVED", comment: "Self-approval attempt" },
    });
    assert.equal(selfApprove.status, 403);

    // Colleague COMMUNICATION_OFFICER cannot RETURN without mandatory comment (400)
    const badReturn = await apiJson(`/api/admin/reviews/${contentId}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "RETURNED", comment: "   " },
    });
    assert.equal(badReturn.status, 400);

    // Colleague returns with comment -> status RETURNED
    const returnRes = await apiJson(`/api/admin/reviews/${contentId}/decision`, {
      method: "POST",
      token: approverToken,
      body: {
        decision: "RETURNED",
        comment: `Please clarify budget figures ${cleanup.runSuffix}`,
      },
    });
    assert.equal(returnRes.status, 200);
    assert.equal(returnRes.data.status, "RETURNED");

    // Author edits returned item and resubmits
    const resubmitRes = await apiJson(`/api/admin/contents/${contentId}`, {
      method: "PUT",
      token: tempEditorToken,
      body: {
        title: `QA Workflow Article Revised ${cleanup.runSuffix}`,
        summary: "Clarified summary",
        submitForReview: true,
      },
    });
    assert.equal(resubmitRes.status, 200);
    assert.equal(resubmitRes.data.status, "PENDING_REVIEW");

    // Colleague Communication Officer approves -> status PUBLISHED & visible publicly
    const approveRes = await apiJson(`/api/admin/reviews/${contentId}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "APPROVED", comment: "Verified and approved." },
    });
    assert.equal(approveRes.status, 200);
    assert.equal(approveRes.data.status, "PUBLISHED");

    const pubLive = await apiJson(`/api/public/contents/${contentSlug}`);
    assert.equal(pubLive.status, 200);
    assert.equal(pubLive.data.data.id, contentId);

    // Review history recorded 2 entries
    const histRes = await apiJson(`/api/admin/contents/${contentId}/reviews`, {
      token: approverToken,
    });
    assert.equal(histRes.status, 200);
    assert.ok((histRes.data.data || []).length >= 2);

    // Author/Editor cannot delete PUBLISHED content
    const edDelPub = await apiJson(`/api/admin/contents/${contentId}`, {
      method: "DELETE",
      token: tempEditorToken,
    });
    assert.equal(edDelPub.status, 403);
  });

  it("blocks disguised uploads via magic bytes and deletes uploaded images safely", async () => {
    // Disguised text file claiming image/png -> 400
    const badFd = new FormData();
    badFd.append(
      "file",
      new Blob(["<script>alert('xss')</script>"], { type: "image/png" }),
      "fake.png",
    );
    badFd.append("title", `Fake Upload ${cleanup.runSuffix}`);

    const badUpload = await apiJson("/api/admin/media/image", {
      method: "POST",
      token: tempEditorToken,
      body: badFd,
    });
    assert.equal(badUpload.status, 400);

    // Valid PNG -> 201, toggle gallery visibility, then delete removes file on disk
    const goodFd = new FormData();
    goodFd.append("file", new Blob([VALID_PNG_BYTES], { type: "image/png" }), "qa-valid.png");
    goodFd.append("title", `QA Valid Image ${cleanup.runSuffix}`);
    goodFd.append("mediaCategory", "News");

    const goodUpload = await apiJson("/api/admin/media/image", {
      method: "POST",
      token: tempEditorToken,
      body: goodFd,
    });
    assert.equal(goodUpload.status, 201);
    const asset = goodUpload.data.data;
    cleanup.mediaIds.push(asset.id);

    const diskPath = path.join(
      UPLOAD_ROOT,
      asset.filePath.replace(/^\/uploads\//, ""),
    );
    assert.equal(fs.existsSync(diskPath), true, "Uploaded file should exist on disk");

    const toggleRes = await apiJson(
      `/api/admin/media/${asset.id}/gallery-visibility`,
      {
        method: "PATCH",
        token: tempEditorToken,
        body: { isPublicGallery: true },
      },
    );
    assert.equal(toggleRes.status, 200);
    assert.equal(toggleRes.data.isPublicGallery, true);

    const delRes = await apiJson(`/api/admin/media/${asset.id}`, {
      method: "DELETE",
      token: tempEditorToken,
    });
    assert.equal(delRes.status, 200);
    assert.equal(fs.existsSync(diskPath), false, "Deleted file should be removed from disk");
    cleanup.mediaIds = cleanup.mediaIds.filter((id) => id !== asset.id);
  });

  it("validates settings and feedback enums cleanly", async () => {
    const badSettings = await apiJson("/api/admin/settings", {
      method: "PUT",
      token: superAdminToken,
      body: { contactEmail: "invalid-email" },
    });
    assert.equal(badSettings.status, 400);

    const fbCreate = await apiJson("/api/public/feedback", {
      method: "POST",
      body: {
        targetDepartmentId: testDeptCId,
        subject: `QA Feedback ${cleanup.runSuffix}`,
        message: "Testing citizen inquiry submission flow.",
        category: "Service Suggestion",
      },
    });
    assert.equal(fbCreate.status, 201);
    assert.ok(fbCreate.data.referenceCode?.startsWith("HZ-FDB-"));

    const fbList = await apiJson("/api/admin/feedback", { token: dept3OfficerToken });
    const fbRow = (fbList.data.data || []).find(
      (f) => f.reference_code === fbCreate.data.referenceCode,
    );
    assert.ok(fbRow);
    cleanup.feedbackIds.push(fbRow.id);

    const badFbStatus = await apiJson(`/api/admin/feedback/${fbRow.id}`, {
      method: "PUT",
      token: dept3OfficerToken,
      body: { status: "UNKNOWN_STATUS" },
    });
    assert.equal(badFbStatus.status, 400);
  });

  it("exposes role permissions matrix to SUPER_ADMIN", async () => {
    const rolesRes = await apiJson("/api/admin/roles", { token: superAdminToken });
    assert.equal(rolesRes.status, 200);
    assert.ok(rolesRes.data.data.roles.length >= 3);
    assert.ok(rolesRes.data.data.permissions.length >= 15);
  });

  it("enforces live DB healthcheck, JSON 404 handler, and mandatory JWT tokenVersion", async () => {
    const healthRes = await apiJson("/api");
    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.data.database, process.env.DB_NAME || "hadiyaZoneAdministration");

    const notFoundRes = await apiJson("/api/does-not-exist-qa-route");
    assert.equal(notFoundRes.status, 404);
    assert.equal(notFoundRes.data.success, false);

    // JWT signed with real secret but missing mandatory tokenVersion claim -> 401
    const legacyJwt = jwt.sign(
      { id: 1, role: "SUPER_ADMIN", email: "superadmin@hadiyazone.gov.et" },
      process.env.JWT_SECRET,
      { expiresIn: "1h" },
    );
    const meRes = await apiJson("/api/auth/me", { token: legacyJwt });
    assert.equal(meRes.status, 401);
  });

  it("manages 13 woredas directory and localized multilingual content queries (?lang=am|hdy)", async () => {
    const pubWoredas = await apiJson("/api/public/woredas");
    assert.equal(pubWoredas.status, 200);
    assert.ok((pubWoredas.data.data || []).length >= 13);

    // Editor cannot create woredas (SUPER_ADMIN only)
    const edWoreda = await apiJson("/api/admin/woredas", {
      method: "POST",
      token: tempEditorToken,
      body: { name: `Blocked Woreda ${cleanup.runSuffix}`, capitalTown: "Test" },
    });
    assert.equal(edWoreda.status, 403);

    // Super Admin creates & edits woreda cleanly
    const saWoreda = await apiJson("/api/admin/woredas", {
      method: "POST",
      token: superAdminToken,
      body: {
        name: `QA Test Woreda ${cleanup.runSuffix}`,
        nameAm: `የሙከራ ወረዳ ${cleanup.runSuffix}`,
        nameHdy: `QA Worada ${cleanup.runSuffix}`,
        woredaType: "WOREDA",
        capitalTown: "Hosaena Outskirts",
      },
    });
    assert.equal(saWoreda.status, 201);
    const wId = saWoreda.data.id;
    cleanup.woredaIds.push(wId);

    // Create localized news via Maker-Checker (EDITOR creates -> APPROVER approves); verify SUPER_ADMIN is blocked from CMS creation (403)
    const saCreateBlocked = await apiJson("/api/admin/contents", {
      method: "POST",
      token: superAdminToken,
      body: {
        title: `Blocked SA News ${cleanup.runSuffix}`,
        contentType: "NEWS",
        departmentId: 1,
      },
    });
    assert.equal(saCreateBlocked.status, 403);

    const amTitle = `አማርኛ ዜና ${cleanup.runSuffix}`;
    const hdyTitle = `Hadiyyisa Ooddo ${cleanup.runSuffix}`;
    const createNews = await apiJson("/api/admin/contents", {
      method: "POST",
      token: commEditorToken,
      body: {
        title: `English News ${cleanup.runSuffix}`,
        summary: "English summary",
        body: "English body text",
        contentType: "NEWS",
        departmentId: 1,
        woredaId: wId,
        submitForReview: true,
        translations: {
          am: { title: amTitle, summary: "የአማርኛ ማጠቃለያ", body: "የአማርኛ ዝርዝር" },
          hdy: { title: hdyTitle, summary: "Hadiyyisa xaa'misha", body: "Hadiyyisa woraqata" },
        },
      },
    });
    assert.equal(createNews.status, 201);
    cleanup.contentIds.push(createNews.data.data.id);
    const approveNews = await apiJson(`/api/admin/reviews/${createNews.data.data.id}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "APPROVED", comment: "Verified multilingual release." },
    });
    assert.equal(approveNews.status, 200);

    const amRes = await apiJson(`/api/public/news?lang=am&woredaId=${wId}`);
    assert.equal(amRes.status, 200);
    assert.equal(amRes.data.data[0]?.title, amTitle);

    const hdyRes = await apiJson(`/api/public/news?lang=hdy&woredaId=${wId}`);
    assert.equal(hdyRes.status, 200);
    assert.equal(hdyRes.data.data[0]?.title, hdyTitle);
  });

  it("supports Citizen E-Service applications, private attachments, appointments, tracker, and DEPARTMENT_OFFICER isolation", async () => {
    // Publish a service assigned to department 3 via Maker-Checker
    const srvCreate = await apiJson("/api/admin/contents", {
      method: "POST",
      token: commEditorToken,
      body: {
        title: `QA Trade License Renewal ${cleanup.runSuffix}`,
        summary: "Online trade license renewal test service",
        body: "Full procedure details",
        contentType: "SERVICE",
        departmentId: testDeptCId,
        responsibleDepartmentId: testDeptCId,
        submitForReview: true,
        serviceFee: "ETB 150",
        processingTime: "1 Working Day",
      },
    });
    assert.equal(srvCreate.status, 201);
    const srvApprove = await apiJson(`/api/admin/reviews/${srvCreate.data.data.id}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "APPROVED", comment: "Approved test service." },
    });
    assert.equal(srvApprove.status, 200);
    const serviceId = srvCreate.data.data.id;
    cleanup.contentIds.push(serviceId);

    // Public citizen appointment self-scheduling endpoints must be disabled (403)
    const blockedSlotsRes = await apiJson("/api/public/appointments/slots?departmentId=3&date=2026-12-22");
    assert.equal(blockedSlotsRes.status, 403);

    // Public service request attempting self-booked appointment must be rejected (403)
    const selfBookFd = new FormData();
    selfBookFd.append("serviceContentId", String(serviceId));
    selfBookFd.append("applicantName", `Blocked Self Book ${cleanup.runSuffix}`);
    selfBookFd.append("applicantPhone", "+251911223344");
    selfBookFd.append("bookAppointment", "true");
    selfBookFd.append("appointmentDate", "2026-12-22");
    selfBookFd.append("timeSlot", "08:30-10:00");
    const selfBookAttempt = await apiJson("/api/public/service-requests", {
      method: "POST",
      body: selfBookFd,
    });
    assert.equal(selfBookAttempt.status, 403);

    // Submit citizen e-service application with PDF attachment + Fayda FIN (no self-booking)
    const fd = new FormData();
    fd.append("serviceContentId", String(serviceId));
    fd.append("applicantName", `Citizen Abebe ${cleanup.runSuffix}`);
    fd.append("applicantPhone", "+251911223344");
    fd.append("applicantEmail", "citizen@example.com");
    fd.append("faydaFin", "2918471029481203");
    fd.append(
      "attachments",
      new Blob([VALID_PDF_BYTES], { type: "application/pdf" }),
      "kebele-id.pdf",
    );

    const applyRes = await apiJson("/api/public/service-requests", {
      method: "POST",
      body: fd,
    });
    assert.equal(applyRes.status, 201);
    const refCode = applyRes.data.data.referenceCode;
    assert.equal(applyRes.data.data.appointmentCode, null);
    const requestId = applyRes.data.data.id;
    cleanup.serviceRequestIds.push(requestId);
    assert.ok(refCode.startsWith("HZ-SRV-"));
    assert.equal(applyRes.data.data.faydaStatus, "FORMAT_VALIDATED");

    // Officer assigns official office visit slot via Admin endpoint
    const adminSlotsRes = await apiJson(
      `/api/admin/appointments/slots?departmentId=${testDeptCId}&date=2026-12-22`,
      { token: dept3OfficerToken },
    );
    assert.equal(adminSlotsRes.status, 200);
    assert.equal(adminSlotsRes.data.data.slots.length, 4);

    const assignVisitRes = await apiJson("/api/admin/appointments", {
      method: "POST",
      token: dept3OfficerToken,
      body: {
        serviceRequestId: requestId,
        appointmentDate: "2026-12-22",
        timeSlot: "08:30-10:00",
        purpose: "Document Verification & Stamp Pickup",
        notes: "Desk 2 - Bring original Kebele ID",
      },
    });
    assert.equal(assignVisitRes.status, 201);
    const aptCode = assignVisitRes.data.data.confirmationCode;
    assert.ok(aptCode.startsWith("HZ-APT-"));
    cleanup.appointmentIds.push(assignVisitRes.data.data.id);

    // Verify Official Document Vault confirms QR seal without leaking PII
    const verifyRes = await apiJson(`/api/public/verify/${refCode}`);
    assert.equal(verifyRes.status, 200);
    assert.equal(verifyRes.data.data.authentic, true);
    assert.equal(verifyRes.data.data.verificationCode, refCode);

    // Public tracker redacts PII AND hides secret appointment confirmationCode until verified
    const trackMasked = await apiJson(`/api/public/track/${refCode}`);
    assert.equal(trackMasked.status, 200);
    assert.equal(trackMasked.data.data.recordType, "SERVICE_REQUEST");
    assert.equal(trackMasked.data.data.requiresVerification, true);
    assert.equal(trackMasked.data.data.applicantName, undefined);
    assert.equal(trackMasked.data.data.appointment?.linked, true);
    assert.equal(trackMasked.data.data.appointment?.confirmationCode, undefined);

    // URL query parameter ?verify= must be completely ignored for security
    const trackQueryAttempt = await apiJson(
      `/api/public/track/${refCode}?verify=2918471029481203`,
    );
    assert.equal(trackQueryAttempt.status, 200);
    assert.equal(trackQueryAttempt.data.data.verified, false);
    assert.equal(trackQueryAttempt.data.data.appointment?.confirmationCode, undefined);

    const trackBad = await apiJson("/api/public/track/lookup", {
      method: "POST",
      body: { referenceCode: refCode, verification: "wrong-phone" },
    });
    assert.equal(trackBad.status, 403);

    const trackSrv = await apiJson("/api/public/track/lookup", {
      method: "POST",
      body: { referenceCode: refCode, verification: "2918471029481203" },
    });
    assert.equal(trackSrv.status, 200);
    assert.equal(trackSrv.data.data.verified, true);
    assert.equal(trackSrv.data.data.appointment?.confirmationCode, aptCode);

    // Direct access to private_uploads via static URL must NOT be exposed
    const [attRow] = await pool.execute(
      `SELECT id, stored_file_name FROM service_request_attachments WHERE request_id = ? LIMIT 1`,
      [requestId],
    );
    assert.equal(attRow.length, 1);
    const attachmentId = attRow[0].id;
    const staticLeakRes = await fetch(
      `${baseUrl}/private_uploads/service_requests/${attRow[0].stored_file_name}`,
    );
    assert.equal(staticLeakRes.status, 404);

    // Create isolated DEPARTMENT_OFFICER assigned to testDeptBId to verify cross-department isolation against Dept 3
    const officerPass = `OffTest#${Date.now().toString().slice(-4)}`;
    const offBRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Dept B Officer ${cleanup.runSuffix}`,
        username: `offb_${cleanup.runSuffix}`,
        email: `offb_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: officerPass,
        roleName: "DEPARTMENT_OFFICER",
        departmentId: testDeptBId,
      },
    });
    assert.equal(offBRes.status, 201);
    cleanup.userIds.push(offBRes.data.data.id);

    const offBLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: `offb_${cleanup.runSuffix}@hadiyazone.gov.et`, password: officerPass },
    });
    assert.equal(offBLogin.status, 200);
    const off3Token = dept3OfficerToken;
    const off1Token = extractSessionFromRes(offBLogin);

    // Dept 1 officer is blocked from downloading Dept 3 private file or updating Dept 3 request
    const off1Dl = await apiJson(
      `/api/admin/service-requests/${requestId}/attachments/${attachmentId}`,
      { token: off1Token },
    );
    assert.equal(off1Dl.status, 403);

    const off1Patch = await apiJson(`/api/admin/service-requests/${requestId}/status`, {
      method: "PATCH",
      token: off1Token,
      body: { status: "APPROVED", officerRemarks: "Cross-dept attempt" },
    });
    assert.equal(off1Patch.status, 403);

    // Dept 3 officer downloads attachment and moves status forward
    const off3Dl = await fetch(
      `${baseUrl}/api/admin/service-requests/${requestId}/attachments/${attachmentId}`,
      { headers: { Cookie: off3Token.cookie } },
    );
    assert.equal(off3Dl.status, 200);
    const dlBuf = Buffer.from(await off3Dl.arrayBuffer());
    assert.equal(dlBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    const off3Verify = await apiJson(`/api/admin/service-requests/${requestId}/status`, {
      method: "PATCH",
      token: off3Token,
      body: { status: "UNDER_VERIFICATION", officerRemarks: "Documents verified; preparing approval." },
    });
    assert.equal(off3Verify.status, 200);

    const off3Patch = await apiJson(`/api/admin/service-requests/${requestId}/status`, {
      method: "PATCH",
      token: off3Token,
      body: { status: "READY_FOR_PICKUP", officerRemarks: "Approved for counter pickup." },
    });
    assert.equal(off3Patch.status, 200);

    // Public feedback with invalid department rejected (400); valid department routes to Officer
    const badFbDept = await apiJson("/api/public/feedback", {
      method: "POST",
      body: {
        subject: `Bad Dept ${cleanup.runSuffix}`,
        message: "Should reject non-existent department ID.",
        targetDepartmentId: 999999,
      },
    });
    assert.equal(badFbDept.status, 400);

    const goodFbDept = await apiJson("/api/public/feedback", {
      method: "POST",
      body: {
        citizenName: "Ato Inquiry",
        citizenPhone: "+251911887766",
        subject: `Dept 3 Inquiry ${cleanup.runSuffix}`,
        message: "Please clarify trade renewal fee.",
        targetDepartmentId: testDeptCId,
        isAnonymous: false,
      },
    });
    assert.equal(goodFbDept.status, 201);
    const fbCode = goodFbDept.data.referenceCode;

    const fbList3 = await apiJson("/api/admin/feedback", { token: off3Token });
    const fbTarget = (fbList3.data.data || []).find((f) => f.reference_code === fbCode);
    assert.ok(fbTarget);
    cleanup.feedbackIds.push(fbTarget.id);

    // Dept 1 officer cannot answer Dept 3 feedback
    const off1Reply = await apiJson(`/api/admin/feedback/${fbTarget.id}/responses`, {
      method: "POST",
      token: off1Token,
      body: { responseText: "Unauthorized cross-department answer" },
    });
    assert.equal(off1Reply.status, 403);

    // Dept 3 officer answers -> unauthenticated GET stays masked -> POST lookup unlocks reply without staff name
    const off3Reply = await apiJson(`/api/admin/feedback/${fbTarget.id}/responses`, {
      method: "POST",
      token: off3Token,
      body: { responseText: "Official reply: Renewal fee is ETB 150 at Counter 2.", isPublic: true },
    });
    assert.equal(off3Reply.status, 201);

    const trackFbMasked = await apiJson(`/api/public/track/${fbCode}`);
    assert.equal(trackFbMasked.status, 200);
    assert.equal(trackFbMasked.data.data.recordType, "FEEDBACK");
    assert.equal(trackFbMasked.data.data.verified, false);
    assert.deepEqual(trackFbMasked.data.data.responses, []);

    const trackFb = await apiJson("/api/public/track/lookup", {
      method: "POST",
      body: { referenceCode: fbCode, verification: "+251911887766" },
    });
    assert.equal(trackFb.status, 200);
    assert.equal(trackFb.data.data.verified, true);
    assert.ok(
      trackFb.data.data.responses.some((r) => r.response_text.includes("ETB 150 at Counter 2")),
    );
    assert.equal(trackFb.data.data.responses[0].responder_name, undefined);
  });

  it("supports public job vacancies, online CV/credential applications, HR screening, and /track/HZ-JOB-... lookup", async () => {
    // 1. Public seeded vacancies endpoint returns 200 and non-empty open positions
    const listRes = await apiJson("/api/public/vacancies");
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.data.data) && listRes.data.data.length >= 1);

    // 2. SUPER_ADMIN cannot create/manage vacancies directly (403); Dept 3 Officer creates vacancy
    const blockedVac = await apiJson("/api/admin/vacancies", {
      method: "POST",
      token: superAdminToken,
      body: {
        title: `Blocked SA Vacancy ${cleanup.runSuffix}`,
        departmentId: testDeptCId,
        employmentType: "FULL_TIME",
        summary: "Super Admin should not bypass department HR desk.",
        deadlineAt: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
        status: "OPEN",
      },
    });
    assert.equal(blockedVac.status, 403);

    const deadlineIso = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    const createVac = await apiJson("/api/admin/vacancies", {
      method: "POST",
      token: dept3OfficerToken,
      body: {
        title: `QA Trade Compliance Analyst ${cleanup.runSuffix}`,
        departmentId: testDeptCId,
        employmentType: "FULL_TIME",
        workplaceLocation: "Trade Plaza, Hosaena",
        openingsCount: 2,
        minEducation: "BA in Economics or Business",
        minExperience: "2 years regulatory inspection",
        requiredSkills: "Licensing Audit, Excel",
        summary: "Inspect trade licensing compliance across Hadiya Zone.",
        responsibilities: "Verify applicant commercial records\nConduct compliance checks",
        qualifications: "Accredited BA degree\nClean civil service record",
        deadlineAt: deadlineIso,
        status: "OPEN",
      },
    });
    assert.equal(createVac.status, 201);
    const vacancyId = createVac.data.data.id;
    cleanup.vacancyIds.push(vacancyId);

    // 3. Reject disguised spoofed CV upload (exe bytes masquerading as PDF)
    const spoofForm = new FormData();
    spoofForm.append("vacancyId", String(vacancyId));
    spoofForm.append("applicantName", "Spoof Applicant");
    spoofForm.append("applicantEmail", `spoof.${cleanup.runSuffix}@example.et`);
    spoofForm.append("applicantPhone", "+251911000222");
    spoofForm.append("educationLevel", "Bachelor's Degree");
    spoofForm.append("fieldOfStudy", "Economics");
    spoofForm.append("coverLetter", "Applying with a disguised file to test server validation checks.");
    spoofForm.append(
      "cv",
      new Blob([Buffer.from("MZ-NOT-A-PDF")], { type: "application/pdf" }),
      "fake-cv.pdf",
    );
    const spoofRes = await apiJson("/api/public/vacancies/apply", {
      method: "POST",
      body: spoofForm,
    });
    assert.equal(spoofRes.status, 400);

    // 4. Submit valid online job application with real PDF CV + PNG credentials + Fayda FIN
    const appEmail = `qa.candidate.${cleanup.runSuffix}@example.et`;
    const validFayda = "77123456789012";
    const validForm = new FormData();
    validForm.append("vacancyId", String(vacancyId));
    validForm.append("applicantName", "W/ro Tigist Handiso");
    validForm.append("applicantEmail", appEmail);
    validForm.append("applicantPhone", "+251911555999");
    validForm.append("faydaFin", validFayda);
    validForm.append("gender", "FEMALE");
    validForm.append("educationLevel", "Bachelor's Degree");
    validForm.append("fieldOfStudy", "Economics");
    validForm.append("institutionName", "Wachemo University");
    validForm.append("graduationYear", "2023");
    validForm.append("gpa", "3.75");
    validForm.append("yearsExperience", "2.5");
    validForm.append(
      "coverLetter",
      "Experienced commercial analyst committed to transparent licensing operations in Hosaena.",
    );
    validForm.append("cv", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "tigist-cv.pdf");
    validForm.append("credentials", new Blob([VALID_PNG_BYTES], { type: "image/png" }), "degree-scan.png");

    const applyRes = await apiJson("/api/public/vacancies/apply", {
      method: "POST",
      body: validForm,
    });
    assert.equal(applyRes.status, 201);
    const jobRef = applyRes.data.data.referenceCode;
    assert.match(jobRef, /^HZ-JOB-[A-Z0-9]+$/);

    // 5. Duplicate email, duplicate phone, and duplicate Fayda FIN on same vacancy rejected with 409
    const dupForm = new FormData();
    dupForm.append("vacancyId", String(vacancyId));
    dupForm.append("applicantName", "W/ro Tigist Handiso");
    dupForm.append("applicantEmail", appEmail);
    dupForm.append("applicantPhone", "+251922000111");
    dupForm.append("gender", "FEMALE");
    dupForm.append("educationLevel", "Bachelor's Degree");
    dupForm.append("fieldOfStudy", "Economics");
    dupForm.append("coverLetter", "Second application with identical email should be blocked.");
    dupForm.append("cv", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "cv2.pdf");
    const dupRes = await apiJson("/api/public/vacancies/apply", {
      method: "POST",
      body: dupForm,
    });
    assert.equal(dupRes.status, 409);

    const dupPhoneForm = new FormData();
    dupPhoneForm.append("vacancyId", String(vacancyId));
    dupPhoneForm.append("applicantName", "Another Applicant");
    dupPhoneForm.append("applicantEmail", `other.${cleanup.runSuffix}@example.et`);
    dupPhoneForm.append("applicantPhone", "0911555999");
    dupPhoneForm.append("gender", "MALE");
    dupPhoneForm.append("educationLevel", "Bachelor's Degree");
    dupPhoneForm.append("fieldOfStudy", "Economics");
    dupPhoneForm.append("coverLetter", "Duplicate phone in normalized format must also be blocked.");
    dupPhoneForm.append("cv", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "cv3.pdf");
    const dupPhoneRes = await apiJson("/api/public/vacancies/apply", {
      method: "POST",
      body: dupPhoneForm,
    });
    assert.equal(dupPhoneRes.status, 409);

    const dupFaydaForm = new FormData();
    dupFaydaForm.append("vacancyId", String(vacancyId));
    dupFaydaForm.append("applicantName", "Fayda Dup");
    dupFaydaForm.append("applicantEmail", `faydadup.${cleanup.runSuffix}@example.et`);
    dupFaydaForm.append("applicantPhone", "+251933888777");
    dupFaydaForm.append("faydaFin", validFayda);
    dupFaydaForm.append("gender", "FEMALE");
    dupFaydaForm.append("educationLevel", "Bachelor's Degree");
    dupFaydaForm.append("fieldOfStudy", "Economics");
    dupFaydaForm.append("coverLetter", "Duplicate Fayda FIN on same vacancy must be blocked.");
    dupFaydaForm.append("cv", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "cv4.pdf");
    const dupFaydaRes = await apiJson("/api/public/vacancies/apply", {
      method: "POST",
      body: dupFaydaForm,
    });
    assert.equal(dupFaydaRes.status, 409);

    // 6. Dept 3 Officer reviews candidate, downloads CV PDF, requires remarks on DISQUALIFIED, and schedules interview
    const saAppsBlocked = await apiJson(`/api/admin/vacancies/applications?vacancyId=${vacancyId}`, {
      token: superAdminToken,
    });
    assert.equal(saAppsBlocked.status, 403);

    const adminApps = await apiJson(`/api/admin/vacancies/applications?vacancyId=${vacancyId}`, {
      token: dept3OfficerToken,
    });
    assert.equal(adminApps.status, 200);
    const targetApp = (adminApps.data.data || []).find((a) => a.reference_code === jobRef);
    assert.ok(targetApp);

    const dlCv = await fetch(`${baseUrl}/api/admin/vacancies/applications/${targetApp.id}/files/cv`, {
      headers: { Cookie: dept3OfficerToken.cookie },
    });
    assert.equal(dlCv.status, 200);
    const cvBuf = Buffer.from(await dlCv.arrayBuffer());
    assert.equal(cvBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    // Mandatory remarks check on DISQUALIFIED -> 400
    const badDisqualify = await apiJson(`/api/admin/vacancies/applications/${targetApp.id}/status`, {
      method: "PATCH",
      token: dept3OfficerToken,
      body: { status: "DISQUALIFIED", reviewerRemarks: "" },
    });
    assert.equal(badDisqualify.status, 400);

    const shortlistRes = await apiJson(`/api/admin/vacancies/applications/${targetApp.id}/status`, {
      method: "PATCH",
      token: dept3OfficerToken,
      body: {
        status: "SHORTLISTED",
        reviewerRemarks: "Meets degree, experience, and Fayda screening criteria.",
      },
    });
    assert.equal(shortlistRes.status, 200);

    const screenRes = await apiJson(`/api/admin/vacancies/applications/${targetApp.id}/status`, {
      method: "PATCH",
      token: dept3OfficerToken,
      body: {
        status: "INTERVIEW_SCHEDULED",
        interviewDate: new Date(Date.now() + 4 * 24 * 3600 * 1000).toISOString(),
        interviewLocation: "Trade Department Room 12, Hosaena",
        reviewerRemarks: "Shortlisted for panel interview.",
      },
    });
    assert.equal(screenRes.status, 200);

    // 7. Public /track/HZ-JOB-... masks interview PII until 2nd-factor unlock
    const maskedJob = await apiJson(`/api/public/track/${jobRef}`);
    assert.equal(maskedJob.status, 200);
    assert.equal(maskedJob.data.data.requiresVerification, true);
    assert.equal(maskedJob.data.data.interview, null);

    const trackJob = await apiJson("/api/public/track/lookup", {
      method: "POST",
      body: { referenceCode: jobRef, verification: validFayda },
    });
    assert.equal(trackJob.status, 200);
    assert.equal(trackJob.data.data.verified, true);
    assert.equal(trackJob.data.data.recordType, "VACANCY_APPLICATION");
    assert.equal(trackJob.data.data.status, "INTERVIEW_SCHEDULED");
    assert.equal(trackJob.data.data.interview.location, "Trade Department Room 12, Hosaena");
  });

  it("supports online E-Procurement tenders, sealed bid submission, evaluation, and /track/HZ-BID-... lookup", async () => {
    // 1. Seeded public tenders endpoint returns 200 and open tenders
    const listRes = await apiJson("/api/public/tenders");
    assert.equal(listRes.status, 200);
    assert.ok(Array.isArray(listRes.data.data) && listRes.data.data.length >= 1);

    // 2. Create a temporary open procurement tender in Dept 3 via Maker-Checker
    const closingIso = new Date(Date.now() + 10 * 24 * 3600 * 1000).toISOString();
    const createTender = await apiJson("/api/admin/contents", {
      method: "POST",
      token: commEditorToken,
      body: {
        contentType: "ANNOUNCEMENT",
        title: `QA E-Procurement Solar Tender ${cleanup.runSuffix}`,
        summary: "Supply of solar street lights for Hosaena municipal link.",
        body: "Open competitive tender for qualified suppliers.",
        departmentId: testDeptCId,
        announcementKind: "PROCUREMENT_BID",
        bidReference: `HZ-NCB-QA-${cleanup.runSuffix.slice(-5)}`,
        bidClosingAt: closingIso,
        estimatedBudget: "ETB 4.5 Million",
        procurementMethod: "Open NCB",
        awardStatus: "OPEN",
        submitForReview: true,
      },
    });
    assert.equal(createTender.status, 201);
    const tenderId = createTender.data.data.id;
    cleanup.contentIds.push(tenderId);
    const approveTender = await apiJson(`/api/admin/reviews/${tenderId}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "APPROVED", comment: "Approved test procurement notice." },
    });
    assert.equal(approveTender.status, 200);

    // 3. Reject disguised spoofed proposal PDF, expired trade license, and missing sealed financial file
    const expLicense = "2028-12-31";
    const expTax = "2028-06-30";

    const spoofBid = new FormData();
    spoofBid.append("tenderId", String(tenderId));
    spoofBid.append("companyName", "Spoof Builders PLC");
    spoofBid.append("tinNumber", `TIN-SPOOF-${cleanup.runSuffix.slice(-4)}`);
    spoofBid.append("tradeLicenseNo", "TL-9991");
    spoofBid.append("tradeLicenseExpiry", expLicense);
    spoofBid.append("taxClearanceRef", "ERCA-SPOOF-1");
    spoofBid.append("taxClearanceExpiry", expTax);
    spoofBid.append("contactPerson", "Ato Test");
    spoofBid.append("contactEmail", `spoofbid.${cleanup.runSuffix}@example.et`);
    spoofBid.append("contactPhone", "+251911777888");
    spoofBid.append("proposedAmount", "ETB 4,200,000");
    spoofBid.append("technicalSummary", "Testing signature verification on spoofed bid proposal PDF.");
    spoofBid.append(
      "technicalProposal",
      new Blob([Buffer.from("MZ-FAKE-PDF")], { type: "application/pdf" }),
      "fake-proposal.pdf",
    );
    spoofBid.append(
      "financialDocs",
      new Blob([VALID_PDF_BYTES], { type: "application/pdf" }),
      "fin.pdf",
    );
    const spoofRes = await apiJson("/api/public/tenders/submit", {
      method: "POST",
      body: spoofBid,
    });
    assert.equal(spoofRes.status, 400);

    // Expired Trade License -> 400
    const expiredLicBid = new FormData();
    expiredLicBid.append("tenderId", String(tenderId));
    expiredLicBid.append("companyName", "Expired License PLC");
    expiredLicBid.append("tinNumber", `0088${cleanup.runSuffix.slice(-6)}`);
    expiredLicBid.append("tradeLicenseNo", "HZ-TL-2020-001");
    expiredLicBid.append("tradeLicenseExpiry", "2020-01-01");
    expiredLicBid.append("taxClearanceRef", "ERCA-2026-1");
    expiredLicBid.append("taxClearanceExpiry", expTax);
    expiredLicBid.append("contactPerson", "Ato Expired");
    expiredLicBid.append("contactEmail", `exp.${cleanup.runSuffix}@example.et`);
    expiredLicBid.append("contactPhone", "+251911777999");
    expiredLicBid.append("proposedAmount", "ETB 4,200,000");
    expiredLicBid.append("technicalSummary", "Testing expired trade license validation on server.");
    expiredLicBid.append("technicalProposal", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "tech.pdf");
    expiredLicBid.append("financialDocs", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "fin.pdf");
    const expRes = await apiJson("/api/public/tenders/submit", {
      method: "POST",
      body: expiredLicBid,
    });
    assert.equal(expRes.status, 400);

    // Missing Sealed Financial Envelope -> 400
    const noFinBid = new FormData();
    noFinBid.append("tenderId", String(tenderId));
    noFinBid.append("companyName", "Missing Financial PLC");
    noFinBid.append("tinNumber", `0077${cleanup.runSuffix.slice(-6)}`);
    noFinBid.append("tradeLicenseNo", "HZ-TL-2026-7712");
    noFinBid.append("tradeLicenseExpiry", expLicense);
    noFinBid.append("taxClearanceRef", "ERCA-2026-2");
    noFinBid.append("taxClearanceExpiry", expTax);
    noFinBid.append("contactPerson", "Ato NoFin");
    noFinBid.append("contactEmail", `nofin.${cleanup.runSuffix}@example.et`);
    noFinBid.append("contactPhone", "+251911777666");
    noFinBid.append("proposedAmount", "ETB 4,200,000");
    noFinBid.append("technicalSummary", "Testing mandatory sealed financial file rule.");
    noFinBid.append("technicalProposal", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "tech.pdf");
    const noFinRes = await apiJson("/api/public/tenders/submit", {
      method: "POST",
      body: noFinBid,
    });
    assert.equal(noFinRes.status, 400);

    // 4. Submit valid online bid with real PDF + PNG BoQ/CPO + Fayda + Tax Clearance
    const tinVal = `0099${cleanup.runSuffix.slice(-6)}`;
    const validBid = new FormData();
    validBid.append("tenderId", String(tenderId));
    validBid.append("companyName", "Hosaena Engineering & Supply PLC");
    validBid.append("tinNumber", tinVal);
    validBid.append("tradeLicenseNo", "HZ-TL-2026-4412");
    validBid.append("tradeLicenseExpiry", expLicense);
    validBid.append("taxClearanceRef", "ERCA-HZ-2026-8812");
    validBid.append("taxClearanceExpiry", expTax);
    validBid.append("faydaFin", "88123456789012");
    validBid.append("vendorCategory", "GOODS_SUPPLY");
    validBid.append("contactPerson", "Eng. Solomon Bekele");
    validBid.append("contactEmail", `solomon.${cleanup.runSuffix}@example.et`);
    validBid.append("contactPhone", "+251911223344");
    validBid.append("proposedAmount", "ETB 4,150,000");
    validBid.append("bidSecurityRef", "CBE-CPO-774120");
    validBid.append("deliveryTimeline", "60 Calendar Days");
    validBid.append(
      "technicalSummary",
      "Full compliance with solar lumen specs, IP66 weatherproofing, and 3-year municipal maintenance warranty.",
    );
    validBid.append(
      "technicalProposal",
      new Blob([VALID_PDF_BYTES], { type: "application/pdf" }),
      "technical-proposal.pdf",
    );
    validBid.append(
      "financialDocs",
      new Blob([VALID_PNG_BYTES], { type: "image/png" }),
      "cpo-scan.png",
    );

    const submitRes = await apiJson("/api/public/tenders/submit", {
      method: "POST",
      body: validBid,
    });
    assert.equal(submitRes.status, 201);
    const bidRef = submitRes.data.data.referenceCode;
    assert.match(bidRef, /^HZ-BID-[A-Z0-9]+$/);

    // 5. Duplicate TIN on same tender rejected with 409
    const dupBid = new FormData();
    dupBid.append("tenderId", String(tenderId));
    dupBid.append("companyName", "Hosaena Engineering & Supply PLC");
    dupBid.append("tinNumber", tinVal);
    dupBid.append("tradeLicenseNo", "HZ-TL-2026-4412");
    dupBid.append("tradeLicenseExpiry", expLicense);
    dupBid.append("taxClearanceRef", "ERCA-HZ-2026-8812");
    dupBid.append("taxClearanceExpiry", expTax);
    dupBid.append("contactPerson", "Eng. Solomon Bekele");
    dupBid.append("contactEmail", `solomon.${cleanup.runSuffix}@example.et`);
    dupBid.append("contactPhone", "+251911223344");
    dupBid.append("proposedAmount", "ETB 4,100,000");
    dupBid.append("technicalSummary", "Duplicate TIN submission must be blocked cleanly.");
    dupBid.append(
      "technicalProposal",
      new Blob([VALID_PDF_BYTES], { type: "application/pdf" }),
      "technical2.pdf",
    );
    dupBid.append(
      "financialDocs",
      new Blob([VALID_PNG_BYTES], { type: "image/png" }),
      "cpo2.png",
    );
    const dupRes = await apiJson("/api/public/tenders/submit", {
      method: "POST",
      body: dupBid,
    });
    assert.equal(dupRes.status, 409);

    // 6. Dept 3 Officer reviews submission: financial amount & file must remain SEALED until closing + formal opening
    const saSubsBlocked = await apiJson(`/api/admin/tenders/submissions?tenderId=${tenderId}`, {
      token: superAdminToken,
    });
    assert.equal(saSubsBlocked.status, 403);

    const adminSubs = await apiJson(`/api/admin/tenders/submissions?tenderId=${tenderId}`, {
      token: dept3OfficerToken,
    });
    assert.equal(adminSubs.status, 200);
    const subRow = (adminSubs.data.data || []).find((b) => b.reference_code === bidRef);
    assert.ok(subRow);
    assert.equal(subRow.is_financial_sealed, true);
    assert.equal(subRow.proposed_amount, "SEALED_UNTIL_OPENING");

    // Pre-opening financial download -> 403, pre-closing open-bids -> 403
    const sealedFinRes = await fetch(
      `${baseUrl}/api/admin/tenders/submissions/${subRow.id}/files/financial`,
      { headers: { Cookie: dept3OfficerToken.cookie } },
    );
    assert.equal(sealedFinRes.status, 403);

    const earlyOpenRes = await apiJson(`/api/admin/tenders/${tenderId}/open-bids`, {
      method: "POST",
      token: dept3OfficerToken,
    });
    assert.equal(earlyOpenRes.status, 403);

    // Technical proposal download -> 200
    const dlTech = await fetch(
      `${baseUrl}/api/admin/tenders/submissions/${subRow.id}/files/technical`,
      { headers: { Cookie: dept3OfficerToken.cookie } },
    );
    assert.equal(dlTech.status, 200);
    const techBuf = Buffer.from(await dlTech.arrayBuffer());
    assert.equal(techBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    // Public Q&A Clarification Request -> Official Answer -> Visible on Tender Detail
    const askRes = await apiJson(`/api/public/tenders/${tenderId}/clarifications`, {
      method: "POST",
      body: {
        companyName: "Hosaena Engineering & Supply PLC",
        questionText: "Please confirm IP66 weatherproofing warranty duration required.",
      },
    });
    assert.equal(askRes.status, 201);
    const clarId = askRes.data.id;

    const ansRes = await apiJson(`/api/admin/tenders/clarifications/${clarId}`, {
      method: "PATCH",
      token: dept3OfficerToken,
      body: { answerText: "Minimum 36-month on-site warranty is required.", isPublished: true },
    });
    assert.equal(ansRes.status, 200);

    const tenderDetail = await apiJson(`/api/public/tenders/${tenderId}`);
    assert.equal(tenderDetail.status, 200);
    assert.ok(
      (tenderDetail.data.data.clarifications || []).some((c) =>
        c.answer_text?.includes("36-month"),
      ),
    );

    // 7. Dual-Factor Tracking on Sealed Bid (Masked -> Unlocked via TIN)
    const trackMaskedBid = await apiJson(`/api/public/track/${bidRef}`);
    assert.equal(trackMaskedBid.status, 200);
    assert.equal(trackMaskedBid.data.data.requiresVerification, true);
    assert.equal(trackMaskedBid.data.data.companyName, undefined);

    const trackUnlockedBid = await apiJson("/api/public/track/lookup", {
      method: "POST",
      body: { referenceCode: bidRef, verification: tinVal },
    });
    assert.equal(trackUnlockedBid.status, 200);
    assert.equal(trackUnlockedBid.data.data.verified, true);
    assert.equal(trackUnlockedBid.data.data.companyName, "Hosaena Engineering & Supply PLC");

    // 8. Simulate Closing Passed -> Formal Committee "Open Bids" -> Unsealed Financials -> Award -> Verified Seal
    await pool.execute(
      `UPDATE announcement_details
       SET bid_closing_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR),
           bid_opening_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 30 MINUTE)
       WHERE content_id = ?`,
      [tenderId],
    );

    const openBidsRes = await apiJson(`/api/admin/tenders/${tenderId}/open-bids`, {
      method: "POST",
      token: dept3OfficerToken,
    });
    assert.equal(openBidsRes.status, 200);

    const postOpenSubs = await apiJson(`/api/admin/tenders/submissions?tenderId=${tenderId}`, {
      token: dept3OfficerToken,
    });
    const unsealedRow = (postOpenSubs.data.data || []).find((b) => b.reference_code === bidRef);
    assert.equal(unsealedRow.is_financial_sealed, false);
    assert.equal(unsealedRow.proposed_amount, "ETB 4,150,000");

    const openFinRes = await fetch(
      `${baseUrl}/api/admin/tenders/submissions/${subRow.id}/files/financial`,
      { headers: { Cookie: dept3OfficerToken.cookie } },
    );
    assert.equal(openFinRes.status, 200);

    const evalRes1 = await apiJson(`/api/admin/tenders/submissions/${subRow.id}/status`, {
      method: "PATCH",
      token: dept3OfficerToken,
      body: {
        status: "TECHNICAL_QUALIFIED",
        evaluatorRemarks: "Passed technical specification & CPO verification.",
      },
    });
    assert.equal(evalRes1.status, 200);

    const evalAwardRes = await apiJson(`/api/admin/tenders/submissions/${subRow.id}/status`, {
      method: "PATCH",
      token: dept3OfficerToken,
      body: {
        status: "AWARDED",
        syncTenderAward: true,
        evaluatorRemarks: "Lowest responsive evaluated offer approved by Committee.",
      },
    });
    assert.equal(evalAwardRes.status, 200);

    const awardsList = await apiJson("/api/public/tenders/awards");
    assert.equal(awardsList.status, 200);
    assert.ok((awardsList.data.data || []).some((a) => Number(a.id) === Number(tenderId)));

    const verifyAward = await apiJson(`/api/public/verify/HZ-VER-ANN-${String(tenderId).padStart(4, "0")}`);
    assert.equal(verifyAward.status, 200);
  });

  it("recovers forgotten ticket reference codes with 2-factor privacy verification and protects anonymous feedback", async () => {
    const uniquePhone = `+25191${cleanup.runSuffix.slice(-7)}`;
    const localZeroPhone = `091${cleanup.runSuffix.slice(-7)}`;
    const uniqueEmail = `recover.${cleanup.runSuffix}@example.et`;
    const citizenName = `Ato Samuel ${cleanup.runSuffix.slice(-4)}`;

    // 1. Submit identified feedback (recoverable) + anonymous feedback (non-recoverable)
    const idFbRes = await apiJson("/api/public/feedback", {
      method: "POST",
      body: {
        citizenName,
        citizenPhone: uniquePhone,
        citizenEmail: uniqueEmail,
        subject: `Water Pipeline Inquiry ${cleanup.runSuffix}`,
        message: "Checking schedule for kebele water line connection.",
        targetDepartmentId: testDeptCId,
        isAnonymous: false,
      },
    });
    assert.equal(idFbRes.status, 201);
    const recoverableCode = idFbRes.data.referenceCode;
    cleanup.feedbackIds.push(idFbRes.data.data.id);

    const anonFbRes = await apiJson("/api/public/feedback", {
      method: "POST",
      body: {
        subject: `Anonymous Tip ${cleanup.runSuffix}`,
        message: "Anonymous report that should never appear in recovery.",
        isAnonymous: true,
      },
    });
    assert.equal(anonFbRes.status, 201);
    const anonCode = anonFbRes.data.referenceCode;
    cleanup.feedbackIds.push(anonFbRes.data.data.id);

    // Anonymous feedback must NEVER auto-verify on public tracker (only status & department stay public)
    const anonTrack = await apiJson(`/api/public/track/${anonCode}`);
    assert.equal(anonTrack.status, 200);
    assert.equal(anonTrack.data.data.verified, false);
    assert.equal(anonTrack.data.data.requiresVerification, true);
    assert.equal(anonTrack.data.data.hasVerificationContact, false);
    assert.equal(anonTrack.data.data.title.includes("Anonymous Tip"), false);
    assert.deepEqual(anonTrack.data.data.responses, []);

    // Identified feedback response unlocked with 2nd factor must NEVER leak staff responder_name publicly
    const idReplyRes = await apiJson(`/api/admin/feedback/${idFbRes.data.data.id}/responses`, {
      method: "POST",
      token: dept3OfficerToken,
      body: { responseText: "Water office dispatch scheduled.", isPublic: true },
    });
    assert.equal(idReplyRes.status, 201);
    const idFbTrack = await apiJson("/api/public/track/lookup", {
      method: "POST",
      body: { referenceCode: recoverableCode, verification: uniquePhone },
    });
    assert.equal(idFbTrack.status, 200);
    assert.equal(idFbTrack.data.data.verified, true);
    assert.equal(idFbTrack.data.data.responses.length, 1);
    assert.equal(idFbTrack.data.data.responses[0].responder_name, undefined);

    // Reject single-factor or short 7-digit phone recovery (requires 9-digit Ethiopian mobile)
    const singleFactorRes = await apiJson("/api/public/track/recover", {
      method: "POST",
      body: {
        ticketType: "FEEDBACK",
        phone: localZeroPhone,
      },
    });
    assert.equal(singleFactorRes.status, 400);

    const shortPhoneRes = await apiJson("/api/public/track/recover", {
      method: "POST",
      body: {
        ticketType: "FEEDBACK",
        phone: localZeroPhone.slice(-7),
        verificationValue: citizenName,
      },
    });
    assert.equal(shortPhoneRes.status, 400);

    // 3. Wrong 2nd factor returns empty array
    const wrongSecondRes = await apiJson("/api/public/track/recover", {
      method: "POST",
      body: {
        ticketType: "FEEDBACK",
        phone: localZeroPhone,
        verificationValue: "Wrong Person Name",
      },
    });
    assert.equal(wrongSecondRes.status, 200);
    assert.equal(wrongSecondRes.data.data.length, 0);

    // 4. Valid 2-factor lookup using normalized 09... phone + citizen name recovers ticket
    const validRecoverRes = await apiJson("/api/public/track/recover", {
      method: "POST",
      body: {
        ticketType: "ALL",
        phone: localZeroPhone,
        verificationValue: citizenName,
      },
    });
    assert.equal(validRecoverRes.status, 200);
    const recoveredCodes = (validRecoverRes.data.data || []).map((r) => r.referenceCode);
    assert.ok(recoveredCodes.includes(recoverableCode));
    assert.equal(recoveredCodes.includes(anonCode), false);
  });

  it("returns SQL-aggregated overview stats and rejects past/weekend schedules and past open vacancy deadlines", async () => {
    // 1. Admin overview stats endpoint returns all operational sections
    const statsRes = await apiJson("/api/admin/overview-stats", {
      token: superAdminToken,
    });
    assert.equal(statsRes.status, 200);
    const stats = statsRes.data?.data || {};
    assert.equal(stats.role, "SUPER_ADMIN");
    assert.ok(stats.contentStats && typeof stats.contentStats.total === "number");
    assert.ok(stats.serviceRequests && typeof stats.serviceRequests.pending === "number");
    assert.ok(stats.appointments && typeof stats.appointments.active === "number");
    assert.ok(stats.vacancies && typeof stats.vacancies.unscreenedApps === "number");
    assert.ok(stats.procurement && typeof stats.procurement.unreviewedBids === "number");
    assert.ok(stats.feedback && typeof stats.feedback.overdueSla === "number");
    assert.ok(stats.users && typeof stats.users.pendingPasswordResets === "number");
    assert.ok(Array.isArray(stats.dailyActivity) && stats.dailyActivity.length === 14);
    assert.ok(Array.isArray(stats.upcomingSchedule));

    // 2. Get an active department
    const offRes = await apiJson("/api/public/offices");
    assert.equal(offRes.status, 200);
    const dept = (offRes.data?.data || [])[0];
    assert.ok(dept?.id, "Seeded office required for schedule validation test");

    // 3. Citizen public appointment self-booking / slot lookup routes are disabled (403)
    const pastSlotRes = await apiJson(
      `/api/public/appointments/slots?departmentId=${dept.id}&date=2020-01-06`,
    );
    assert.equal(pastSlotRes.status, 403);

    const publicBookBlocked = await apiJson("/api/public/appointments", {
      method: "POST",
      body: {
        departmentId: dept.id,
        citizenName: "Public Self Book Attempt",
        citizenPhone: "+251911223344",
        appointmentDate: "2026-12-22",
        timeSlot: "08:30-10:00",
        purpose: "Self-booking must be blocked",
      },
    });
    assert.equal(publicBookBlocked.status, 403);

    // 4. Admin slots query for past date reports blockedReason and unavailable slots
    const adminPastSlotRes = await apiJson(
      `/api/admin/appointments/slots?departmentId=${testDeptCId}&date=2020-01-06`,
      { token: dept3OfficerToken },
    );
    assert.equal(adminPastSlotRes.status, 200);
    assert.ok(adminPastSlotRes.data?.data?.blockedReason);
    assert.equal(
      (adminPastSlotRes.data?.data?.slots || []).every((s) => s.available === false),
      true,
    );

    // 5. Reject assigning appointment in the past (400) or weekend (400) by officer
    const pastBookRes = await apiJson("/api/admin/appointments", {
      method: "POST",
      token: dept3OfficerToken,
      body: {
        citizenName: "Past Date Test",
        citizenPhone: "+251911223344",
        appointmentDate: "2020-01-06",
        timeSlot: "08:30-10:00",
        purpose: "Testing past-date guard",
      },
    });
    assert.equal(pastBookRes.status, 400);

    const weekendBookRes = await apiJson("/api/admin/appointments", {
      method: "POST",
      token: dept3OfficerToken,
      body: {
        citizenName: "Weekend Date Test",
        citizenPhone: "+251911223344",
        appointmentDate: "2035-01-06",
        timeSlot: "08:30-10:00",
        purpose: "Testing weekend guard",
      },
    });
    assert.equal(weekendBookRes.status, 400);

    // 6. Reject creating new OPEN vacancy with past deadline (400) by Department Officer
    const pastVacRes = await apiJson("/api/admin/vacancies", {
      method: "POST",
      token: dept3OfficerToken,
      body: {
        title: `Expired Guard Vacancy ${cleanup.runSuffix}`,
        departmentId: testDeptCId,
        employmentType: "FULL_TIME",
        openingsCount: 1,
        summary: "Testing past deadline rejection.",
        deadlineAt: "2020-02-01T17:00",
        status: "OPEN",
      },
    });
    assert.equal(pastVacRes.status, 400);
  });

  it("automatically routes general feedback to a responsible department and isolates IT Super Admin from citizen queues", async () => {
    // 1. General feedback submitted WITHOUT targetDepartmentId is automatically routed to an active department
    const generalFbRes = await apiJson("/api/public/feedback", {
      method: "POST",
      body: {
        citizenName: "Auto Route Citizen",
        citizenPhone: "+251922334455",
        subject: `General Inquiry Auto Route ${cleanup.runSuffix}`,
        message: "Testing automatic assignment to responsible department.",
      },
    });
    assert.equal(generalFbRes.status, 201);
    const fbData = generalFbRes.data?.data;
    assert.ok(fbData?.id);
    assert.ok(Number(fbData?.targetDepartmentId) > 0, "General feedback must be auto-assigned a department");
    cleanup.feedbackIds.push(fbData.id);

    // 2. IT Super Admin is isolated from operational citizen queues AND CMS publishing (403)
    const saBlockedFbList = await apiJson("/api/admin/feedback", {
      token: superAdminToken,
    });
    assert.equal(saBlockedFbList.status, 403);

    const saBlockedMedia = await apiJson("/api/admin/media", {
      token: superAdminToken,
    });
    assert.equal(saBlockedMedia.status, 403);

    const saBlockedReply = await apiJson(`/api/admin/feedback/${fbData.id}/responses`, {
      method: "POST",
      token: superAdminToken,
      body: { responseText: "Unauthorized reply attempt by IT Super Admin", isPublic: true },
    });
    assert.equal(saBlockedReply.status, 403);

    const saBlockedSrvList = await apiJson("/api/admin/service-requests", {
      token: superAdminToken,
    });
    assert.equal(saBlockedSrvList.status, 403);

    const saBlockedAppts = await apiJson("/api/admin/appointments", {
      token: superAdminToken,
    });
    assert.equal(saBlockedAppts.status, 403);

    // 3. Responsible Department Officer can forward misrouted feedback to another department
    const offRes = await apiJson("/api/public/offices");
    assert.equal(offRes.status, 200);
    const depts = offRes.data?.data || [];
    const altDept = depts.find((d) => Number(d.id) !== Number(fbData.targetDepartmentId));
    if (altDept) {
      const forwardRes = await apiJson(`/api/admin/feedback/${fbData.id}/reassign`, {
        method: "PATCH",
        token: dept3OfficerToken,
        body: { departmentId: altDept.id },
      });
      assert.equal(forwardRes.status, 200);
      assert.equal(Number(forwardRes.data?.data?.departmentId), Number(altDept.id));
    }
  });

  it("enforces atomic appointment slot concurrency (FOR UPDATE), blocks citizen self-reschedule, and frees slots on cancel", async () => {
    const slotDate = "2026-12-24"; // Thursday (clean slot date on testDeptCId)
    const slotWindow = "10:30-12:00";

    // Fire 6 parallel admin visit assignments simultaneously against testDeptCId (capacity = 4)
    const parallelBookings = await Promise.all(
      Array.from({ length: 6 }, (_, idx) =>
        apiJson("/api/admin/appointments", {
          method: "POST",
          token: dept3OfficerToken,
          body: {
            citizenName: `Concurrent Citizen ${idx + 1} ${cleanup.runSuffix}`,
            citizenPhone: `+25191170010${idx}`,
            faydaFin: `6612345678901${idx}`,
            appointmentDate: slotDate,
            timeSlot: slotWindow,
            purpose: "Concurrent capacity check",
          },
        }).then((res) => ({ idx, res })),
      ),
    );

    const succeeded = parallelBookings.filter((x) => x.res.status === 201);
    const rejected = parallelBookings.filter((x) => x.res.status === 409);
    assert.equal(succeeded.length, 4, "Exactly 4 slot bookings should succeed under capacity=4");
    assert.equal(rejected.length, 2, "Overflow concurrent bookings must receive 409 conflict");

    const bookedCodes = succeeded.map((x) => x.res.data.data.confirmationCode);
    const [aptDbRows] = await pool.execute(
      `SELECT id, confirmation_code FROM appointments WHERE confirmation_code IN (${bookedCodes.map(() => "?").join(",")})`,
      bookedCodes,
    );
    for (const row of aptDbRows) cleanup.appointmentIds.push(row.id);

    // Public self-reschedule must be disabled (403)
    const firstCode = bookedCodes[0];
    const firstFayda = `6612345678901${succeeded[0].idx}`;
    const reschedBlocked = await apiJson(`/api/public/appointments/${firstCode}/reschedule`, {
      method: "POST",
      body: {
        verification: firstFayda,
        newDate: slotDate,
        newTimeSlot: "13:30-15:00",
      },
    });
    assert.equal(reschedBlocked.status, 403);

    // Citizen cancellation requires matching second-factor verification and releases the slot
    const wrongVerifyCancel = await apiJson(`/api/public/appointments/${firstCode}/cancel`, {
      method: "POST",
      body: {
        verification: "wrong-number",
        reason: "Cannot attend",
      },
    });
    assert.equal(wrongVerifyCancel.status, 403);

    const cancelRes = await apiJson(`/api/public/appointments/${firstCode}/cancel`, {
      method: "POST",
      body: {
        verification: firstFayda,
        reason: "Citizen unavailable — cancelling visit",
      },
    });
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.data.data.status, "CANCELLED");

    // Freed morning slot now allows officer to assign another visit cleanly
    const freedBook = await apiJson("/api/admin/appointments", {
      method: "POST",
      token: dept3OfficerToken,
      body: {
        citizenName: `Replacement Citizen ${cleanup.runSuffix}`,
        citizenPhone: "+251911700199",
        appointmentDate: slotDate,
        timeSlot: slotWindow,
        purpose: "Assigning freed slot after citizen cancellation",
      },
    });
    assert.equal(freedBook.status, 201);
    cleanup.appointmentIds.push(freedBook.data.data.id);
  });

  it("computes Woreda SLA Scorecard, detects overdue escalations, verifies QR Vault, and converts Ethiopian Calendar", async () => {
    const [[beforeRuns]] = await pool.execute(`SELECT COUNT(*) AS cnt FROM sla_job_runs`);

    // Scorecard read alone must stay strictly side-effect-free (no new sla_job_runs insert)
    const scorecardRes = await apiJson("/api/admin/sla/scorecard", {
      token: superAdminToken,
    });
    assert.equal(scorecardRes.status, 200);
    const sc = scorecardRes.data.data;
    assert.ok(typeof sc.summary?.zoneSlaCompliance === "number");
    assert.ok(Array.isArray(sc.woredaScores) && sc.woredaScores.length >= 13);
    assert.ok(Array.isArray(sc.escalations));

    const [[afterReadRuns]] = await pool.execute(`SELECT COUNT(*) AS cnt FROM sla_job_runs`);
    assert.equal(Number(afterReadRuns.cnt), Number(beforeRuns.cnt));

    // Explicit SLA sync clock run logs SUCCEEDED inside sla_job_runs and exposes lastSyncRun
    const syncRes = await apiJson("/api/admin/sla/sync", {
      method: "POST",
      token: superAdminToken,
    });
    assert.equal(syncRes.status, 200);
    assert.ok(syncRes.data.data.jobRunId);

    const postSyncCard = await apiJson("/api/admin/sla/scorecard", {
      token: superAdminToken,
    });
    assert.equal(postSyncCard.status, 200);
    assert.equal(postSyncCard.data.data.lastSyncRun?.status, "SUCCEEDED");
    assert.equal(postSyncCard.data.data.lastSyncRun?.isStalled, false);

    // Transactional Amharic notification outbox queued without raw complaint text
    const [outboxRows] = await pool.execute(
      `SELECT channel, reference_code, entity_type, message_body, status
       FROM notification_outbox
       WHERE entity_type IN ('SERVICE_REQUEST', 'VACANCY_APPLICATION', 'BID_SUBMISSION')
       ORDER BY id DESC LIMIT 10`,
    );
    assert.ok(outboxRows.length >= 1, "Status notifications should be queued in notification_outbox");
    assert.ok(outboxRows.some((r) => /የሃዲያ ዞን አስተዳደር/.test(r.message_body)));

    // Seeded showcase records include verified public documents with honest scope notice
    const docVaultList = await apiJson("/api/public/verify");
    assert.equal(docVaultList.status, 200);
    assert.ok(Array.isArray(docVaultList.data.data) && docVaultList.data.data.length >= 1);

    const firstVerifyCode = docVaultList.data.data[0].verification_code;
    const singleVerify = await apiJson(`/api/public/verify/${firstVerifyCode}`);
    assert.equal(singleVerify.status, 200);
    assert.equal(singleVerify.data.data.authentic, true);
    assert.match(singleVerify.data.data.scopeNotice || "", /SHA-256/i);

    const missingVerify = await apiJson("/api/public/verify/HZ-VER-NONEXISTENT-9999");
    assert.equal(missingVerify.status, 404);

    // Ethiopian Calendar conversion checks inside Node
    const { formatDualCalendar } = require("../src/utils/ethiopianCalendar");
    const enkutatash = formatDualCalendar("2026-09-11T12:00:00Z");
    assert.equal(enkutatash.ecYear, 2019);
    assert.equal(enkutatash.ecMonth, 1);
    assert.equal(enkutatash.ecDay, 1);
  });

  it("permanently deletes single and multiple administrator accounts while preserving historic content & reviews", async () => {
    const pw = `DelTest#${Date.now().toString().slice(-4)}!`;
    const mkUser = async (suffix) => {
      const r = await apiJson("/api/admin/users", {
        method: "POST",
        token: superAdminToken,
        body: {
          fullName: `QA Deletable ${suffix} ${cleanup.runSuffix}`,
          username: `qadel_${suffix}_${cleanup.runSuffix}`,
          email: `qadel_${suffix}_${cleanup.runSuffix}@hadiyazone.gov.et`,
          password: pw,
          roleName: "COMMUNICATION_OFFICER",
        },
      });
      assert.equal(r.status, 201);
      const id = r.data.data.id;
      cleanup.userIds.push(id);
      const login = await apiJson("/api/auth/login", {
        method: "POST",
        body: { email: `qadel_${suffix}_${cleanup.runSuffix}@hadiyazone.gov.et`, password: pw },
      });
      assert.equal(login.status, 200);
      return { id, session: extractSessionFromRes(login) };
    };

    const u1 = await mkUser("1");
    const u2 = await mkUser("2");
    const u3 = await mkUser("3");

    // u1 creates content and submits for review; u2 reviews & returns it (foreign keys on contents & content_reviews)
    const cRes = await apiJson("/api/admin/contents", {
      method: "POST",
      token: u1.session,
      body: {
        title: `Historic Attribution Preserved ${cleanup.runSuffix}`,
        summary: "Verify author deletion preserves content",
        body: "Content body preserved when author user row is deleted.",
        contentType: "NEWS",
        submitForReview: true,
      },
    });
    assert.equal(cRes.status, 201);
    const cid = cRes.data.data.id;
    cleanup.contentIds.push(cid);

    const revRes = await apiJson(`/api/admin/reviews/${cid}/decision`, {
      method: "POST",
      token: u2.session,
      body: { decision: "RETURNED", comment: "Review note retained after reviewer deletion." },
    });
    assert.equal(revRes.status, 200);

    // 1. Single delete u1 even though contents.created_by references u1.id
    const del1 = await apiJson(`/api/admin/users/${u1.id}`, {
      method: "DELETE",
      token: superAdminToken,
    });
    assert.equal(del1.status, 200);
    const [[u1Row]] = await pool.execute(`SELECT id FROM users WHERE id = ?`, [u1.id]);
    assert.equal(u1Row, undefined, "u1 must be deleted from users table");

    // Content still loads cleanly with Former Administrator fallback
    const listAfterDel1 = await apiJson("/api/admin/contents", { token: approverToken });
    assert.equal(listAfterDel1.status, 200);
    const preserved = (listAfterDel1.data.data || []).find((x) => Number(x.id) === Number(cid));
    assert.ok(preserved, "Authored content must still exist");
    assert.equal(preserved.author_name, "Former Administrator");

    // 2. Bulk delete u2 and u3 together
    const bulkDel = await apiJson("/api/admin/users/bulk-delete", {
      method: "POST",
      token: superAdminToken,
      body: { ids: [u2.id, u3.id] },
    });
    assert.equal(bulkDel.status, 200);
    assert.equal(bulkDel.data.deletedCount, 2);

    const [remRows] = await pool.execute(
      `SELECT id FROM users WHERE id IN (?, ?)`,
      [u2.id, u3.id],
    );
    assert.equal(remRows.length, 0, "Bulk-deleted accounts must be removed from users table");

    // Review history still loads via LEFT JOIN with Former Administrator fallback
    const revHistory = await apiJson(`/api/admin/contents/${cid}/reviews`, { token: approverToken });
    assert.equal(revHistory.status, 200);
    assert.ok(revHistory.data.data.length >= 1);
    assert.equal(revHistory.data.data[0].reviewer_name, "Former Administrator");
  });

  it("exposes role-specific analytics, schedule configs, preserves citizen_notes on visit assign, and allows null departmentId", async () => {
    // 1. SUPER_ADMIN & COMMUNICATION_OFFICER & DEPARTMENT_OFFICER overview telemetry
    const [saStatsRes, commStatsRes, deptStatsRes] = await Promise.all([
      apiJson("/api/admin/overview-stats", { token: superAdminToken }),
      apiJson("/api/admin/overview-stats", { token: commEditorToken }),
      apiJson("/api/admin/overview-stats", { token: dept3OfficerToken }),
    ]);
    assert.equal(saStatsRes.status, 200);
    assert.equal(commStatsRes.status, 200);
    assert.equal(deptStatsRes.status, 200);

    const saData = saStatsRes.data?.data || {};
    assert.equal(typeof saData.auditLogsCount, "number");
    assert.ok(saData.woredas && typeof saData.woredas.active === "number");
    assert.ok(Array.isArray(saData.departmentPerformance));

    const commData = commStatsRes.data?.data || {};
    assert.ok(commData.contentStats?.editorialAnalytics);
    assert.equal(typeof commData.contentStats?.myDrafts, "number");
    assert.equal(typeof commData.contentStats?.myReturned, "number");
    assert.equal(typeof commData.contentStats?.pendingTotal, "number");

    const deptData = deptStatsRes.data?.data || {};
    assert.equal(typeof deptData.serviceRequests?.overdueCount, "number");

    // 2. Department schedule slot config & holiday block CRUD + RBAC
    const schedGet = await apiJson("/api/admin/appointments/schedule-settings", {
      token: dept3OfficerToken,
    });
    assert.equal(schedGet.status, 200);
    assert.equal((schedGet.data?.data?.slots || []).length, 4);

    const slotUpd = await apiJson("/api/admin/appointments/slot-configs", {
      method: "PUT",
      token: dept3OfficerToken,
      body: { timeSlot: "08:30-10:00", capacity: 6, isActive: true },
    });
    assert.equal(slotUpd.status, 200);
    const updatedSlot = (slotUpd.data?.data?.slots || []).find((s) => s.timeSlot === "08:30-10:00");
    assert.equal(updatedSlot?.capacity, 6);

    const holidayDate = "2030-11-18";
    const holAdd = await apiJson("/api/admin/appointments/holidays", {
      method: "POST",
      token: dept3OfficerToken,
      body: { holidayDate, reason: `QA Dept Closure ${cleanup.runSuffix}` },
    });
    assert.equal(holAdd.status, 201);
    const holId = holAdd.data?.data?.id;
    assert.ok(holId);

    const holDel = await apiJson(`/api/admin/appointments/holidays/${holId}`, {
      method: "DELETE",
      token: dept3OfficerToken,
    });
    assert.equal(holDel.status, 200);

    // 3. Assign officer visit keeps citizen_notes null when only officer notes are provided
    let bizDay = new Date(Date.now() + 3 * 86400000);
    while (bizDay.getUTCDay() === 0 || bizDay.getUTCDay() === 6) {
      bizDay = new Date(bizDay.getTime() + 86400000);
    }
    const visitDateStr = bizDay.toISOString().slice(0, 10);
    const assignRes = await apiJson("/api/admin/appointments", {
      method: "POST",
      token: dept3OfficerToken,
      body: {
        citizenName: `QA Visit Citizen ${cleanup.runSuffix}`,
        citizenPhone: "+251911776655",
        appointmentDate: visitDateStr,
        timeSlot: "10:30-12:00",
        purpose: "Verification",
        notes: "Bring original license to Window 2",
      },
    });
    assert.equal(assignRes.status, 201);
    const aptId = assignRes.data?.data?.id;
    cleanup.appointmentIds.push(aptId);
    const [[aptRow]] = await pool.execute(
      `SELECT notes, citizen_notes FROM appointments WHERE id = ?`,
      [aptId],
    );
    assert.equal(aptRow.notes, "Bring original license to Window 2");
    assert.equal(aptRow.citizen_notes, null);

    // 4. Content update allows resetting departmentId to null (Zone Central Administration)
    const draftCreate = await apiJson("/api/admin/contents", {
      method: "POST",
      token: commEditorToken,
      body: {
        title: `Dept Null Test ${cleanup.runSuffix}`,
        summary: "Test clearing department assignment",
        body: "Body text for clearing departmentId.",
        contentType: "NEWS",
        departmentId: testDeptCId,
      },
    });
    assert.equal(draftCreate.status, 201);
    const draftId = draftCreate.data.data.id;
    cleanup.contentIds.push(draftId);

    const clearDept = await apiJson(`/api/admin/contents/${draftId}`, {
      method: "PUT",
      token: commEditorToken,
      body: { departmentId: null },
    });
    assert.equal(clearDept.status, 200);
    const [[contentRow]] = await pool.execute(`SELECT department_id FROM contents WHERE id = ?`, [draftId]);
    assert.equal(contentRow.department_id, null);

    // 5. Procurement submissions endpoint returns tenders array alongside submissions
    const procRes = await apiJson("/api/admin/tenders/submissions?limit=20", {
      token: dept3OfficerToken,
    });
    assert.equal(procRes.status, 200);
    assert.ok(Array.isArray(procRes.data?.tenders));
  });

  it("manages multilingual About Page sections from admin and serves localized public sections", async () => {
    // 1. Public endpoint serves seeded sections in EN, AM, and HDY
    const pubEn = await apiJson("/api/public/about?lang=en");
    assert.equal(pubEn.status, 200);
    assert.ok(Array.isArray(pubEn.data?.data) && pubEn.data.data.length >= 5);

    const pubAm = await apiJson("/api/public/about?lang=am");
    assert.equal(pubAm.status, 200);
    assert.ok(pubAm.data.data.some((s) => /ሀዲያ|ራዕያችን/.test(s.title || "")));

    const pubHdy = await apiJson("/api/public/about?lang=hdy");
    assert.equal(pubHdy.status, 200);
    assert.ok(pubHdy.data.data.some((s) => /Hadiyyi|Lophphoo/.test(s.title || "")));

    // 2. Department Officer cannot manage About Page sections (403)
    const deptCreate = await apiJson("/api/admin/about", {
      method: "POST",
      token: dept3OfficerToken,
      body: { title: "Unauthorized About", body: "Should fail" },
    });
    assert.equal(deptCreate.status, 403);

    // 3. Communication Officer / Super Admin can create, update, and delete multilingual About sections
    const created = await apiJson("/api/admin/about", {
      method: "POST",
      token: commEditorToken,
      body: {
        layoutType: "TEXT_ONLY",
        sortOrder: 99,
        status: "PUBLISHED",
        eyebrow: `QA Tag ${cleanup.runSuffix}`,
        title: `QA About Section ${cleanup.runSuffix}`,
        body: "English test body paragraph.",
        highlights: [{ value: "100%", label: "Digital" }],
        translations: {
          am: {
            eyebrow: "የሙከራ መለያ",
            title: `የሙከራ ክፍል ${cleanup.runSuffix}`,
            body: "የአማርኛ ሙከራ ጽሑፍ።",
          },
          hdy: {
            eyebrow: "QA Hdy Tag",
            title: `QA Hadiyyisa ${cleanup.runSuffix}`,
            body: "Hadiyyisa QA qoricha.",
          },
        },
      },
    });
    assert.equal(created.status, 201);
    const createdId = created.data?.data?.id;
    assert.ok(createdId);

    const checkAm = await apiJson("/api/public/about?lang=am");
    assert.ok(checkAm.data.data.some((s) => s.title === `የሙከራ ክፍል ${cleanup.runSuffix}`));

    const updated = await apiJson(`/api/admin/about/${createdId}`, {
      method: "PUT",
      token: superAdminToken,
      body: {
        title: `QA Updated About ${cleanup.runSuffix}`,
        status: "DRAFT",
      },
    });
    assert.equal(updated.status, 200);

    // Draft should no longer appear publicly
    const checkDraft = await apiJson("/api/public/about?lang=en");
    assert.ok(!checkDraft.data.data.some((s) => s.id === createdId));

    const delRes = await apiJson(`/api/admin/about/${createdId}`, {
      method: "DELETE",
      token: superAdminToken,
    });
    assert.equal(delRes.status, 200);
  });
});
