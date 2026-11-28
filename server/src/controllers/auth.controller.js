const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");
const { JWT_SECRET } = require("../middleware/auth.middleware");
const {
  recordFailedAttempt,
  resetAttempts,
  getClientIp,
} = require("../middleware/rateLimiter.middleware");
const { validatePasswordPolicy } = require("../utils/passwordPolicy");
const { logAudit } = require("../utils/auditLogger");

// Pre-computed constant dummy bcrypt hash used to neutralize timing attacks
const DUMMY_HASH =
  "$2b$10$nOUIs5kJ7naTuTFkBy1veuK0kSxUFXfuaOKdOKf9xYT0KK652bW3S";

/**
 * POST /api/auth/login
 * Enterprise-hardened centralized login for SUPER_ADMIN, EDITOR, and APPROVER.
 * Features:
 * - Brute force rate limiting & lockout tracking
 * - Constant-time execution (Timing attack prevention)
 * - Anti-enumeration generic error responses
 * - Automated audit logging for both successful and failed attempts
 */
async function login(req, res) {
  try {
    const { email, password } = req.body;

    // Strict input type validation
    if (
      !email ||
      !password ||
      typeof email !== "string" ||
      typeof password !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Official email/username and password are required.",
      });
    }

    const trimmedIdentifier = email.trim();
    if (trimmedIdentifier.length > 150 || password.length > 128) {
      return res.status(400).json({
        success: false,
        message: "Invalid input length.",
      });
    }

    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.password_hash, u.status, u.department_id,
              r.role_name, d.office_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE LOWER(TRIM(u.email)) = LOWER(?) OR LOWER(TRIM(u.username)) = LOWER(?)
       LIMIT 1`,
      [trimmedIdentifier, trimmedIdentifier],
    );

    // 1. Account Not Found: Run dummy bcrypt comparison to ensure uniform timing
    if (rows.length === 0) {
      await bcrypt.compare(password, DUMMY_HASH);
      recordFailedAttempt(req, trimmedIdentifier);

      await logAudit({
        userId: null,
        action: "Failed Sign-In Attempt",
        targetType: "AUTH",
        targetTitle: trimmedIdentifier,
        details: {
          identifier: trimmedIdentifier,
          reason: "Account not found or credentials mismatch",
          ip: getClientIp(req),
        },
      });

      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    const user = rows[0];

    // 2. Account Status Check
    if (user.status !== "ACTIVE") {
      recordFailedAttempt(req, trimmedIdentifier);

      await logAudit({
        userId: user.id,
        action: `Blocked Sign-In Attempt (Account ${user.status})`,
        targetType: "AUTH",
        targetId: user.id,
        targetTitle: user.full_name,
        details: {
          status: user.status,
          ip: getClientIp(req),
        },
      });

      return res.status(403).json({
        success: false,
        message: `Account status is ${user.status}. Please contact the Super Administrator.`,
      });
    }

    // 3. Password Verification
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      recordFailedAttempt(req, trimmedIdentifier);

      await logAudit({
        userId: user.id,
        action: "Failed Sign-In Attempt",
        targetType: "AUTH",
        targetId: user.id,
        targetTitle: user.full_name,
        details: {
          identifier: trimmedIdentifier,
          reason: "Password mismatch",
          ip: getClientIp(req),
        },
      });

      return res.status(401).json({
        success: false,
        message: "Invalid email or password.",
      });
    }

    // 4. Successful Authentication: Reset failed attempt counters
    resetAttempts(req, trimmedIdentifier);

    // Update last login timestamp
    await pool.execute(`UPDATE users SET last_login_at = NOW() WHERE id = ?`, [
      user.id,
    ]);

    // Role-based dashboard destination
    const redirectUrl =
      user.role_name === "SUPER_ADMIN"
        ? "/admin/super-admin/dashboard"
        : user.role_name === "EDITOR"
          ? "/admin/editor/dashboard"
          : "/admin/approver/dashboard";

    const token = jwt.sign(
      {
        userId: user.id,
        role: user.role_name,
        email: user.email,
      },
      JWT_SECRET,
      { expiresIn: "8h" },
    );

    await logAudit({
      userId: user.id,
      action: "Administrator Signed In",
      targetType: "USER",
      targetId: user.id,
      targetTitle: user.full_name,
      details: {
        role: user.role_name,
        ip: getClientIp(req),
      },
    });

    return res.json({
      success: true,
      token,
      redirectUrl,
      user: {
        id: user.id,
        fullName: user.full_name,
        username: user.username,
        email: user.email,
        role: user.role_name,
        departmentId: user.department_id,
        office: user.office_name || "Zone Administration",
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Authentication failed due to a server error.",
      error: error.message,
    });
  }
}

/**
 * PUT /api/auth/change-password
 * Allows the currently logged-in administrator to change their password securely.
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

    // Fetch user's current password hash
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
        details: {
          reason: "Current password verification failed",
          ip: getClientIp(req),
        },
      });

      return res.status(400).json({
        success: false,
        message: "Your current password is incorrect.",
      });
    }

    // Hash the new password with bcrypt (salt rounds = 10)
    const newPasswordHash = await bcrypt.hash(newPassword, 10);

    await pool.execute(
      `UPDATE users SET password_hash = ? WHERE id = ?`,
      [newPasswordHash, req.user.id],
    );

    await logAudit({
      userId: req.user.id,
      action: "Administrator Changed Password",
      targetType: "USER",
      targetId: req.user.id,
      targetTitle: user.full_name,
      details: {
        ip: getClientIp(req),
      },
    });

    return res.json({
      success: true,
      message: "Password changed successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update password.",
      error: error.message,
    });
  }
}

/**
 * GET /api/auth/me
 * Returns the currently authenticated administrator profile.
 */
async function getCurrentUser(req, res) {
  return res.json({
    success: true,
    user: req.user,
  });
}

/**
 * PUT /api/auth/profile
 * Allows the currently logged-in administrator to update their own profile details
 * (full name, email, and optionally password).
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

    if (!email || typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Official email is required.",
      });
    }

    const cleanName = fullName.trim();
    const cleanEmail = email.trim();

    // Check email uniqueness against other accounts
    const [duplicates] = await pool.execute(
      `SELECT id FROM users WHERE email = ? AND id != ? LIMIT 1`,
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

      const validCurrent = await bcrypt.compare(currentPassword, userRows[0].password_hash);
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
           password_hash = COALESCE(?, password_hash)
       WHERE id = ?`,
      [cleanName, cleanEmail, passwordHashUpdate, req.user.id],
    );

    const [updatedRows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.department_id,
              r.role_name, d.office_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ? LIMIT 1`,
      [req.user.id],
    );

    const updated = updatedRows[0];

    await logAudit({
      userId: req.user.id,
      action: `Updated Own Profile${passwordHashUpdate ? " & Password" : ""}`,
      targetType: "USER",
      targetId: req.user.id,
      targetTitle: updated.full_name,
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
        office: updated.office_name || "Zone Administration",
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update profile.",
      error: error.message,
    });
  }
}

module.exports = {
  login,
  changePassword,
  getCurrentUser,
  updateProfile,
};
