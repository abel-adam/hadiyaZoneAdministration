const { pool, withTransaction } = require("../../config/db");
const { logAudit } = require("../../utils/auditLogger");
const { syncDocumentVaultForContent } = require("../../services/content.service");
const {
  ALLOWED_REVIEW_DECISIONS,
  parsePositiveInt,
  sendServerError,
} = require("../../utils/validators");

async function countSameOfficeCommPeers(userId) {
  const [[row]] = await pool.execute(
    `SELECT COUNT(*) AS cnt
     FROM users u
     INNER JOIN roles r ON u.role_id = r.id
     WHERE u.status = 'ACTIVE'
       AND u.id <> ?
       AND r.role_name = 'COMMUNICATION_OFFICER'`,
    [userId],
  );
  return Number(row?.cnt || 0);
}

async function getContentReviews(req, res) {
  try {
    const contentId = req.params.contentId
      ? parsePositiveInt(req.params.contentId)
      : null;

    if (req.params.contentId && !contentId) {
      return res.status(400).json({ success: false, message: "Invalid content ID." });
    }

    let sql = `
      SELECT cr.id, cr.content_id, cr.reviewer_id, cr.decision, cr.comment, cr.reviewed_at,
             COALESCE(u.full_name, 'Former Administrator') AS reviewer_name,
             COALESCE(r.role_name, 'FORMER_STAFF') AS reviewer_role,
             c.title AS content_title, c.content_type, c.status AS current_status
      FROM content_reviews cr
      LEFT JOIN users u ON cr.reviewer_id = u.id
      LEFT JOIN roles r ON u.role_id = r.id
      INNER JOIN contents c ON cr.content_id = c.id
    `;
    const params = [];

    if (contentId) {
      sql += ` WHERE cr.content_id = ?`;
      params.push(contentId);
    }

    sql += ` ORDER BY cr.reviewed_at DESC LIMIT 200`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load review history.", error);
  }
}

async function submitReviewDecision(req, res) {
  try {
    const contentId = parsePositiveInt(req.params.contentId);
    if (!contentId) {
      return res.status(400).json({ success: false, message: "Invalid content ID." });
    }

    const { decision, comment } = req.body;

    if (!ALLOWED_REVIEW_DECISIONS.has(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be APPROVED, RETURNED, or REJECTED.",
      });
    }

    if (
      (decision === "RETURNED" || decision === "REJECTED") &&
      (!comment || typeof comment !== "string" || !comment.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: `A mandatory review comment is required when marking content as ${decision}.`,
      });
    }

    const [rows] = await pool.execute(
      `SELECT * FROM contents WHERE id = ? LIMIT 1`,
      [contentId],
    );
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Submission not found." });
    }

    const content = rows[0];

    if (content.status !== "PENDING_REVIEW") {
      return res.status(400).json({
        success: false,
        message: `Only submissions in PENDING_REVIEW can be reviewed (current status: ${content.status}).`,
      });
    }

    let singleOfficerSignOff = false;
    if (Number(content.created_by) === Number(req.user.id)) {
      const peerCount = await countSameOfficeCommPeers(
        req.user.id,
        req.user.departmentId,
      );
      if (peerCount > 0 && decision !== "RETURNED") {
        return res.status(403).json({
          success: false,
          message:
            "Accountability Rule: A colleague in your Communication office must approve or reject this submission. You may withdraw it via Return for Correction.",
        });
      }
      singleOfficerSignOff = true;
    }

    const newStatus =
      decision === "APPROVED"
        ? "PUBLISHED"
        : decision === "RETURNED"
          ? "RETURNED"
          : "REJECTED";

    const finalComment =
      (typeof comment === "string" && comment.trim()) ||
      (singleOfficerSignOff && decision === "APPROVED"
        ? "Single-officer Communication office sign-off and publication."
        : "Verified and approved for publication.");

    await withTransaction(async (conn) => {
      await conn.execute(
        `INSERT INTO content_reviews (content_id, reviewer_id, decision, comment)
         VALUES (?, ?, ?, ?)`,
        [content.id, req.user.id, decision, finalComment],
      );

      await conn.execute(
        `UPDATE contents
         SET status = ?,
             published_by = CASE WHEN ? = 'PUBLISHED' THEN ? ELSE published_by END,
             published_at = CASE WHEN ? = 'PUBLISHED' THEN NOW() ELSE published_at END
         WHERE id = ?`,
        [newStatus, newStatus, req.user.id, newStatus, content.id],
      );

      if (newStatus === "PUBLISHED") {
        await syncDocumentVaultForContent(conn, content.id);
      }
    });

    await logAudit({
      userId: req.user.id,
      action: `Review Decision: ${decision} (${newStatus})`,
      targetType: content.content_type,
      targetId: content.id,
      targetTitle: content.title,
      details: { comment: finalComment, singleOfficerSignOff },
      req,
    });

    return res.json({
      success: true,
      message: `Content marked as ${newStatus}.`,
      status: newStatus,
    });
  } catch (error) {
    return sendServerError(res, "Review decision failed.", error);
  }
}

module.exports = {
  getContentReviews,
  submitReviewDecision,
};
