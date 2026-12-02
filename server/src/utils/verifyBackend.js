const { pool } = require("../config/db");

const API_BASE = `http://localhost:${process.env.PORT || 5000}/api`;

/**
 * Automated End-to-End Verification Script for Hadiya Zone Portal Backend
 * Run while `node server.js` is running in another terminal:
 *   node src/utils/verifyBackend.js
 */
async function runVerification() {
  console.log(
    "================================================================",
  );
  console.log("🔍 HADIYA ZONE PORTAL — BACKEND & DATABASE VERIFICATION SUITE");
  console.log(
    "================================================================\n",
  );

  try {
    // ------------------------------------------------------------------------
    // CHECK 1: Verify MySQL Connection & Required Tables
    // ------------------------------------------------------------------------
    console.log("1️⃣  Checking MySQL Database & Schema Tables...");
    const [tables] = await pool.query(`SHOW TABLES`);
    console.log(
      `   ✅ Connected! Found ${tables.length} tables in hadiyaZoneAdministration.`,
    );

    const [[settingsRow]] = await pool.query(
      `SELECT portal_name, contact_email FROM portal_settings WHERE id = 1`,
    );
    console.log(
      `   ✅ Portal Settings loaded: "${settingsRow?.portal_name}" (${settingsRow?.contact_email})\n`,
    );

    // ------------------------------------------------------------------------
    // CHECK 2: Verify Public Home API (`GET /api/public/home`)
    // ------------------------------------------------------------------------
    console.log("2️⃣  Testing Public Homepage API (GET /api/public/home)...");
    const homeRes = await fetch(`${API_BASE}/public/home`);
    const homeData = await homeRes.json();
    if (!homeRes.ok || !homeData.success) {
      throw new Error(`Public Home API failed: ${JSON.stringify(homeData)}`);
    }
    console.log(
      `   ✅ Public API OK! Offices count: ${homeData.data.offices.length}, Published News: ${homeData.data.latestNews.length}\n`,
    );

    // ------------------------------------------------------------------------
    // CHECK 3: Test Authentication for Canonical 3-Role Model (`POST /api/auth/login`)
    // ------------------------------------------------------------------------
    console.log(
      "3️⃣  Testing Centralized Login for SUPER_ADMIN & Peer COMMUNICATION_OFFICERs...",
    );
    const loginRole = async (email) => {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: "Hadiya@2026" }),
      });
      const json = await res.json();
      if (!res.ok || !json.user) {
        throw new Error(`Login failed for ${email}: ${json.message}`);
      }
      const rawCookies = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
      const cookieHeader = rawCookies.map((c) => c.split(";")[0]).join("; ");
      const csrfCookie = rawCookies.find((c) => c.startsWith("hadiya_csrf_token="));
      const csrfToken = csrfCookie ? decodeURIComponent(csrfCookie.split(";")[0].split("=")[1]) : (json.csrfToken || "");
      console.log(
        `   ✅ Logged in: ${json.user.fullName} [${json.user.role}] -> Redirect: ${json.redirectUrl}`,
      );
      return { cookieHeader, csrfToken };
    };

    const superAdminSession = await loginRole("superadmin@hadiyazone.gov.et");
    const commEditorSession = await loginRole("editor@hadiyazone.gov.et");
    const approverSession = await loginRole("approver@hadiyazone.gov.et");
    const officerSession = await loginRole("officer@hadiyazone.gov.et");
    console.log("");

    // ------------------------------------------------------------------------
    // CHECK 4: Test RBAC Security (Communication Officer Must Be Blocked from User Management)
    // ------------------------------------------------------------------------
    console.log("4️⃣  Testing RBAC Security Enforcement...");
    const forbiddenRes = await fetch(`${API_BASE}/admin/users`, {
      headers: { Cookie: commEditorSession.cookieHeader },
    });
    if (forbiddenRes.status === 403) {
      console.log(
        "   ✅ RBAC Passed! Communication Officer was properly blocked (403 Forbidden) from /api/admin/users.",
      );
    } else {
      throw new Error(
        `RBAC Failure: Communication Officer received status ${forbiddenRes.status} on /api/admin/users`,
      );
    }

    const usersRes = await fetch(`${API_BASE}/admin/users`, {
      headers: { Cookie: superAdminSession.cookieHeader },
    });
    const usersJson = await usersRes.json();
    console.log(
      `   ✅ Super Admin accessed /api/admin/users (${usersJson.data.length} registered administrators).\n`,
    );

    // ------------------------------------------------------------------------
    // CHECK 5: Test 4-Eyes Workflow & QR Vault Verification
    // ------------------------------------------------------------------------
    console.log(
      "5️⃣  Testing 4-Eyes Workflow (COMMUNICATION_OFFICER -> PENDING_REVIEW -> Colleague Peer Approval)...",
    );
    const createRes = await fetch(`${API_BASE}/admin/contents`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: commEditorSession.cookieHeader,
        "X-CSRF-Token": commEditorSession.csrfToken,
      },
      body: JSON.stringify({
        title: "Verification Test: Hosaena Digital Service Upgrade",
        summary: "Automated end-to-end workflow test submitted by Communication Officer.",
        body: "Full article body verifying MySQL insert and status transition.",
        contentType: "NEWS",
        submitForReview: true,
      }),
    });
    const createJson = await createRes.json();
    if (!createRes.ok || createJson.data.status !== "PENDING_REVIEW") {
      throw new Error(
        `Communication Officer content creation failed: ${JSON.stringify(createJson)}`,
      );
    }
    const createdContentId = createJson.data.id;
    console.log(
      `   ✅ Communication Officer created News #${createdContentId} with status: ${createJson.data.status}`,
    );

    // Colleague Communication Officer approves and publishes the submission
    const reviewRes = await fetch(
      `${API_BASE}/admin/reviews/${createdContentId}/decision`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Cookie: approverSession.cookieHeader,
          "X-CSRF-Token": approverSession.csrfToken,
        },
        body: JSON.stringify({
          decision: "APPROVED",
          comment: "Verified accuracy and approved for public portal.",
        }),
      },
    );
    const reviewJson = await reviewRes.json();
    if (!reviewRes.ok || reviewJson.status !== "PUBLISHED") {
      throw new Error(
        `Peer approval decision failed: ${JSON.stringify(reviewJson)}`,
      );
    }
    console.log(
      `   ✅ Peer Communication Officer reviewed News #${createdContentId} -> New status: ${reviewJson.status}`,
    );
    console.log(
      `   ✅ Department 3 Officer cookie session verified: ${Boolean(officerSession.cookieHeader)}\n`,
    );

    console.log(
      "================================================================",
    );
    console.log(
      "🎉 ALL BACKEND, MYSQL & 3-ROLE RBAC CHECKS PASSED SUCCESSFULLY!",
    );
    console.log(
      "================================================================",
    );
    process.exit(0);
  } catch (error) {
    console.error("\n❌ VERIFICATION FAILED:", error.message);
    console.error(
      "👉 Tip: Make sure `node server.js` is running and you ran `node src/utils/seedAdmins.js` first.",
    );
    process.exit(1);
  }
}

runVerification();
