const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");
const {
  JWT_SECRET,
  ADMIN_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  parseCookies,
  getAuthCookieOptions,
} = require("../middleware/auth.middleware");

const SESSION_JWT_TTL = process.env.JWT_EXPIRES_IN || "2h";
const SESSION_COOKIE_MAX_AGE_MS = 2 * 60 * 60 * 1000;

function ensureCsrfTokenCookie(req, res) {
  const existing = parseCookies(req)[CSRF_COOKIE_NAME];
  const csrfToken =
    existing && existing.length >= 32
      ? existing
      : crypto.randomBytes(32).toString("hex");
  res.cookie(
    CSRF_COOKIE_NAME,
    csrfToken,
    getAuthCookieOptions(req, {
      httpOnly: false,
      maxAgeMs: SESSION_COOKIE_MAX_AGE_MS,
    }),
  );
  return csrfToken;
}

function setSessionCookies(req, res, jwtToken) {
  res.cookie(
    ADMIN_COOKIE_NAME,
    jwtToken,
    getAuthCookieOptions(req, {
      httpOnly: true,
      maxAgeMs: SESSION_COOKIE_MAX_AGE_MS,
    }),
  );
  return ensureCsrfTokenCookie(req, res);
}

function clearSessionCookies(req, res) {
  res.clearCookie(ADMIN_COOKIE_NAME, getAuthCookieOptions(req, { httpOnly: true, maxAgeMs: undefined }));
  res.clearCookie(CSRF_COOKIE_NAME, getAuthCookieOptions(req, { httpOnly: false, maxAgeMs: undefined }));
}
const {
  isUserLocked,
  recordFailedAttempt,
  resetAttempts,
  getClientIp,
} = require("../middleware/rateLimiter.middleware");
const { validatePasswordPolicy } = require("../utils/passwordPolicy");
const { logAudit } = require("../utils/auditLogger");
const { isValidEmail, sendServerError } = require("../utils/validators");

const DUMMY_HASH =
  "$2b$10$nOUIs5kJ7naTuTFkBy1veuK0kSxUFXfuaOKdOKf9xYT0KK652bW3S";

function getRedirectUrlForRole(roleName) {
  switch (roleName) {
    case "SUPER_ADMIN":
      return "/admin/dashboard";
    case "COMMUNICATION_OFFICER":
      return "/admin/news";
    case "DEPARTMENT_OFFICER":
      return "/admin/service-requests";
    default:
      return "/admin/dashboard";
  }
}

async function getRolePermissions(roleId) {
  const [permRows] = await pool.execute(
    `SELECT p.permission_name
     FROM role_permissions rp
     INNER JOIN permissions p ON rp.permission_id = p.id
     WHERE rp.role_id = ?`,
    [roleId],
  );
  return permRows.map((p) => p.permission_name);
}

/**
 * POST /api/auth/login
 */
async function login(req, res) {
  try {
    const { email, username, password } = req.body;
    const rawIdentifier = email || username;

    if (
      !rawIdentifier ||
      !password ||
      typeof rawIdentifier !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Official email/username and password are required.",
      });
    }

    const trimmedIdentifier = rawIdentifier.trim();
    if (trimmedIdentifier.length > 150 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Invalid input length.",
      });
    }

    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.password_hash, u.status,
              u.role_id, u.department_id, u.is_office_head, u.token_version, r.role_name, d.office_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE LOWER(TRIM(u.email)) = LOWER(?) OR LOWER(TRIM(u.username)) = LOWER(?)
       LIMIT 1`,
      [trimmedIdentifier, trimmedIdentifier],
    );

    if (rows.length === 0) {
      await bcrypt.compare(password, DUMMY_HASH);
      await recordFailedAttempt(req, trimmedIdentifier);

      await logAudit({
        userId: null,
        action: "Failed Sign-In Attempt",
        targetType: "AUTH",
        targetTitle: trimmedIdentifier,
        details: {
          identifier: trimmedIdentifier,
          reason: "Account not found or credentials mismatch",
        },
        req,
      });

      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = rows[0];

    // Enforce unified lockout across email & username for the same account
    const lockState = await isUserLocked(user);
    if (lockState.locked) {
      res.setHeader("Retry-After", lockState.remainingSeconds);
      return res.status(429).json({
        success: false,
        message: `Too many failed login attempts. Security protection active. Please retry in ${Math.ceil(lockState.remainingSeconds / 60)} minute(s).`,
        retryAfter: lockState.remainingSeconds,
      });
    }

    if (user.status !== "ACTIVE") {
      await recordFailedAttempt(req, trimmedIdentifier, user);

      await logAudit({
        userId: user.id,
        action: `Blocked Sign-In Attempt (Account ${user.status})`,
        targetType: "AUTH",
        targetId: user.id,
        targetTitle: user.full_name,
        details: { status: user.status },
        req,
      });

      return res.status(403).json({
        success: false,
        message: `Account status is ${user.status}. Please contact the Super Administrator.`,
      });
    }

    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      await recordFailedAttempt(req, trimmedIdentifier, user);

      await logAudit({
        userId: user.id,
        action: "Failed Sign-In Attempt",
        targetType: "AUTH",
        targetId: user.id,
        targetTitle: user.full_name,
        details: {
          identifier: trimmedIdentifier,
          reason: "Password mismatch",
        },
        req,
      });

      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    await resetAttempts(req, trimmedIdentifier, user);

    await pool.execute(`UPDATE users SET last_login_at = NOW() WHERE id = ?`, [
      user.id,
    ]);

    const permissions = await getRolePermissions(user.role_id);
    const redirectUrl = getRedirectUrlForRole(user.role_name);

    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role_name,
        email: user.email,
        tokenVersion: Number(user.token_version || 1),
      },
      JWT_SECRET,
      { expiresIn: SESSION_JWT_TTL },
    );

    const csrfToken = setSessionCookies(req, res, token);

    await logAudit({
      userId: user.id,
      action: "Administrator Signed In",
      targetType: "USER",
      targetId: user.id,
      targetTitle: user.full_name,
      details: { role: user.role_name, ip: getClientIp(req) },
      req,
    });

    return res.json({
      success: true,
      csrfToken,
      redirectUrl,
      user: {
        id: user.id,
        fullName: user.full_name,
        username: user.username,
        email: user.email,
        role: user.role_name,
        departmentId: user.department_id,
        isOfficeHead: Boolean(user.is_office_head),
        office: user.office_name || "Zone Administration",
        permissions,
      },
    });
  } catch (error) {
    return sendServerError(
      res,
      "Authentication failed due to a server error.",
      error,
    );
  }
}

/**
 * POST /api/auth/forgot-password
 */
async function requestPasswordReset(req, res) {
  try {
    const { email, identifier, note } = req.body;
    const rawIdentifier =
      typeof (identifier ?? email) === "string"
        ? String(identifier ?? email).trim().toLowerCase()
        : "";

    if (!rawIdentifier || rawIdentifier.length < 3) {
      return res.status(400).json({
        success: false,
        message: "Please enter your official email address or username.",
      });
    }

    if (rawIdentifier.includes("@") && !isValidEmail(rawIdentifier)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid official email address.",
      });
    }

    const [users] = await pool.execute(
      `SELECT id, full_name, email, status
       FROM users
       WHERE LOWER(TRIM(email)) = LOWER(?) OR LOWER(TRIM(username)) = LOWER(?)
       LIMIT 1`,
      [rawIdentifier, rawIdentifier],
    );

    const matchedUser = users[0] || null;
    const ticketEmail = matchedUser?.email
      ? String(matchedUser.email).trim().toLowerCase()
      : rawIdentifier;
    const cleanNote =
      typeof note === "string" && note.trim() ? note.trim().slice(0, 255) : null;

    // Avoid stacking duplicate PENDING reset tickets for the same identifier/email.
    const [existingPending] = await pool.execute(
      `SELECT id FROM password_reset_requests
       WHERE LOWER(TRIM(requested_email)) = ? AND status = 'PENDING'
       ORDER BY created_at DESC LIMIT 1`,
      [ticketEmail],
    );

    if (existingPending.length > 0) {
      await pool.execute(
        `UPDATE password_reset_requests
         SET user_id = COALESCE(user_id, ?),
             note = COALESCE(?, note),
             created_at = NOW()
         WHERE id = ?`,
        [matchedUser ? matchedUser.id : null, cleanNote, existingPending[0].id],
      );
    } else {
      await pool.execute(
        `INSERT INTO password_reset_requests (user_id, requested_email, note, status)
         VALUES (?, ?, ?, 'PENDING')`,
        [matchedUser ? matchedUser.id : null, ticketEmail, cleanNote],
      );
    }

    await logAudit({
      userId: matchedUser ? matchedUser.id : null,
      action: "Password Reset Requested",
      targetType: "AUTH",
      targetId: matchedUser ? matchedUser.id : null,
      targetTitle: ticketEmail,
      details: { matchedAccount: Boolean(matchedUser) },
      req,
    });

    return res.status(200).json({
      success: true,
      message:
        "If that email or username matches an active administrator account, a reset request has been queued for the ICT Super Administrator desk.",
    });
  } catch (error) {
    return sendServerError(
      res,
      "Unable to process password reset request at this time.",
      error,
    );
  }
}

/**
 * PUT /api/auth/change-password
 */
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message:
          "Current password, new password, and confirmation password are all required.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "The new password and confirmation password do not match.",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from your current password.",
      });
    }

    const policyCheck = validatePasswordPolicy(newPassword);
    if (!policyCheck.isValid) {
      return res.status(400).json({
        success: false,
        message: policyCheck.message,
      });
    }

    const [rows] = await pool.execute(
      `SELECT id, password_hash, full_name, email FROM users WHERE id = ? LIMIT 1`,
      [req.user.id],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "User account not found.",
      });
    }

    const user = rows[0];
    const isCurrentValid = await bcrypt.compare(
      currentPassword,
      user.password_hash,
    );

    if (!isCurrentValid) {
      await logAudit({
        userId: req.user.id,
        action: "Failed Password Change Attempt",
        targetType: "AUTH",
        targetId: req.user.id,
        targetTitle: user.full_name,
        details: { reason: "Current password verification failed" },
        req,
      });

      return res.status(400).json({
        success: false,
        message: "Your current password is incorrect.",
      });
    }

    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    await pool.execute(
      `UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?`,
      [newPasswordHash, req.user.id],
    );

    await logAudit({
      userId: req.user.id,
      action: "Administrator Changed Password",
      targetType: "USER",
      targetId: req.user.id,
      targetTitle: user.full_name,
      req,
    });

    clearSessionCookies(req, res);

    return res.json({
      success: true,
      message: "Password changed successfully. Please sign in again with your new password.",
      requireRelogin: true,
    });
  } catch (error) {
    return sendServerError(res, "Failed to update password.", error);
  }
}

/**
 * GET /api/auth/csrf
 * Issues or refreshes a readable CSRF double-submit cookie.
 */
async function issueCsrfToken(req, res) {
  const csrfToken = ensureCsrfTokenCookie(req, res);
  return res.json({ success: true, csrfToken });
}

/**
 * GET /api/auth/me
 */
async function getCurrentUser(req, res) {
  const csrfToken = ensureCsrfTokenCookie(req, res);
  return res.json({
    success: true,
    csrfToken,
    user: req.user,
  });
}

/**
 * PUT /api/auth/profile
 */
async function updateProfile(req, res) {
  try {
    const { fullName, email, currentPassword, newPassword } = req.body;

    if (!fullName || typeof fullName !== "string" || !fullName.trim()) {
      return res.status(400).json({
        success: false,
        message: "Full name is required.",
      });
    }

    const cleanName = fullName.trim();
    const cleanEmail = typeof email === "string" ? email.trim() : "";

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid official email address.",
      });
    }

    const [duplicates] = await pool.execute(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(?) AND id != ? LIMIT 1`,
      [cleanEmail, req.user.id],
    );
    if (duplicates.length > 0) {
      return res.status(409).json({
        success: false,
        message: "That email address is already assigned to another account.",
      });
    }

    let passwordHashUpdate = null;
    if (newPassword && typeof newPassword === "string" && newPassword.trim()) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: "Current password is required to set a new password.",
        });
      }

      const [userRows] = await pool.execute(
        `SELECT password_hash FROM users WHERE id = ? LIMIT 1`,
        [req.user.id],
      );
      if (userRows.length === 0) {
        return res.status(404).json({ success: false, message: "User not found." });
      }

      const validCurrent = await bcrypt.compare(
        currentPassword,
        userRows[0].password_hash,
      );
      if (!validCurrent) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect.",
        });
      }

      const policyCheck = validatePasswordPolicy(newPassword);
      if (!policyCheck.isValid) {
        return res.status(400).json({
          success: false,
          message: policyCheck.message,
        });
      }

      passwordHashUpdate = await bcrypt.hash(newPassword, 10);
    }

    await pool.execute(
      `UPDATE users
       SET full_name = ?,
           email = ?,
           password_hash = COALESCE(?, password_hash),
           token_version = CASE WHEN ? IS NOT NULL THEN token_version + 1 ELSE token_version END
       WHERE id = ?`,
      [cleanName, cleanEmail, passwordHashUpdate, passwordHashUpdate, req.user.id],
    );

    const [updatedRows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.role_id, u.department_id,
              u.is_office_head, u.token_version, r.role_name, d.office_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ? LIMIT 1`,
      [req.user.id],
    );

    const updated = updatedRows[0];
    const permissions = await getRolePermissions(updated.role_id);

    if (passwordHashUpdate) {
      const nextToken = jwt.sign(
        {
          userId: updated.id,
          role: updated.role_name,
          email: updated.email,
          tokenVersion: Number(updated.token_version || 1),
        },
        JWT_SECRET,
        { expiresIn: SESSION_JWT_TTL },
      );
      setSessionCookies(req, res, nextToken);
    }

    await logAudit({
      userId: req.user.id,
      action: `Updated Own Profile${passwordHashUpdate ? " & Password" : ""}`,
      targetType: "USER",
      targetId: req.user.id,
      targetTitle: updated.full_name,
      req,
    });

    return res.json({
      success: true,
      message: "Profile updated successfully.",
      user: {
        id: updated.id,
        fullName: updated.full_name,
        username: updated.username,
        email: updated.email,
        role: updated.role_name,
        departmentId: updated.department_id,
        isOfficeHead: Boolean(updated.is_office_head),
        office: updated.office_name || "Zone Administration",
        permissions,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to update profile.", error);
  }
}

/**
 * POST /api/auth/logout
 * Increments token_version so any existing JWT is immediately revoked server-side.
 */
async function logout(req, res) {
  try {
    await pool.execute(
      `UPDATE users SET token_version = token_version + 1 WHERE id = ?`,
      [req.user.id],
    );

    clearSessionCookies(req, res);

    await logAudit({
      userId: req.user.id,
      action: "Administrator Signed Out (Session Revoked)",
      targetType: "AUTH",
      targetId: req.user.id,
      targetTitle: req.user.fullName,
      req,
    });

    return res.json({
      success: true,
      message: "Signed out and active session token invalidated.",
    });
  } catch (error) {
    return sendServerError(res, "Failed to revoke session on logout.", error);
  }
}

module.exports = {
  login,
  logout,
  issueCsrfToken,
  requestPasswordReset,
  changePassword,
  getCurrentUser,
  updateProfile,
};
