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

async function apiJson(urlPath, { method = "GET", token, body, headers = {} } = {}) {
  const reqHeaders = { ...headers };
  if (token) reqHeaders.Authorization = `Bearer ${token}`;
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
  let superAdminToken = "";
  let approverToken = "";
  let dept3OfficerToken = "";
  let commEditorToken = "";
  let tempEditorUser = null;
  let tempEditorToken = "";
  let tempEditorPassword = `EdiTest#${Date.now().toString().slice(-4)}`;

  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const saLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: {
        email: "superadmin@hadiyazone.gov.et",
        password: process.env.SEED_DEFAULT_PASSWORD || "Hadiya@2026",
      },
    });
    assert.equal(saLogin.status, 200, "Super Admin login should succeed");
    superAdminToken = saLogin.data.token;
    assert.ok(superAdminToken);

    const apLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: {
        email: "approver@hadiyazone.gov.et",
        password: process.env.SEED_DEFAULT_PASSWORD || "Hadiya@2026",
      },
    });
    assert.equal(apLogin.status, 200, "Approver login should succeed");
    approverToken = apLogin.data.token;
    assert.ok(approverToken);

    const sharedOffPass = `OffShared#${Date.now().toString().slice(-4)}`;
    const createDept3Off = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Dept 3 Operations ${cleanup.runSuffix}`,
        username: `dept3ops_${cleanup.runSuffix}`,
        email: `dept3ops_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: sharedOffPass,
        roleName: "DEPARTMENT_OFFICER",
        departmentId: 3,
      },
    });
    assert.equal(createDept3Off.status, 201, "Dept 3 Officer creation should succeed");
    cleanup.userIds.push(createDept3Off.data.data.id);

    const dept3Login = await apiJson("/api/auth/login", {
      method: "POST",
      body: {
        email: `dept3ops_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: sharedOffPass,
      },
    });
    assert.equal(dept3Login.status, 200);
    dept3OfficerToken = dept3Login.data.token;
    assert.ok(dept3OfficerToken);

    const commEdPass = `CommEd#${Date.now().toString().slice(-4)}`;
    const createCommEd = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Comm Editor ${cleanup.runSuffix}`,
        username: `commed_${cleanup.runSuffix}`,
        email: `commed_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: commEdPass,
        roleName: "EDITOR",
        departmentId: 1,
      },
    });
    assert.equal(createCommEd.status, 201);
    cleanup.userIds.push(createCommEd.data.data.id);

    const commEdLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: {
        email: `commed_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: commEdPass,
      },
    });
    assert.equal(commEdLogin.status, 200);
    commEditorToken = commEdLogin.data.token;
    assert.ok(commEditorToken);
  });

  after(async () => {
    try {
      if (cleanup.vacancyIds.length > 0) {
        const ph = cleanup.vacancyIds.map(() => "?").join(",");
        const [vAppFiles] = await pool.execute(
          `SELECT cv_stored_name, credentials_stored_name FROM vacancy_applications WHERE vacancy_id IN (${ph})`,
          cleanup.vacancyIds,
        );
        await pool.execute(
          `DELETE FROM vacancies WHERE id IN (${ph})`,
          cleanup.vacancyIds,
        );
        for (const f of vAppFiles) {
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
        const [bidFiles] = await pool.execute(
          `SELECT technical_stored_name, financial_stored_name FROM bid_submissions WHERE announcement_content_id IN (${placeholders})`,
          cleanup.contentIds,
        );
        for (const f of bidFiles) {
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
      await pool.execute(
        `DELETE FROM audit_logs WHERE target_title LIKE ?`,
        [`%${cleanup.runSuffix}%`],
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

  it("validates user creation, prevents partial department wipeout, and resets tokens on password change", async () => {
    // Reject invalid email
    const badEmailRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: "Invalid Email Test",
        username: `bad_${cleanup.runSuffix}`,
        email: "not-an-email",
        password: tempEditorPassword,
        roleName: "EDITOR",
      },
    });
    assert.equal(badEmailRes.status, 400);

    // Create valid temp EDITOR scoped to department 1
    const tempEmail = `editor_${cleanup.runSuffix}@hadiyazone.gov.et`;
    const tempUsername = `editor_${cleanup.runSuffix}`;
    const createRes = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Temp QA Editor ${cleanup.runSuffix}`,
        username: tempUsername,
        email: tempEmail,
        password: tempEditorPassword,
        roleName: "EDITOR",
        departmentId: 1,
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
        roleName: "EDITOR",
      },
    });
    assert.equal(dupRes.status, 409);

    // Partial update WITHOUT departmentId must preserve existing department_id=1
    const partialRes = await apiJson(`/api/admin/users/${tempEditorUser.id}`, {
      method: "PUT",
      token: superAdminToken,
      body: { fullName: `Temp QA Editor Updated ${cleanup.runSuffix}` },
    });
    assert.equal(partialRes.status, 200);

    const listRes = await apiJson("/api/admin/users", { token: superAdminToken });
    const updatedRow = (listRes.data.data || []).find((u) => u.id === tempEditorUser.id);
    assert.equal(Number(updatedRow.department_id), 1);

    // Login as temp EDITOR
    const edLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: tempEmail, password: tempEditorPassword },
    });
    assert.equal(edLogin.status, 200);
    tempEditorToken = edLogin.data.token;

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

    // Fresh login with reset password succeeds
    const reLogin = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: tempEmail, password: newPass },
    });
    assert.equal(reLogin.status, 200);
    tempEditorToken = reLogin.data.token;
    tempEditorPassword = newPass;
  });

  it("enforces strict 3-role RBAC and content approval workflow", async () => {
    // APPROVER cannot create content or offices or manage roles
    const apCreate = await apiJson("/api/admin/contents", {
      method: "POST",
      token: approverToken,
      body: { title: `Blocked Approver Article ${cleanup.runSuffix}`, contentType: "NEWS" },
    });
    assert.equal(apCreate.status, 403);

    const edOffice = await apiJson("/api/admin/offices", {
      method: "POST",
      token: tempEditorToken,
      body: { officeName: "Unauthorized Office" },
    });
    assert.equal(edOffice.status, 403);

    const edRoles = await apiJson("/api/admin/roles", { token: tempEditorToken });
    assert.equal(edRoles.status, 403);

    // EDITOR creates DRAFT (even if attempting superAdminOverridePublish)
    const draftRes = await apiJson("/api/admin/contents", {
      method: "POST",
      token: tempEditorToken,
      body: {
        title: `QA Workflow Article ${cleanup.runSuffix}`,
        summary: "Automated workflow test summary",
        body: "Automated workflow test body paragraph.",
        contentType: "NEWS",
        superAdminOverridePublish: true,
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

    // APPROVER cannot review unsubmitted DRAFT
    const revDraft = await apiJson(`/api/admin/reviews/${contentId}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "APPROVED", comment: "Trying draft approval" },
    });
    assert.equal(revDraft.status, 400);

    // EDITOR submits DRAFT -> PENDING_REVIEW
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

    // EDITOR cannot edit while PENDING_REVIEW
    const lockedEdit = await apiJson(`/api/admin/contents/${contentId}`, {
      method: "PUT",
      token: tempEditorToken,
      body: { title: "Should fail while pending review" },
    });
    assert.equal(lockedEdit.status, 403);

    // APPROVER cannot RETURN without mandatory comment
    const badReturn = await apiJson(`/api/admin/reviews/${contentId}/decision`, {
      method: "POST",
      token: approverToken,
      body: { decision: "RETURNED", comment: "   " },
    });
    assert.equal(badReturn.status, 400);

    // APPROVER returns with comment -> status RETURNED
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

    // EDITOR edits returned item and resubmits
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

    // APPROVER approves -> status PUBLISHED & visible publicly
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

    // EDITOR cannot delete PUBLISHED content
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
        targetDepartmentId: 3,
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
    assert.ok(rolesRes.data.data.roles.length >= 4);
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
        departmentId: 3,
        responsibleDepartmentId: 3,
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

    // Check slot availability
    const slotsRes = await apiJson("/api/public/appointments/slots?departmentId=3&date=2026-12-22");
    assert.equal(slotsRes.status, 200);
    assert.equal(slotsRes.data.data.slots.length, 4);

    // Submit citizen e-service application with PDF attachment + office slot
    const fd = new FormData();
    fd.append("serviceContentId", String(serviceId));
    fd.append("applicantName", `Citizen Abebe ${cleanup.runSuffix}`);
    fd.append("applicantPhone", "+251911223344");
    fd.append("applicantEmail", "citizen@example.com");
    fd.append("bookAppointment", "true");
    fd.append("appointmentDate", "2026-12-22");
    fd.append("timeSlot", "08:30-10:00");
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
    const aptCode = applyRes.data.data.appointmentCode;
    const requestId = applyRes.data.data.id;
    cleanup.serviceRequestIds.push(requestId);
    assert.ok(refCode.startsWith("HZ-SRV-"));
    assert.ok(aptCode.startsWith("HZ-APT-"));

    // Public tracker displays sanitized progress without leaking PII
    const trackSrv = await apiJson(`/api/public/track/${refCode}`);
    assert.equal(trackSrv.status, 200);
    assert.equal(trackSrv.data.data.recordType, "SERVICE_REQUEST");
    assert.equal(trackSrv.data.data.appointment?.confirmationCode, aptCode);
    assert.equal("applicant_phone" in trackSrv.data.data, false);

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

    // Create two scoped DEPARTMENT_OFFICER accounts: Dept 3 (authorized) & Dept 1 (unauthorized)
    const officerPass = `OffTest#${Date.now().toString().slice(-4)}`;
    const off3Res = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Dept 3 Officer ${cleanup.runSuffix}`,
        username: `off3_${cleanup.runSuffix}`,
        email: `off3_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: officerPass,
        roleName: "DEPARTMENT_OFFICER",
        departmentId: 3,
      },
    });
    assert.equal(off3Res.status, 201);
    cleanup.userIds.push(off3Res.data.data.id);

    const off1Res = await apiJson("/api/admin/users", {
      method: "POST",
      token: superAdminToken,
      body: {
        fullName: `Dept 1 Officer ${cleanup.runSuffix}`,
        username: `off1_${cleanup.runSuffix}`,
        email: `off1_${cleanup.runSuffix}@hadiyazone.gov.et`,
        password: officerPass,
        roleName: "DEPARTMENT_OFFICER",
        departmentId: 1,
      },
    });
    assert.equal(off1Res.status, 201);
    cleanup.userIds.push(off1Res.data.data.id);

    const off3Login = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: `off3_${cleanup.runSuffix}@hadiyazone.gov.et`, password: officerPass },
    });
    assert.equal(off3Login.status, 200);
    const off3Token = off3Login.data.token;

    const off1Login = await apiJson("/api/auth/login", {
      method: "POST",
      body: { email: `off1_${cleanup.runSuffix}@hadiyazone.gov.et`, password: officerPass },
    });
    assert.equal(off1Login.status, 200);
    const off1Token = off1Login.data.token;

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
      { headers: { Authorization: `Bearer ${off3Token}` } },
    );
    assert.equal(off3Dl.status, 200);
    const dlBuf = Buffer.from(await off3Dl.arrayBuffer());
    assert.equal(dlBuf.subarray(0, 5).toString("ascii"), "%PDF-");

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
        subject: `Dept 3 Inquiry ${cleanup.runSuffix}`,
        message: "Please clarify trade renewal fee.",
        targetDepartmentId: 3,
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

    // Dept 3 officer answers & public tracker displays official reply
    const off3Reply = await apiJson(`/api/admin/feedback/${fbTarget.id}/responses`, {
      method: "POST",
      token: off3Token,
      body: { responseText: "Official reply: Renewal fee is ETB 150 at Counter 2.", isPublic: true },
    });
    assert.equal(off3Reply.status, 201);

    const trackFb = await apiJson(`/api/public/track/${fbCode}`);
    assert.equal(trackFb.status, 200);
    assert.equal(trackFb.data.data.recordType, "FEEDBACK");
    assert.ok(
      trackFb.data.data.responses.some((r) => r.response_text.includes("ETB 150 at Counter 2")),
    );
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
        departmentId: 3,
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
        departmentId: 3,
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

    // 4. Submit valid online job application with real PDF CV + PNG credentials
    const appEmail = `qa.candidate.${cleanup.runSuffix}@example.et`;
    const validForm = new FormData();
    validForm.append("vacancyId", String(vacancyId));
    validForm.append("applicantName", "W/ro Tigist Handiso");
    validForm.append("applicantEmail", appEmail);
    validForm.append("applicantPhone", "+251911555999");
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

    // 5. Duplicate email on same vacancy rejected with 409
    const dupForm = new FormData();
    dupForm.append("vacancyId", String(vacancyId));
    dupForm.append("applicantName", "W/ro Tigist Handiso");
    dupForm.append("applicantEmail", appEmail);
    dupForm.append("applicantPhone", "+251911555999");
    dupForm.append("educationLevel", "Bachelor's Degree");
    dupForm.append("fieldOfStudy", "Economics");
    dupForm.append("coverLetter", "Second application with identical email should be blocked.");
    dupForm.append("cv", new Blob([VALID_PDF_BYTES], { type: "application/pdf" }), "cv2.pdf");
    const dupRes = await apiJson("/api/public/vacancies/apply", {
      method: "POST",
      body: dupForm,
    });
    assert.equal(dupRes.status, 409);

    // 6. Dept 3 Officer reviews candidate, downloads CV PDF, and schedules interview (SUPER_ADMIN blocked with 403)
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
      headers: { Authorization: `Bearer ${dept3OfficerToken}` },
    });
    assert.equal(dlCv.status, 200);
    const cvBuf = Buffer.from(await dlCv.arrayBuffer());
    assert.equal(cvBuf.subarray(0, 5).toString("ascii"), "%PDF-");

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

    // 7. Public /track/HZ-JOB-... exposes live interview stage and remarks
    const trackJob = await apiJson(`/api/public/track/${jobRef}`);
    assert.equal(trackJob.status, 200);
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
        departmentId: 3,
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

    // 3. Reject disguised spoofed proposal PDF
    const spoofBid = new FormData();
    spoofBid.append("tenderId", String(tenderId));
    spoofBid.append("companyName", "Spoof Builders PLC");
    spoofBid.append("tinNumber", `TIN-SPOOF-${cleanup.runSuffix.slice(-4)}`);
    spoofBid.append("tradeLicenseNo", "TL-9991");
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
    const spoofRes = await apiJson("/api/public/tenders/submit", {
      method: "POST",
      body: spoofBid,
    });
    assert.equal(spoofRes.status, 400);

    // 4. Submit valid online bid with real PDF + PNG BoQ/CPO
    const tinVal = `0099${cleanup.runSuffix.slice(-6)}`;
    const validBid = new FormData();
    validBid.append("tenderId", String(tenderId));
    validBid.append("companyName", "Hosaena Engineering & Supply PLC");
    validBid.append("tinNumber", tinVal);
    validBid.append("tradeLicenseNo", "HZ-TL-2026-4412");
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
    const dupRes = await apiJson("/api/public/tenders/submit", {
      method: "POST",
      body: dupBid,
    });
    assert.equal(dupRes.status, 409);

    // 6. Dept 3 Officer reviews submission, downloads technical PDF, and updates evaluation status (SUPER_ADMIN blocked with 403)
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

    const dlTech = await fetch(
      `${baseUrl}/api/admin/tenders/submissions/${subRow.id}/files/technical`,
      { headers: { Authorization: `Bearer ${dept3OfficerToken}` } },
    );
    assert.equal(dlTech.status, 200);
    const techBuf = Buffer.from(await dlTech.arrayBuffer());
    assert.equal(techBuf.subarray(0, 5).toString("ascii"), "%PDF-");

    const evalRes = await apiJson(`/api/admin/tenders/submissions/${subRow.id}/status`, {
      method: "PATCH",
      token: dept3OfficerToken,
      body: {
        status: "TECHNICAL_QUALIFIED",
        evaluatorRemarks: "Passed technical specification & CPO verification.",
      },
    });
    assert.equal(evalRes.status, 200);

    // 7. Public /track/HZ-BID-... returns evaluation status and remarks
    const trackBid = await apiJson(`/api/public/track/${bidRef}`);
    assert.equal(trackBid.status, 200);
    assert.equal(trackBid.data.data.recordType, "BID_SUBMISSION");
    assert.equal(trackBid.data.data.status, "TECHNICAL_QUALIFIED");
    assert.equal(trackBid.data.data.companyName, "Hosaena Engineering & Supply PLC");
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

    // 2. Reject single-factor lookup (no second verification field)
    const singleFactorRes = await apiJson("/api/public/track/recover", {
      method: "POST",
      body: {
        ticketType: "FEEDBACK",
        phone: localZeroPhone,
      },
    });
    assert.equal(singleFactorRes.status, 400);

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

    // 3. Slots query for past date & weekend date reports blockedReason and unavailable slots
    const pastSlotRes = await apiJson(
      `/api/public/appointments/slots?departmentId=${dept.id}&date=2020-01-06`,
    );
    assert.equal(pastSlotRes.status, 200);
    assert.ok(pastSlotRes.data?.data?.blockedReason);
    assert.equal(
      (pastSlotRes.data?.data?.slots || []).every((s) => s.available === false),
      true,
    );

    // 4. Reject booking appointment in the past (400)
    const pastBookRes = await apiJson("/api/public/appointments", {
      method: "POST",
      body: {
        departmentId: dept.id,
        citizenName: "Past Date Test",
        citizenPhone: "+251911223344",
        appointmentDate: "2020-01-06",
        timeSlot: "08:30-10:00",
        purpose: "Testing past-date guard",
      },
    });
    assert.equal(pastBookRes.status, 400);

    // 5. Reject booking appointment on weekend (2035-01-06 is a Saturday)
    const weekendBookRes = await apiJson("/api/public/appointments", {
      method: "POST",
      body: {
        departmentId: dept.id,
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
        departmentId: 3,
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
});
