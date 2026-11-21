const jwt = require("jsonwebtoken");
const { pool } = require("../config/db");

const JWT_SECRET =
  process.env.JWT_SECRET || "hadiya_zone_super_secret_jwt_key_2026";

/**
 * Verifies the Bearer JWT token and confirms the user account is still ACTIVE in MySQL.
 * Attaches `req.user` = { id, fullName, username, email, role, departmentId, officeName }
 */
async function authenticateToken(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        success: false,
        message:
          "Authentication required. Please sign in with an authorized administrator account.",
      });
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    // Real-time database verification to ensure user wasn't deactivated or role-changed
    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.status, u.department_id,
              r.role_name, d.office_name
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

    req.user = {
      id: currentUser.id,
      fullName: currentUser.full_name,
      username: currentUser.username,
      email: currentUser.email,
      role: currentUser.role_name, // 'SUPER_ADMIN' | 'EDITOR' | 'APPROVER'
      departmentId: currentUser.department_id,
      officeName: currentUser.office_name || "Zone Administration",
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
 * Restricts route access to specific roles ('SUPER_ADMIN', 'EDITOR', 'APPROVER').
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Required role: ${allowedRoles.join(" or ")}.`,
      });
    }
    return next();
  };
}

/**
 * Verifies a granular permission key from the MySQL `role_permissions` & `permissions` tables.
 */
function requirePermission(permissionName) {
  return async (req, res, next) => {
    try {
      if (!req.user) {
        return res.status(401).json({
          success: false,
          message: "Authentication required.",
        });
      }

      const [rows] = await pool.execute(
        `SELECT 1
         FROM role_permissions rp
         INNER JOIN roles r ON rp.role_id = r.id
         INNER JOIN permissions p ON rp.permission_id = p.id
         WHERE r.role_name = ? AND p.permission_name = ?
         LIMIT 1`,
        [req.user.role, permissionName],
      );

      if (rows.length === 0) {
        return res.status(403).json({
          success: false,
          message: `Insufficient permissions: '${permissionName}' is not granted to role ${req.user.role}.`,
        });
      }

      return next();
    } catch (error) {
      return res.status(500).json({
        success: false,
        message: "Failed to verify role permissions.",
      });
    }
  };
}

module.exports = {
  authenticateToken,
  requireRole,
  requirePermission,
  JWT_SECRET,
};
