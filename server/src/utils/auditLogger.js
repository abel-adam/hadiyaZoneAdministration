const { pool } = require("../config/db");

/**
 * Writes an immutable administrative action record to `audit_logs`,
 * automatically capturing client IP & User-Agent when `req` is provided.
 */
async function logAudit({
  userId = null,
  action,
  targetType = null,
  targetId = null,
  targetTitle = "",
  details = {},
  req = null,
  ipAddress = null,
  userAgent = null,
}) {
  try {
    const resolvedIp =
      ipAddress ||
      req?.ip ||
      req?.socket?.remoteAddress ||
      details?.ip ||
      null;
    const resolvedUa =
      userAgent ||
      (req?.headers?.["user-agent"]
        ? String(req.headers["user-agent"]).slice(0, 255)
        : null);

    await pool.execute(
      `INSERT INTO audit_logs
        (user_id, action, target_type, target_id, target_title, details, ip_address, user_agent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        action,
        targetType,
        targetId,
        targetTitle,
        JSON.stringify(details || {}),
        resolvedIp ? String(resolvedIp).slice(0, 64) : null,
        resolvedUa,
      ],
    );
  } catch (error) {
    console.error("Audit log write error:", error.message);
  }
}

module.exports = {
  logAudit,
};
