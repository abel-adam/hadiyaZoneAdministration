const { pool } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { AppError } = require("../middleware/error.middleware");
const { parsePositiveInt } = require("../utils/validators");

/**
 * SLA Auto-Escalation & Woreda Scorecard Service (`slaEscalation.service.js`)
 * Scheduled clock syncs overdue service requests (default 48h target) & citizen feedback (72h SLA)
 * into `sla_escalation_events` and records run telemetry inside `sla_job_runs`.
 * Scorecard reads stay strictly side-effect-free.
 */
async function syncSlaEscalations() {
  let jobRunId = null;
  try {
    const [runIns] = await pool.execute(
      `INSERT INTO sla_job_runs (started_at, status) VALUES (NOW(), 'RUNNING')`,
    );
    jobRunId = runIns.insertId;
  } catch {
    jobRunId = null;
  }

  try {
    // 1. Auto-escalate overdue citizen service requests (Level 1: > 0h overdue, Level 2: > 48h overdue)
    const [overdueRequests] = await pool.execute(
      `SELECT sr.id, sr.reference_code, sr.department_id, sr.woreda_id, sr.sla_due_at,
              GREATEST(1, TIMESTAMPDIFF(HOUR, sr.sla_due_at, NOW())) AS hours_overdue
       FROM service_requests sr
       WHERE sr.status IN ('SUBMITTED', 'UNDER_VERIFICATION', 'ACTION_REQUIRED')
         AND sr.sla_due_at IS NOT NULL
         AND sr.sla_due_at < NOW()`,
    );

    for (const sr of overdueRequests) {
      const level = Number(sr.hours_overdue) >= 48 ? 2 : 1;
      await pool.execute(
        `INSERT INTO sla_escalation_events
           (entity_type, entity_id, reference_code, department_id, woreda_id, escalation_level, hours_overdue, reason, status)
         VALUES ('SERVICE_REQUEST', ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
         ON DUPLICATE KEY UPDATE
           hours_overdue = GREATEST(hours_overdue, VALUES(hours_overdue)),
           reason = VALUES(reason)`,
        [
          sr.id,
          sr.reference_code,
          sr.department_id,
          sr.woreda_id,
          level,
          sr.hours_overdue,
          `E-Service SLA target exceeded by ${sr.hours_overdue}h (Escalation Tier ${level})`,
        ],
      );
      await pool.execute(
        `UPDATE service_requests
         SET escalated_at = COALESCE(escalated_at, NOW()),
             escalation_level = GREATEST(escalation_level, ?)
         WHERE id = ?`,
        [level, sr.id],
      );
    }

    // 2. Auto-escalate overdue citizen feedback / complaints
    const [overdueFeedback] = await pool.execute(
      `SELECT f.id, f.reference_code, f.target_department_id, f.woreda_id, f.sla_due_at,
              GREATEST(1, TIMESTAMPDIFF(HOUR, f.sla_due_at, NOW())) AS hours_overdue
       FROM feedback f
       WHERE f.status IN ('NEW', 'UNDER_REVIEW')
         AND f.sla_due_at IS NOT NULL
         AND f.sla_due_at < NOW()`,
    );

    for (const fb of overdueFeedback) {
      const level = Number(fb.hours_overdue) >= 48 ? 2 : 1;
      await pool.execute(
        `INSERT INTO sla_escalation_events
           (entity_type, entity_id, reference_code, department_id, woreda_id, escalation_level, hours_overdue, reason, status)
         VALUES ('FEEDBACK', ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')
         ON DUPLICATE KEY UPDATE
           hours_overdue = GREATEST(hours_overdue, VALUES(hours_overdue)),
           reason = VALUES(reason)`,
        [
          fb.id,
          fb.reference_code,
          fb.target_department_id,
          fb.woreda_id,
          level,
          fb.hours_overdue,
          `Citizen complaint/feedback 72h SLA exceeded by ${fb.hours_overdue}h (Escalation Tier ${level})`,
        ],
      );
      await pool.execute(
        `UPDATE feedback
         SET escalated_at = COALESCE(escalated_at, NOW()),
             escalation_level = GREATEST(escalation_level, ?)
         WHERE id = ?`,
        [level, fb.id],
      );
    }

    // 3. Auto-resolve escalation tickets whose source case has been completed/closed
    const [srResolvedRes] = await pool.execute(
      `UPDATE sla_escalation_events e
       INNER JOIN service_requests sr ON e.entity_type = 'SERVICE_REQUEST' AND e.entity_id = sr.id
       SET e.status = 'RESOLVED'
       WHERE e.status <> 'RESOLVED'
         AND sr.status IN ('APPROVED', 'READY_FOR_PICKUP', 'COMPLETED', 'REJECTED')`,
    );

    const [fbResolvedRes] = await pool.execute(
      `UPDATE sla_escalation_events e
       INNER JOIN feedback f ON e.entity_type = 'FEEDBACK' AND e.entity_id = f.id
       SET e.status = 'RESOLVED'
       WHERE e.status <> 'RESOLVED'
         AND f.status IN ('RESPONDED', 'CLOSED')`,
    );

    const resolvedCount =
      Number(srResolvedRes?.affectedRows || 0) + Number(fbResolvedRes?.affectedRows || 0);

    if (jobRunId) {
      await pool.execute(
        `UPDATE sla_job_runs
         SET finished_at = NOW(),
             status = 'SUCCEEDED',
             escalated_service_requests = ?,
             escalated_feedback = ?,
             resolved_escalations = ?
         WHERE id = ?`,
        [overdueRequests.length, overdueFeedback.length, resolvedCount, jobRunId],
      );
    }

    return {
      jobRunId,
      escalatedServiceRequests: overdueRequests.length,
      escalatedFeedback: overdueFeedback.length,
      resolvedEscalations: resolvedCount,
    };
  } catch (err) {
    if (jobRunId) {
      await pool
        .execute(
          `UPDATE sla_job_runs
           SET finished_at = NOW(), status = 'FAILED', error_message = ?
           WHERE id = ?`,
          [String(err.message || "SLA sync error").slice(0, 500), jobRunId],
        )
        .catch(() => {});
    }
    throw err;
  }
}

async function getLatestSlaRunStatus() {
  try {
    const [rows] = await pool.execute(
      `SELECT id, started_at, finished_at, status,
              escalated_service_requests, escalated_feedback, resolved_escalations, error_message
       FROM sla_job_runs
       ORDER BY id DESC
       LIMIT 1`,
    );
    if (rows.length === 0) {
      return {
        status: "NEVER_RUN",
        isStalled: true,
        startedAt: null,
        finishedAt: null,
      };
    }
    const row = rows[0];
    const ageMs = Date.now() - new Date(row.started_at).getTime();
    const isStalled =
      row.status === "FAILED" ||
      (row.status === "RUNNING" && ageMs > 10 * 60 * 1000) ||
      ageMs > 20 * 60 * 1000;

    return {
      id: row.id,
      status: row.status,
      isStalled,
      startedAt: row.started_at,
      finishedAt: row.finished_at,
      escalatedServiceRequests: Number(row.escalated_service_requests || 0),
      escalatedFeedback: Number(row.escalated_feedback || 0),
      resolvedEscalations: Number(row.resolved_escalations || 0),
      errorMessage: row.error_message || null,
    };
  } catch {
    return null;
  }
}

async function getWoredaSlaScorecard({ departmentId = null } = {}) {
  const srDeptClause = departmentId ? "AND sr.department_id = ?" : "";
  const fbDeptClause = departmentId ? "AND f.target_department_id = ?" : "";
  const escDeptClause = departmentId ? "AND e.department_id = ?" : "";
  const deptParams = departmentId ? [departmentId] : [];

  const [woredaRows] = await pool.execute(
    `SELECT w.id, w.name, w.woreda_type, w.capital_town,
            COALESCE(sr_agg.sr_total, 0) AS sr_total,
            COALESCE(sr_agg.sr_resolved, 0) AS sr_resolved,
            COALESCE(sr_agg.sr_on_time, 0) AS sr_on_time,
            COALESCE(sr_agg.sr_overdue, 0) AS sr_overdue,
            sr_agg.sr_avg_hours,
            COALESCE(fb_agg.fb_total, 0) AS fb_total,
            COALESCE(fb_agg.fb_resolved, 0) AS fb_resolved,
            COALESCE(fb_agg.fb_on_time, 0) AS fb_on_time,
            COALESCE(fb_agg.fb_overdue, 0) AS fb_overdue,
            fb_agg.fb_avg_hours
     FROM woredas w
     LEFT JOIN (
       SELECT sr.woreda_id,
              COUNT(*) AS sr_total,
              SUM(CASE WHEN sr.status IN ('APPROVED','READY_FOR_PICKUP','COMPLETED','REJECTED') THEN 1 ELSE 0 END) AS sr_resolved,
              SUM(CASE WHEN sr.status IN ('APPROVED','READY_FOR_PICKUP','COMPLETED','REJECTED')
                            AND (sr.sla_due_at IS NULL OR COALESCE(sr.resolved_at, sr.updated_at) <= sr.sla_due_at) THEN 1 ELSE 0 END) AS sr_on_time,
              SUM(CASE WHEN sr.status IN ('SUBMITTED','UNDER_VERIFICATION','ACTION_REQUIRED')
                            AND sr.sla_due_at IS NOT NULL AND sr.sla_due_at < NOW() THEN 1 ELSE 0 END) AS sr_overdue,
              AVG(CASE WHEN sr.status IN ('APPROVED','READY_FOR_PICKUP','COMPLETED','REJECTED')
                       THEN TIMESTAMPDIFF(HOUR, sr.submitted_at, COALESCE(sr.resolved_at, sr.updated_at)) END) AS sr_avg_hours
       FROM service_requests sr
       WHERE sr.woreda_id IS NOT NULL ${srDeptClause}
       GROUP BY sr.woreda_id
     ) sr_agg ON w.id = sr_agg.woreda_id
     LEFT JOIN (
       SELECT f.woreda_id,
              COUNT(*) AS fb_total,
              SUM(CASE WHEN f.status IN ('RESPONDED','CLOSED') THEN 1 ELSE 0 END) AS fb_resolved,
              SUM(CASE WHEN f.status IN ('RESPONDED','CLOSED')
                            AND (f.sla_due_at IS NULL OR COALESCE(f.responded_at, f.created_at) <= f.sla_due_at) THEN 1 ELSE 0 END) AS fb_on_time,
              SUM(CASE WHEN f.status IN ('NEW','UNDER_REVIEW')
                            AND f.sla_due_at IS NOT NULL AND f.sla_due_at < NOW() THEN 1 ELSE 0 END) AS fb_overdue,
              AVG(CASE WHEN f.status IN ('RESPONDED','CLOSED')
                       THEN TIMESTAMPDIFF(HOUR, f.created_at, COALESCE(f.responded_at, NOW())) END) AS fb_avg_hours
       FROM feedback f
       WHERE f.woreda_id IS NOT NULL ${fbDeptClause}
       GROUP BY f.woreda_id
     ) fb_agg ON w.id = fb_agg.woreda_id
     WHERE w.is_active = 1
     ORDER BY w.name ASC`,
    [...deptParams, ...deptParams],
  );

  const woredaScores = woredaRows.map((r) => {
    const totalTickets = Number(r.sr_total || 0) + Number(r.fb_total || 0);
    const resolvedTickets = Number(r.sr_resolved || 0) + Number(r.fb_resolved || 0);
    const onTimeResolved = Number(r.sr_on_time || 0) + Number(r.fb_on_time || 0);
    const activeOverdue = Number(r.sr_overdue || 0) + Number(r.fb_overdue || 0);

    const denominator = resolvedTickets + activeOverdue;
    const onTimeRate =
      denominator > 0 ? Math.round((onTimeResolved / denominator) * 100) : 100;
    const resolutionRate =
      totalTickets > 0 ? Math.round((resolvedTickets / totalTickets) * 100) : 100;

    const avgHoursCandidates = [r.sr_avg_hours, r.fb_avg_hours]
      .filter((v) => v !== null && v !== undefined)
      .map(Number);
    const avgResolutionHours = avgHoursCandidates.length
      ? Number(
          (
            avgHoursCandidates.reduce((a, b) => a + b, 0) /
            avgHoursCandidates.length
          ).toFixed(1),
        )
      : null;

    let tier = "NO_CASES";
    if (totalTickets > 0) {
      if (activeOverdue > 0 && onTimeRate < 65) tier = "ESCALATED";
      else if (onTimeRate >= 85) tier = "EXEMPLARY";
      else if (onTimeRate >= 65) tier = "ON_TRACK";
      else tier = "AT_RISK";
    }

    return {
      woredaId: r.id,
      name: r.name,
      woredaType: r.woreda_type,
      capitalTown: r.capital_town,
      totalTickets,
      resolvedTickets,
      onTimeResolved,
      activeOverdue,
      onTimeRate,
      resolutionRate,
      avgResolutionHours,
      tier,
    };
  });

  const [escalations] = await pool.execute(
    `SELECT e.*, d.office_name AS department_name, w.name AS woreda_name,
            u.full_name AS acknowledged_by_name
     FROM sla_escalation_events e
     LEFT JOIN departments d ON e.department_id = d.id
     LEFT JOIN woredas w ON e.woreda_id = w.id
     LEFT JOIN users u ON e.acknowledged_by = u.id
     WHERE e.status IN ('ACTIVE', 'ACKNOWLEDGED') ${escDeptClause}
     ORDER BY FIELD(e.status, 'ACTIVE', 'ACKNOWLEDGED'), e.escalation_level DESC, e.hours_overdue DESC
     LIMIT 30`,
    deptParams,
  );

  const lastSyncRun = await getLatestSlaRunStatus();

  const totalEscalated = escalations.length;
  const activeCount = escalations.filter((e) => e.status === "ACTIVE").length;
  const woredasWithCases = woredaScores.filter((w) => w.totalTickets > 0);
  const zoneSlaCompliance = woredasWithCases.length
    ? Math.round(
        woredasWithCases.reduce((acc, w) => acc + w.onTimeRate, 0) /
          woredasWithCases.length,
      )
    : 100;

  return {
    summary: {
      zoneSlaCompliance,
      activeEscalationsCount: activeCount,
      totalOpenEscalations: totalEscalated,
      breachingWoredasCount: woredaScores.filter((w) => w.activeOverdue > 0).length,
      lastSyncRun,
    },
    lastSyncRun,
    woredaScores,
    escalations,
  };
}

async function acknowledgeEscalation(escalationId, user, req) {
  const id = parsePositiveInt(escalationId);
  if (!id) throw new AppError("Invalid escalation event ID.", 400);

  const [rows] = await pool.execute(
    `SELECT * FROM sla_escalation_events WHERE id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Escalation event not found.", 404);

  const esc = rows[0];
  if (
    user.role === "DEPARTMENT_OFFICER" &&
    Number(esc.department_id) !== Number(user.departmentId)
  ) {
    throw new AppError("Access denied: escalation belongs to another office.", 403);
  }

  await pool.execute(
    `UPDATE sla_escalation_events
     SET status = 'ACKNOWLEDGED', acknowledged_by = ?, acknowledged_at = NOW()
     WHERE id = ? AND status = 'ACTIVE'`,
    [user.id, id],
  );

  await logAudit({
    userId: user.id,
    action: `Acknowledged SLA Escalation (${esc.reference_code})`,
    targetType: "SLA_ESCALATION",
    targetId: id,
    targetTitle: esc.reference_code,
    req,
  });

  return { id, status: "ACKNOWLEDGED" };
}

module.exports = {
  syncSlaEscalations,
  getLatestSlaRunStatus,
  getWoredaSlaScorecard,
  acknowledgeEscalation,
};
