const { pool, withTransaction } = require("../../config/db");
const { logAudit } = require("../../utils/auditLogger");
const { queueStatusNotification } = require("../../services/notification.service");
const {
  FEEDBACK_TRANSITIONS,
  assertValidTransition,
} = require("../../utils/stateMachines");
const {
  ALLOWED_FEEDBACK_STATUSES,
  escapeSqlLike,
  parsePositiveInt,
  parsePagination,
  sendServerError,
} = require("../../utils/validators");

async function getFeedbackList(req, res) {
  try {
    const { status, overdueOnly, departmentId, search } = req.query;
    const { page, limit, offset } = parsePagination(req.query, 50, 200);
    const isOfficer = req.user.role === "DEPARTMENT_OFFICER";

    if (isOfficer && !req.user.departmentId) {
      return res.json({
        success: true,
        data: [],
        meta: { total: 0, page, limit, totalPages: 1 },
      });
    }

    let whereSql = ` WHERE 1 = 1`;
    const params = [];

    if (isOfficer) {
      whereSql += ` AND f.target_department_id = ?`;
      params.push(req.user.departmentId);
    } else if (departmentId && departmentId !== "ALL") {
      if (departmentId === "GENERAL") {
        whereSql += ` AND f.target_department_id IS NULL`;
      } else {
        const parsedDept = parsePositiveInt(departmentId);
        if (parsedDept) {
          whereSql += ` AND f.target_department_id = ?`;
          params.push(parsedDept);
        }
      }
    }

    if (status && status !== "All" && status !== "ALL") {
      if (!ALLOWED_FEEDBACK_STATUSES.has(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid feedback status filter.",
        });
      }
      whereSql += ` AND f.status = ?`;
      params.push(status);
    }

    if (overdueOnly === "true") {
      whereSql += ` AND f.status IN ('NEW', 'UNDER_REVIEW') AND f.sla_due_at IS NOT NULL AND f.sla_due_at < NOW()`;
    }

    if (typeof search === "string" && search.trim()) {
      const term = `%${escapeSqlLike(search.trim())}%`;
      whereSql += ` AND (f.reference_code LIKE ? ESCAPE '\\\\' OR f.subject LIKE ? ESCAPE '\\\\' OR f.message LIKE ? ESCAPE '\\\\' OR COALESCE(d.office_name, '') LIKE ? ESCAPE '\\\\')`;
      params.push(term, term, term, term);
    }

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM feedback f
       LEFT JOIN departments d ON f.target_department_id = d.id
       ${whereSql}`,
      params,
    );

    const [rows] = await pool.execute(
      `SELECT f.*, d.office_name,
              CASE
                WHEN f.status IN ('NEW', 'UNDER_REVIEW')
                     AND f.sla_due_at IS NOT NULL
                     AND f.sla_due_at < NOW()
                THEN 1 ELSE 0
              END AS is_overdue
       FROM feedback f
       LEFT JOIN departments d ON f.target_department_id = d.id
       ${whereSql}
       ORDER BY is_overdue DESC, f.created_at DESC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)],
    );

    const canHandleFeedback = (req.user.permissions || []).some(
      (p) => p === "manage_feedback" || p === "respond_feedback",
    );

    let enriched = rows;
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const placeholders = ids.map(() => "?").join(",");
      const [respRows] = await pool.execute(
        `SELECT fr.*, COALESCE(u.full_name, 'Former Administrator') AS responder_name,
                COALESCE(r.role_name, 'FORMER_STAFF') AS responder_role
         FROM feedback_responses fr
         LEFT JOIN users u ON fr.responder_id = u.id
         LEFT JOIN roles r ON u.role_id = r.id
         WHERE fr.feedback_id IN (${placeholders})
         ${canHandleFeedback ? "" : "AND fr.is_public = TRUE"}
         ORDER BY fr.created_at ASC`,
        ids,
      );
      enriched = rows.map((row) => {
        const mappedResponses = respRows.filter(
          (r) => Number(r.feedback_id) === Number(row.id),
        );
        if (!canHandleFeedback) {
          return {
            ...row,
            citizen_contact: "Protected (Department Desk Only)",
            citizen_name: null,
            citizen_phone: null,
            citizen_email: null,
            message: row.is_anonymous
              ? "[Confidential anonymous report — full message restricted to assigned Department Officer]"
              : row.message,
            triageOnly: true,
            is_overdue: Boolean(row.is_overdue),
            responses: mappedResponses,
          };
        }
        return {
          ...row,
          triageOnly: false,
          is_overdue: Boolean(row.is_overdue),
          responses: mappedResponses,
        };
      });
    }

    return res.json({
      success: true,
      data: enriched,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
        triageOnly: !canHandleFeedback,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load feedback.", error);
  }
}

async function updateFeedbackStatus(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid feedback ID." });
    }

    const { status } = req.body;
    if (!ALLOWED_FEEDBACK_STATUSES.has(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be NEW, UNDER_REVIEW, RESPONDED, or CLOSED.",
      });
    }

    const [existing] = await pool.execute(
      `SELECT id, target_department_id, reference_code, status, is_anonymous, citizen_phone, citizen_email
       FROM feedback WHERE id = ? LIMIT 1`,
      [id],
    );
    if (existing.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Feedback record not found." });
    }

    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(existing[0].target_department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: this inquiry is assigned to another department.",
      });
    }

    try {
      assertValidTransition(FEEDBACK_TRANSITIONS, existing[0].status, status, "feedback");
    } catch (transErr) {
      return res.status(409).json({ success: false, message: transErr.message });
    }

    await pool.execute(
      `UPDATE feedback
       SET status = ?,
           responded_at = CASE WHEN ? IN ('RESPONDED', 'CLOSED') THEN COALESCE(responded_at, NOW()) ELSE responded_at END
       WHERE id = ?`,
      [status, status, id],
    );

    if (!existing[0].is_anonymous && (existing[0].citizen_phone || existing[0].citizen_email)) {
      await queueStatusNotification(pool, {
        referenceCode: existing[0].reference_code,
        entityType: "FEEDBACK",
        status,
        phone: existing[0].citizen_phone,
        email: existing[0].citizen_email,
      });
    }

    await logAudit({
      userId: req.user.id,
      action: `Updated Feedback Status to ${status}`,
      targetType: "FEEDBACK",
      targetId: id,
      targetTitle: existing[0].reference_code,
      req,
    });

    return res.json({ success: true, message: "Feedback status updated." });
  } catch (error) {
    return sendServerError(res, "Failed to update feedback.", error);
  }
}

async function postFeedbackResponse(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid feedback ID." });
    }

    const { responseText, isPublic = true, nextStatus } = req.body;
    const cleanText =
      typeof responseText === "string" ? responseText.trim() : "";
    if (!cleanText || cleanText.length > 4000) {
      return res.status(400).json({
        success: false,
        message: "Response text is required (max 4000 characters).",
      });
    }

    const [existing] = await pool.execute(
      `SELECT id, target_department_id, reference_code, status, is_anonymous, citizen_phone, citizen_email
       FROM feedback WHERE id = ? LIMIT 1`,
      [id],
    );
    if (existing.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Feedback record not found." });
    }

    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(existing[0].target_department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: you may only respond to inquiries assigned to your department.",
      });
    }

    const resolvedStatus =
      nextStatus && ALLOWED_FEEDBACK_STATUSES.has(nextStatus)
        ? nextStatus
        : "RESPONDED";

    const responseId = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        `INSERT INTO feedback_responses (feedback_id, responder_id, response_text, is_public)
         VALUES (?, ?, ?, ?)`,
        [id, req.user.id, cleanText, isPublic ? 1 : 0],
      );

      await conn.execute(
        `UPDATE feedback
         SET status = ?,
             responded_at = COALESCE(responded_at, NOW())
         WHERE id = ?`,
        [resolvedStatus, id],
      );

      if (!existing[0].is_anonymous && (existing[0].citizen_phone || existing[0].citizen_email)) {
        await queueStatusNotification(conn, {
          referenceCode: existing[0].reference_code,
          entityType: "FEEDBACK",
          status: resolvedStatus,
          phone: existing[0].citizen_phone,
          email: existing[0].citizen_email,
        });
      }

      return ins.insertId;
    });

    await logAudit({
      userId: req.user.id,
      action: `Posted Official Feedback Response (${resolvedStatus})`,
      targetType: "FEEDBACK",
      targetId: id,
      targetTitle: existing[0].reference_code,
      details: { responseId, isPublic: Boolean(isPublic) },
      req,
    });

    return res.status(201).json({
      success: true,
      message: "Official response saved and ticket updated.",
      data: { id: responseId, status: resolvedStatus },
    });
  } catch (error) {
    return sendServerError(res, "Failed to post official response.", error);
  }
}

async function reassignFeedbackDepartment(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid feedback ID." });
    }

    const { departmentId } = req.body;
    let nextDeptId = null;
    let nextDeptName = "General Zone Administration";

    if (departmentId !== null && departmentId !== "" && departmentId !== undefined) {
      const parsedDept = parsePositiveInt(departmentId);
      if (!parsedDept) {
        return res.status(400).json({ success: false, message: "Invalid department ID." });
      }
      const [deptRows] = await pool.execute(
        `SELECT id, office_name FROM departments WHERE id = ? AND status = 'ACTIVE' LIMIT 1`,
        [parsedDept],
      );
      if (deptRows.length === 0) {
        return res.status(404).json({ success: false, message: "Target department not found or inactive." });
      }
      nextDeptId = parsedDept;
      nextDeptName = deptRows[0].office_name;
    }

    const [existing] = await pool.execute(
      `SELECT id, reference_code FROM feedback WHERE id = ? LIMIT 1`,
      [id],
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Feedback ticket not found." });
    }

    await pool.execute(
      `UPDATE feedback SET target_department_id = ? WHERE id = ?`,
      [nextDeptId, id],
    );

    await logAudit({
      userId: req.user.id,
      action: `Reassigned Citizen Feedback to ${nextDeptName}`,
      targetType: "FEEDBACK",
      targetId: id,
      targetTitle: existing[0].reference_code,
      details: { departmentId: nextDeptId, departmentName: nextDeptName },
      req,
    });

    return res.json({
      success: true,
      message: `Ticket ${existing[0].reference_code} reassigned to ${nextDeptName}.`,
      data: { id, departmentId: nextDeptId, departmentName: nextDeptName },
    });
  } catch (error) {
    return sendServerError(res, "Failed to reassign feedback ticket.", error);
  }
}

module.exports = {
  getFeedbackList,
  updateFeedbackStatus,
  postFeedbackResponse,
  reassignFeedbackDepartment,
};
