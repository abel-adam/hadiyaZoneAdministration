const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");

const ADMIN_COOKIE_NAME = "hadiya_admin_token";
const CSRF_COOKIE_NAME = "hadiya_csrf_token";

const rawJwtSecret = process.env.JWT_SECRET ? process.env.JWT_SECRET.trim() : "";
if (!rawJwtSecret || rawJwtSecret.length < 32) {
  throw new Error(
    "FATAL SECURITY CONFIG: JWT_SECRET must be set in server/.env with at least 32 characters.",
  );
}
const JWT_SECRET = rawJwtSecret;

function parseCookies(req) {
  const header = req.headers?.cookie;
  const out = {};
  if (!header || typeof header !== "string") return out;
  for (const part of header.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isCookieSecureEnabled(req) {
  if (process.env.COOKIE_SECURE === "false") return false;
  if (process.env.COOKIE_SECURE === "true") return true;
  return Boolean(
    process.env.NODE_ENV === "production" ||
      req?.secure ||
      req?.headers?.["x-forwarded-proto"] === "https" ||
      req?.hostname === "localhost" ||
      req?.hostname === "127.0.0.1",
  );
}

function getAuthCookieOptions(req, { httpOnly = true, maxAgeMs = 2 * 60 * 60 * 1000 } = {}) {
  return {
    httpOnly,
    secure: isCookieSecureEnabled(req),
    sameSite: "strict",
    path: "/",
    ...(maxAgeMs !== undefined ? { maxAge: maxAgeMs } : {}),
  };
}

function requireCsrfToken(req, res, next) {
  const safeMethods = new Set(["GET", "HEAD", "OPTIONS"]);
  if (safeMethods.has(req.method)) return next();

  const cookies = parseCookies(req);
  const cookieToken = String(cookies[CSRF_COOKIE_NAME] || "").trim();
  const headerToken = String(req.headers["x-csrf-token"] || "").trim();

  if (!cookieToken || !headerToken || cookieToken.length !== headerToken.length) {
    return res.status(403).json({
      success: false,
      message: "Security check failed: missing or mismatched CSRF token.",
    });
  }

  const a = Buffer.from(cookieToken, "utf8");
  const b = Buffer.from(headerToken, "utf8");
  if (!crypto.timingSafeEqual(a, b)) {
    return res.status(403).json({
      success: false,
      message: "Security check failed: invalid CSRF token.",
    });
  }

  return next();
}

/**
 * Verifies the HttpOnly JWT session cookie, requires & verifies tokenVersion,
 * confirms the account is ACTIVE, and pre-loads its DB permissions in a single phase.
 */
async function authenticateToken(req, res, next) {
  try {
    const cookies = parseCookies(req);
    const token = cookies[ADMIN_COOKIE_NAME];
    if (!token) {
      return res.status(401).json({
        success: false,
        message:
          "Authentication required. Please sign in with an authorized administrator account.",
      });
    }

    const decoded = jwt.verify(token, JWT_SECRET);

    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.status, u.department_id,
              u.is_office_head, u.role_id, u.token_version, r.role_name, d.office_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       WHERE u.id = ?
       LIMIT 1`,
      [decoded.userId],
    );

    if (rows.length === 0) {
      return res.status(401).json({
        success: false,
        message: "Administrator account no longer exists.",
      });
    }

    const currentUser = rows[0];

    if (currentUser.status !== "ACTIVE") {
      return res.status(403).json({
        success: false,
        message: `Your account is currently ${currentUser.status}. Please contact the Super Administrator.`,
      });
    }

    // Mandatory tokenVersion check — rejects legacy tokens missing tokenVersion or stale revoked tokens
    if (
      decoded.tokenVersion === undefined ||
      decoded.tokenVersion === null ||
      Number(decoded.tokenVersion) !== Number(currentUser.token_version)
    ) {
      return res.status(401).json({
        success: false,
        message: "Your session has been invalidated. Please sign in again.",
      });
    }

    const [permRows] = await pool.execute(
      `SELECT p.permission_name
       FROM role_permissions rp
       INNER JOIN permissions p ON rp.permission_id = p.id
       WHERE rp.role_id = ?`,
      [currentUser.role_id],
    );
    const permissions = permRows.map((p) => p.permission_name);

    req.user = {
      id: currentUser.id,
      fullName: currentUser.full_name,
      username: currentUser.username,
      email: currentUser.email,
      role: currentUser.role_name,
      departmentId: currentUser.department_id,
      isOfficeHead: Boolean(currentUser.is_office_head),
      officeName: currentUser.office_name || "Zone Administration",
      permissions,
    };

    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Your session has expired. Please sign in again.",
      });
    }
    return res.status(401).json({
      success: false,
      message: "Invalid authentication token.",
    });
  }
}

/**
 * Verifies that the authenticated user holds ANY of `permissionNames`,
 * using pre-loaded `req.user.permissions` first (zero extra DB query per request).
 */
function requireAnyPermission(...permissionNames) {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      if (!permissionNames.length) {
        return next();
      }

      if (Array.isArray(req.user.permissions)) {
        const hasPerm = permissionNames.some((name) =>
          req.user.permissions.includes(name),
        );
        if (!hasPerm) {
          return res.status(403).json({
            success: false,
            message: `Insufficient permissions: requires [${permissionNames.join(" or ")}] for role ${req.user.role}.`,
          });
        }
        return next();
      }

      const placeholders = permissionNames.map(() => "?").join(", ");
      const [rows] = await pool.execute(
        `SELECT 1
         FROM role_permissions rp
         INNER JOIN roles r ON rp.role_id = r.id
         INNER JOIN permissions p ON rp.permission_id = p.id
         WHERE r.role_name = ? AND p.permission_name IN (${placeholders})
         LIMIT 1`,
        [req.user.role, ...permissionNames],
      );

      if (rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: `Insufficient permissions: requires [${permissionNames.join(" or ")}] for role ${req.user.role}.`,
        });
      }

      return next();
    } catch {
      return res.status(500).json({
        success: false,
        message: "Failed to verify role permissions.",
      });
    }
  };
}

function requirePermission(permissionName) {
  return requireAnyPermission(permissionName);
}

module.exports = {
  authenticateToken,
  requirePermission,
  requireAnyPermission,
  requireCsrfToken,
  parseCookies,
  getAuthCookieOptions,
  ADMIN_COOKIE_NAME,
  CSRF_COOKIE_NAME,
  JWT_SECRET,
};
