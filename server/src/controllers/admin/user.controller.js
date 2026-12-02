const bcrypt = require("bcryptjs");
const { pool, withTransaction } = require("../../config/db");
const { logAudit } = require("../../utils/auditLogger");
const { validatePasswordPolicy } = require("../../utils/passwordPolicy");
const {
  ALLOWED_USER_STATUSES,
  isValidEmail,
  parsePagination,
  parsePositiveInt,
  sendServerError,
} = require("../../utils/validators");

async function getUsers(req, res) {
  try {
    const { page, limit, offset } = parsePagination(req.query, 100, 300);
    const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM users`);

    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.status, u.department_id,
              u.is_office_head, u.last_login_at, u.created_at, r.role_name, d.office_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       ORDER BY u.created_at DESC
       LIMIT ? OFFSET ?`,
      [String(limit), String(offset)],
    );
    return res.json({
      success: true,
      data: rows.map((r) => ({ ...r, is_office_head: Boolean(r.is_office_head) })),
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load users.", error);
  }
}

async function createUser(req, res) {
  try {
    const {
      fullName,
      username,
      email,
      password,
      roleName,
      departmentId,
      isOfficeHead,
      status,
    } = req.body;

    const cleanFullName = typeof fullName === "string" ? fullName.trim() : "";
    const cleanEmail = typeof email === "string" ? email.trim() : "";

    if (!cleanFullName || !cleanEmail || !password || !roleName) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, password, and roleName are required.",
      });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address (e.g. name@hadiyazone.gov.et).",
      });
    }

    const safeStatus = status || "ACTIVE";
    if (!ALLOWED_USER_STATUSES.has(safeStatus)) {
      return res.status(400).json({
        success: false,
        message: "Status must be ACTIVE, INACTIVE, or SUSPENDED.",
      });
    }

    const policyCheck = validatePasswordPolicy(password);
    if (!policyCheck.isValid) {
      return res.status(400).json({
        success: false,
        message: policyCheck.message,
      });
    }

    const [roleRows] = await pool.execute(
      `SELECT id FROM roles WHERE role_name = ? LIMIT 1`,
      [roleName],
    );
    if (roleRows.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid role selected." });
    }

    const cleanUsername =
      (typeof username === "string" && username.trim()) ||
      `${cleanFullName.toLowerCase().split(/\s+/)[0]}.${roleName.toLowerCase().replace(/_/g, "")}`;

    const [dupEmail] = await pool.execute(
      `SELECT id FROM users WHERE LOWER(TRIM(email)) = LOWER(?) LIMIT 1`,
      [cleanEmail],
    );
    if (dupEmail.length > 0) {
      return res.status(409).json({
        success: false,
        message: "An administrator account with this email already exists. Email must be unique.",
      });
    }

    const [dupUsername] = await pool.execute(
      `SELECT id FROM users WHERE LOWER(TRIM(username)) = LOWER(?) LIMIT 1`,
      [cleanUsername],
    );
    if (dupUsername.length > 0) {
      return res.status(409).json({
        success: false,
        message: "An administrator account with this username already exists. Username must be unique.",
      });
    }

    const parsedDeptId =
      roleName === "SUPER_ADMIN"
        ? null
        : parsePositiveInt(departmentId) || null;

    if (roleName === "DEPARTMENT_OFFICER" && !parsedDeptId) {
      return res.status(400).json({
        success: false,
        message: "A Department Officer account must be assigned to an office.",
      });
    }

    const wantsOfficeHead =
      Boolean(parsedDeptId) &&
      roleName !== "SUPER_ADMIN" &&
      (isOfficeHead === true || isOfficeHead === "true" || isOfficeHead === 1);

    const passwordHash = await bcrypt.hash(password, 10);

    const txResult = await withTransaction(async (conn) => {
      if (parsedDeptId) {
        const [deptRows] = await conn.execute(
          `SELECT id, office_name FROM departments WHERE id = ? LIMIT 1 FOR UPDATE`,
          [parsedDeptId],
        );
        if (deptRows.length === 0) {
          return { errorStatus: 400, message: "Selected office was not found." };
        }

        const [existingOfficeUsers] = await conn.execute(
          `SELECT id, full_name
           FROM users
           WHERE department_id = ?
           LIMIT 1`,
          [parsedDeptId],
        );
        if (existingOfficeUsers.length > 0) {
          return {
            errorStatus: 409,
            message: `${deptRows[0].office_name} already has an administrator account (${existingOfficeUsers[0].full_name}). Creating another account for an office that already has one is not allowed.`,
          };
        }
      }

      const [result] = await conn.execute(
        `INSERT INTO users (full_name, username, email, password_hash, role_id, department_id, is_office_head, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          cleanFullName,
          cleanUsername,
          cleanEmail,
          passwordHash,
          roleRows[0].id,
          parsedDeptId,
          wantsOfficeHead ? 1 : 0,
          safeStatus,
        ],
      );
      return { insertId: result.insertId };
    });

    if (txResult.errorStatus) {
      return res.status(txResult.errorStatus).json({
        success: false,
        message: txResult.message,
      });
    }

    await logAudit({
      userId: req.user.id,
      action: `Created ${roleName} Account${wantsOfficeHead ? " (Office Head)" : ""}`,
      targetType: "USER",
      targetId: txResult.insertId,
      targetTitle: `${cleanFullName} (${cleanEmail})`,
      req,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: txResult.insertId,
        fullName: cleanFullName,
        username: cleanUsername,
        email: cleanEmail,
        roleName,
        departmentId: parsedDeptId,
        isOfficeHead: wantsOfficeHead,
      },
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY" || error?.errno === 1062) {
      return res.status(409).json({
        success: false,
        message: "An administrator account with this email or username already exists.",
      });
    }
    return sendServerError(res, "Failed to create user.", error);
  }
}

async function updateUser(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    const [existingRows] = await pool.execute(
      `SELECT u.*, r.role_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? LIMIT 1`,
      [id],
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: "User not found." });
    }
    const existing = existingRows[0];

    const { fullName, username, email, password, roleName, departmentId, isOfficeHead, status } =
      req.body;

    const cleanFullName =
      typeof fullName === "string" && fullName.trim() ? fullName.trim() : null;
    const cleanUsername =
      typeof username === "string" && username.trim() ? username.trim() : null;
    const cleanEmail =
      typeof email === "string" && email.trim() ? email.trim() : null;

    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (status && !ALLOWED_USER_STATUSES.has(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be ACTIVE, INACTIVE, or SUSPENDED.",
      });
    }

    if (cleanEmail) {
      const [dupEmail] = await pool.execute(
        `SELECT id FROM users WHERE id != ? AND LOWER(TRIM(email)) = LOWER(?) LIMIT 1`,
        [id, cleanEmail],
      );
      if (dupEmail.length > 0) {
        return res.status(409).json({
          success: false,
          message: "That email is already used by another account.",
        });
      }
    }
    if (cleanUsername) {
      const [dupUsername] = await pool.execute(
        `SELECT id FROM users WHERE id != ? AND LOWER(TRIM(username)) = LOWER(?) LIMIT 1`,
        [id, cleanUsername],
      );
      if (dupUsername.length > 0) {
        return res.status(409).json({
          success: false,
          message: "That username is already used by another account.",
        });
      }
    }

    let roleId = null;
    if (roleName) {
      const [roleRows] = await pool.execute(
        `SELECT id FROM roles WHERE role_name = ? LIMIT 1`,
        [roleName],
      );
      if (roleRows.length === 0) {
        return res
          .status(400)
          .json({ success: false, message: "Invalid role selected." });
      }
      roleId = roleRows[0].id;
    }

    if (existing.role_name === "SUPER_ADMIN" && existing.status === "ACTIVE") {
      const demoting = roleName && roleName !== "SUPER_ADMIN";
      const deactivating = status && status !== "ACTIVE";
      if (demoting || deactivating) {
        const [[adminCount]] = await pool.execute(
          `SELECT COUNT(*) AS cnt
           FROM users u
           INNER JOIN roles r ON u.role_id = r.id
           WHERE r.role_name = 'SUPER_ADMIN' AND u.status = 'ACTIVE'`,
        );
        if (Number(adminCount.cnt) <= 1) {
          return res.status(400).json({
            success: false,
            message: "Cannot deactivate or demote the last active Super Administrator.",
          });
        }
      }
    }

    let passwordHash = null;
    if (password && typeof password === "string" && password.trim()) {
      const policyCheck = validatePasswordPolicy(password);
      if (!policyCheck.isValid) {
        return res.status(400).json({
          success: false,
          message: policyCheck.message,
        });
      }
      passwordHash = await bcrypt.hash(password, 10);
    }

    const effectiveRole = roleName || existing.role_name;
    const nextDepartmentId =
      effectiveRole === "SUPER_ADMIN"
        ? null
        : departmentId === undefined
          ? existing.department_id
          : departmentId === null || departmentId === ""
            ? null
            : parsePositiveInt(departmentId);

    if (effectiveRole === "DEPARTMENT_OFFICER" && !nextDepartmentId) {
      return res.status(400).json({
        success: false,
        message: "A Department Officer account must be assigned to an office.",
      });
    }

    const nextIsOfficeHead =
      effectiveRole === "SUPER_ADMIN" || !nextDepartmentId
        ? false
        : isOfficeHead !== undefined
          ? Boolean(isOfficeHead === true || isOfficeHead === "true" || isOfficeHead === 1)
          : Boolean(existing.is_office_head);

    const shouldBumpTokenVersion = Boolean(
      passwordHash ||
        (roleId && Number(roleId) !== Number(existing.role_id)) ||
        (status && status !== existing.status),
    );

    const txResult = await withTransaction(async (conn) => {
      if (nextDepartmentId) {
        const [deptRows] = await conn.execute(
          `SELECT id, office_name FROM departments WHERE id = ? LIMIT 1 FOR UPDATE`,
          [nextDepartmentId],
        );
        if (deptRows.length === 0) {
          return { errorStatus: 400, message: "Selected office was not found." };
        }

        const [existingOfficeUsers] = await conn.execute(
          `SELECT u.id, u.full_name
           FROM users u
           WHERE u.department_id = ? AND u.id != ?
           LIMIT 1`,
          [nextDepartmentId, id],
        );
        if (existingOfficeUsers.length > 0) {
          return {
            errorStatus: 409,
            message: `${deptRows[0].office_name} already has an administrator account (${existingOfficeUsers[0].full_name}). Only one account is allowed per office.`,
          };
        }
      }

      await conn.execute(
        `UPDATE users
         SET full_name = COALESCE(?, full_name),
             username = COALESCE(?, username),
             email = COALESCE(?, email),
             password_hash = COALESCE(?, password_hash),
             role_id = COALESCE(?, role_id),
             department_id = ?,
             is_office_head = ?,
             status = COALESCE(?, status),
             token_version = CASE WHEN ? THEN token_version + 1 ELSE token_version END
         WHERE id = ?`,
        [
          cleanFullName,
          cleanUsername,
          cleanEmail,
          passwordHash,
          roleId,
          nextDepartmentId,
          nextIsOfficeHead ? 1 : 0,
          status || null,
          shouldBumpTokenVersion ? 1 : 0,
          id,
        ],
      );
      return { ok: true };
    });

    if (txResult.errorStatus) {
      return res.status(txResult.errorStatus).json({
        success: false,
        message: txResult.message,
      });
    }

    await logAudit({
      userId: req.user.id,
      action: `Updated Administrator Account (${status || "MODIFIED"})${passwordHash ? " [Password Reset]" : ""}`,
      targetType: "USER",
      targetId: id,
      targetTitle: cleanFullName || cleanEmail || existing.full_name,
      req,
    });

    return res.json({ success: true, message: "User account updated." });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY" || error?.errno === 1062) {
      return res.status(409).json({
        success: false,
        message: "That email or username is already used by another account.",
      });
    }
    return sendServerError(res, "Failed to update user.", error);
  }
}

async function deleteUser(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid user ID." });
    }

    if (id === Number(req.user.id)) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own administrator account.",
      });
    }

    const [existing] = await pool.execute(
      `SELECT u.id, u.full_name, u.email, u.status, r.role_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       WHERE u.id = ? LIMIT 1`,
      [id],
    );
    if (existing.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Administrator account not found." });
    }

    if (existing[0].role_name === "SUPER_ADMIN" && existing[0].status === "ACTIVE") {
      const [[adminCount]] = await pool.execute(
        `SELECT COUNT(*) AS cnt
         FROM users u INNER JOIN roles r ON u.role_id = r.id
         WHERE r.role_name = 'SUPER_ADMIN' AND u.status = 'ACTIVE'`,
      );
      if (Number(adminCount.cnt) <= 1) {
        return res.status(400).json({
          success: false,
          message: "Cannot delete the last active Super Administrator.",
        });
      }
    }

    await pool.execute(`DELETE FROM users WHERE id = ?`, [id]);

    await logAudit({
      userId: req.user.id,
      action: "Deleted Administrator Account",
      targetType: "USER",
      targetId: id,
      targetTitle: existing[0].full_name || existing[0].email,
      req,
    });

    return res.json({
      success: true,
      message: "Administrator account deleted permanently. Historic publications and audit logs remain preserved.",
    });
  } catch (error) {
    return sendServerError(res, "Failed to delete administrator account.", error);
  }
}

async function bulkDeleteUsers(req, res) {
  try {
    const rawIds = Array.isArray(req.body?.ids) ? req.body.ids : [];
    const uniqueIds = Array.from(
      new Set(rawIds.map((val) => parsePositiveInt(val)).filter(Boolean)),
    );

    if (uniqueIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Select at least one administrator account to delete.",
      });
    }

    const filteredIds = uniqueIds.filter((id) => id !== Number(req.user.id));
    if (filteredIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own logged-in administrator account.",
      });
    }

    const placeholders = filteredIds.map(() => "?").join(",");
    const [targets] = await pool.execute(
      `SELECT u.id, u.full_name, u.email, u.status, r.role_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       WHERE u.id IN (${placeholders})`,
      filteredIds,
    );

    if (targets.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Selected administrator accounts were not found.",
      });
    }

    const activeSuperAdminsToDelete = targets.filter(
      (t) => t.role_name === "SUPER_ADMIN" && t.status === "ACTIVE",
    ).length;

    if (activeSuperAdminsToDelete > 0) {
      const [[{ cnt }]] = await pool.execute(
        `SELECT COUNT(*) AS cnt
         FROM users u INNER JOIN roles r ON u.role_id = r.id
         WHERE r.role_name = 'SUPER_ADMIN' AND u.status = 'ACTIVE'`,
      );
      if (Number(cnt) - activeSuperAdminsToDelete < 1) {
        return res.status(400).json({
          success: false,
          message: "At least one active Super Administrator account must remain in the system.",
        });
      }
    }

    const targetIds = targets.map((t) => t.id);
    const delPlaceholders = targetIds.map(() => "?").join(",");
    await withTransaction(async (conn) => {
      await conn.execute(
        `DELETE FROM users WHERE id IN (${delPlaceholders})`,
        targetIds,
      );
    });

    await logAudit({
      userId: req.user.id,
      action: `Bulk Deleted ${targets.length} Administrator Account(s)`,
      targetType: "USER",
      targetTitle: targets.map((t) => t.full_name || t.email).join(", ").slice(0, 250),
      details: { deletedIds: targetIds },
      req,
    });

    return res.json({
      success: true,
      deletedCount: targets.length,
      message: `${targets.length} administrator account(s) deleted permanently. Historic publications and audit logs remain preserved.`,
    });
  } catch (error) {
    return sendServerError(res, "Failed to delete selected administrator accounts.", error);
  }
}

async function getRolesAndPermissions(_req, res) {
  try {
    const [roles] = await pool.execute(`SELECT * FROM roles ORDER BY id ASC`);
    const [permissions] = await pool.execute(
      `SELECT * FROM permissions ORDER BY id ASC`,
    );
    const [mappings] = await pool.execute(
      `SELECT role_id, permission_id FROM role_permissions`,
    );

    const roleMap = roles.map((r) => ({
      ...r,
      permissionIds: mappings
        .filter((m) => Number(m.role_id) === Number(r.id))
        .map((m) => m.permission_id),
    }));

    return res.json({
      success: true,
      data: { roles: roleMap, permissions },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load roles and permissions.", error);
  }
}

async function updateRolePermissions(req, res) {
  try {
    const roleId = parsePositiveInt(req.params.id);
    if (!roleId) {
      return res.status(400).json({ success: false, message: "Invalid role ID." });
    }

    const [roleRows] = await pool.execute(
      `SELECT id, role_name FROM roles WHERE id = ? LIMIT 1`,
      [roleId],
    );
    if (roleRows.length === 0) {
      return res.status(404).json({ success: false, message: "Role not found." });
    }
    const role = roleRows[0];

    if (role.role_name === "SUPER_ADMIN") {
      return res.status(400).json({
        success: false,
        message:
          "SUPER_ADMIN governance permissions (users, roles, directories, portal settings, audit) are policy-locked; content creation remains isolated to Communication Affairs.",
      });
    }

    const rawList = Array.isArray(req.body?.permissionIds) ? req.body.permissionIds : null;
    if (!rawList) {
      return res.status(400).json({
        success: false,
        message: "permissionIds array is required.",
      });
    }

    const uniquePermIds = [...new Set(rawList.map(parsePositiveInt).filter(Boolean))];
    if (uniquePermIds.length !== rawList.length && rawList.some((x) => !parsePositiveInt(x))) {
      return res.status(400).json({
        success: false,
        message: "All permissionIds must be positive integers.",
      });
    }

    if (uniquePermIds.length > 0) {
      const placeholders = uniquePermIds.map(() => "?").join(",");
      const [validRows] = await pool.execute(
        `SELECT id FROM permissions WHERE id IN (${placeholders})`,
        uniquePermIds,
      );
      if (validRows.length !== uniquePermIds.length) {
        return res.status(400).json({
          success: false,
          message: "One or more provided permissionIds do not exist.",
        });
      }
    }

    await withTransaction(async (conn) => {
      await conn.execute(`DELETE FROM role_permissions WHERE role_id = ?`, [
        roleId,
      ]);
      for (const permId of uniquePermIds) {
        await conn.execute(
          `INSERT INTO role_permissions (role_id, permission_id) VALUES (?, ?)`,
          [roleId, permId],
        );
      }
    });

    await logAudit({
      userId: req.user.id,
      action: `Updated Permissions for Role ${role.role_name}`,
      targetType: "ROLE",
      targetId: roleId,
      targetTitle: role.role_name,
      details: { permissionIds: uniquePermIds },
      req,
    });

    return res.json({
      success: true,
      message: `Permissions updated for ${role.role_name}.`,
    });
  } catch (error) {
    return sendServerError(res, "Failed to update role permissions.", error);
  }
}

async function getPasswordResetRequests(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT prr.*, u.full_name AS matched_user_name, u.status AS matched_user_status,
              r.role_name AS matched_user_role, res.full_name AS resolved_by_name
       FROM password_reset_requests prr
       LEFT JOIN users u ON prr.user_id = u.id
       LEFT JOIN roles r ON u.role_id = r.id
       LEFT JOIN users res ON prr.resolved_by = res.id
       ORDER BY FIELD(prr.status, 'PENDING', 'RESOLVED', 'DISMISSED'), prr.created_at DESC
       LIMIT 100`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load password reset tickets.", error);
  }
}

async function resolvePasswordResetRequest(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid ticket ID." });
    }

    const { action, newPassword } = req.body;
    if (!["RESET_PASSWORD", "DISMISS"].includes(action)) {
      return res.status(400).json({
        success: false,
        message: "Action must be RESET_PASSWORD or DISMISS.",
      });
    }

    const [rows] = await pool.execute(
      `SELECT * FROM password_reset_requests WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Password reset ticket not found." });
    }

    const ticket = rows[0];

    if (action === "RESET_PASSWORD") {
      if (!ticket.user_id) {
        return res.status(400).json({
          success: false,
          message:
            "This email does not match a registered user account and can only be dismissed.",
        });
      }
      const policy = validatePasswordPolicy(newPassword);
      if (!policy.isValid) {
        return res.status(400).json({ success: false, message: policy.message });
      }
      const hash = await bcrypt.hash(newPassword, 10);

      await withTransaction(async (conn) => {
        await conn.execute(
          `UPDATE users SET password_hash = ?, token_version = token_version + 1 WHERE id = ?`,
          [hash, ticket.user_id],
        );
        await conn.execute(
          `UPDATE password_reset_requests
           SET status = 'RESOLVED', resolved_by = ?, resolved_at = NOW()
           WHERE id = ?`,
          [req.user.id, id],
        );
      });

      await logAudit({
        userId: req.user.id,
        action: "Resolved Password Reset Ticket (Password Updated)",
        targetType: "USER",
        targetId: ticket.user_id,
        targetTitle: ticket.requested_email,
        req,
      });

      return res.json({
        success: true,
        message: `Password updated and ticket #${id} resolved.`,
      });
    }

    await pool.execute(
      `UPDATE password_reset_requests
       SET status = 'DISMISSED', resolved_by = ?, resolved_at = NOW()
       WHERE id = ?`,
      [req.user.id, id],
    );

    await logAudit({
      userId: req.user.id,
      action: "Dismissed Password Reset Ticket",
      targetType: "AUTH",
      targetId: id,
      targetTitle: ticket.requested_email,
      req,
    });

    return res.json({ success: true, message: "Password reset ticket dismissed." });
  } catch (error) {
    return sendServerError(res, "Failed to resolve password reset ticket.", error);
  }
}

module.exports = {
  getUsers,
  createUser,
  updateUser,
  deleteUser,
  bulkDeleteUsers,
  getRolesAndPermissions,
  updateRolePermissions,
  getPasswordResetRequests,
  resolvePasswordResetRequest,
};
