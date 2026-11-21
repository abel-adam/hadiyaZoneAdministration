const { pool } = require("../config/db");

/**
 * Writes an immutable administrative action record to the MySQL `audit_logs` table.
 */
async function logAudit({
  userId = null,
  action,
  targetType = null,
  targetId = null,
  targetTitle = "",
  details = {},
}) {
  try {
    await pool.execute(
      `INSERT INTO audit_logs (user_id, action, target_type, target_id, target_title, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        userId,
        action,
        targetType,
        targetId,
        targetTitle,
        JSON.stringify(details || {}),
      ],
    );
  } catch (error) {
    console.error("Audit log write error:", error.message);
  }
}

module.exports = {
  logAudit,
};
