const bcrypt = require("bcryptjs");
const path = require("path");
require("dotenv").config({ path: path.resolve(__dirname, "../../.env") });
const { pool } = require("../config/db");
const { validatePasswordPolicy } = require("./passwordPolicy");
const { logAudit } = require("./auditLogger");

/**
 * Break-Glass CLI Utility to Reset a Locked-Out SUPER_ADMIN Password.
 * Usage from `server/`:
 *   npm run reset-superadmin -- <email-or-username> <newPassword>
 */
async function resetSuperAdmin() {
  const identifier = (process.argv[2] || "").trim();
  const newPassword = process.argv[3] || "";

  if (!identifier || !newPassword) {
    console.error(
      "Usage: npm run reset-superadmin -- <email-or-username> <newPassword>",
    );
    process.exit(1);
  }

  const policy = validatePasswordPolicy(newPassword);
  if (!policy.isValid) {
    console.error(`Password rejected by policy: ${policy.message}`);
    process.exit(1);
  }

  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.email, u.username, r.role_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       WHERE (LOWER(TRIM(u.email)) = LOWER(?) OR LOWER(TRIM(u.username)) = LOWER(?))
         AND r.role_name = 'SUPER_ADMIN'
       LIMIT 1`,
      [identifier, identifier],
    );

    if (rows.length === 0) {
      console.error(
        `No SUPER_ADMIN account found matching "${identifier}".`,
      );
      process.exit(1);
    }

    const admin = rows[0];
    const hash = await bcrypt.hash(newPassword, 10);

    await pool.execute(
      `UPDATE users
       SET password_hash = ?,
           status = 'ACTIVE',
           token_version = token_version + 1
       WHERE id = ?`,
      [hash, admin.id],
    );

    await pool.execute(
      `UPDATE password_reset_requests
       SET status = 'RESOLVED',
           resolved_by = ?,
           resolved_at = NOW()
       WHERE user_id = ? AND status = 'PENDING'`,
      [admin.id, admin.id],
    );

    await logAudit({
      userId: admin.id,
      action: "Break-Glass CLI Super Admin Password Reset",
      targetType: "USER",
      targetId: admin.id,
      targetTitle: admin.full_name,
      details: { method: "CLI" },
    });

    console.log(
      `Super Admin password updated for ${admin.full_name} (${admin.email} / @${admin.username}). Active sessions revoked.`,
    );
    await pool.end();
    process.exit(0);
  } catch (error) {
    console.error("Failed to reset Super Admin password:", error.message);
    process.exit(1);
  }
}

resetSuperAdmin();
