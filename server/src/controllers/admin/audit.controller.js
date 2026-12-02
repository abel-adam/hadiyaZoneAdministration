const { pool } = require("../../config/db");
const {
  escapeSqlLike,
  parsePagination,
  sendServerError,
} = require("../../utils/validators");

async function getAuditLogs(req, res) {
  try {
    const { page, limit, offset } = parsePagination(req.query, 50, 500);
    const search = req.query?.search ? String(req.query.search).trim() : "";
    const role = req.query?.role ? String(req.query.role).trim().toUpperCase() : "";
    const fromDate = req.query?.fromDate ? String(req.query.fromDate).trim() : "";
    const toDate = req.query?.toDate ? String(req.query.toDate).trim() : "";
    const securityOnly = req.query?.securityOnly === "true";
    const commOnly =
      req.query?.commOnly === "true" ||
      req.user?.role === "COMMUNICATION_OFFICER";

    let whereSql = ` WHERE 1 = 1`;
    const params = [];

    if (commOnly) {
      whereSql += ` AND (LOWER(a.action) LIKE '%review decision%' OR LOWER(a.action) LIKE '%submitted%' OR LOWER(a.action) LIKE '%resubmitted%' OR LOWER(a.action) LIKE '%publish%')`;
    }

    if (search) {
      const term = `%${escapeSqlLike(search)}%`;
      whereSql += ` AND (a.action LIKE ? ESCAPE '\\\\' OR a.target_title LIKE ? ESCAPE '\\\\' OR u.full_name LIKE ? ESCAPE '\\\\' OR COALESCE(a.ip_address, '') LIKE ? ESCAPE '\\\\')`;
      params.push(term, term, term, term);
    }

    if (role && role !== "ALL") {
      whereSql += ` AND r.role_name = ?`;
      params.push(role);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(fromDate)) {
      whereSql += ` AND a.created_at >= CONCAT(?, ' 00:00:00')`;
      params.push(fromDate);
    }

    if (/^\d{4}-\d{2}-\d{2}$/.test(toDate)) {
      whereSql += ` AND a.created_at <= CONCAT(?, ' 23:59:59')`;
      params.push(toDate);
    }

    if (securityOnly) {
      whereSql += ` AND (LOWER(a.action) LIKE '%failed sign-in%' OR LOWER(a.action) LIKE '%blocked sign-in%' OR LOWER(a.action) LIKE '%override publish%' OR LOWER(a.action) LIKE '%permission%' OR LOWER(a.action) LIKE '%password%' OR LOWER(a.action) LIKE '%reassign%')`;
    }

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN roles r ON u.role_id = r.id
       ${whereSql}`,
      params,
    );

    const [rows] = await pool.execute(
      `SELECT a.*, u.full_name AS actor_name, r.role_name AS actor_role
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN roles r ON u.role_id = r.id
       ${whereSql}
       ORDER BY a.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)],
    );

    return res.json({
      success: true,
      data: rows,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load audit logs.", error);
  }
}

module.exports = {
  getAuditLogs,
};
