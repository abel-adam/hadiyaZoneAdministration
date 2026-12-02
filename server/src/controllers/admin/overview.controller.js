const { pool } = require("../../config/db");
const { sendServerError } = require("../../utils/validators");
const { getWoredaSlaScorecard } = require("../../services/slaEscalation.service");

/**
 * GET /api/admin/overview-stats
 * Authoritative SQL-aggregated dashboard telemetry & upcoming schedule feed,
 * scoped to the signed-in administrator's role and departmentId.
 */
async function getAdminOverviewStats(req, res) {
  try {
    const role = req.user.role;
    const deptId = req.user.departmentId || null;
    const isSuperAdmin = role === "SUPER_ADMIN";
    const isCommOfficer = role === "COMMUNICATION_OFFICER";
    const isOfficer = role === "DEPARTMENT_OFFICER";

    // 1. Content stats (CMS & executive oversight)
    let contentStats = {
      total: 0,
      published: 0,
      pendingReview: 0,
      pendingTotal: 0,
      draft: 0,
      myDrafts: 0,
      returned: 0,
      myReturned: 0,
      rejected: 0,
      byType: {},
      byOffice: [],
      editorialAnalytics: null,
    };
    if (isSuperAdmin || isCommOfficer) {
      const cWhere = "WHERE 1=1";
      const cParams = [];

      let peerCount = 0;
      if (isCommOfficer) {
        const [[peerRow]] = await pool.execute(
          `SELECT COUNT(*) AS cnt
           FROM users u
           INNER JOIN roles r ON u.role_id = r.id
           WHERE u.status = 'ACTIVE'
             AND u.id <> ?
             AND r.role_name = 'COMMUNICATION_OFFICER'`,
          [req.user.id],
        );
        peerCount = Number(peerRow?.cnt || 0);
      }

      const [[cAgg]] = await pool.execute(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN c.status = 'PUBLISHED' THEN 1 ELSE 0 END) AS published,
           SUM(CASE WHEN c.status = 'PENDING_REVIEW' AND (? = 1 OR ? = 0 OR c.created_by IS NULL OR c.created_by <> ?) THEN 1 ELSE 0 END) AS pendingReview,
           SUM(CASE WHEN c.status = 'PENDING_REVIEW' THEN 1 ELSE 0 END) AS pendingTotal,
           SUM(CASE WHEN c.status = 'DRAFT' THEN 1 ELSE 0 END) AS draft,
           SUM(CASE WHEN c.status = 'DRAFT' AND c.created_by = ? THEN 1 ELSE 0 END) AS myDrafts,
           SUM(CASE WHEN c.status = 'RETURNED' AND (? = 1 OR c.created_by = ?) THEN 1 ELSE 0 END) AS returned,
           SUM(CASE WHEN c.status = 'RETURNED' AND c.created_by = ? THEN 1 ELSE 0 END) AS myReturned,
           SUM(CASE WHEN c.status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected
         FROM contents c ${cWhere}`,
        [
          isSuperAdmin ? 1 : 0,
          peerCount,
          req.user.id,
          req.user.id,
          isSuperAdmin ? 1 : 0,
          req.user.id,
          req.user.id,
          ...cParams,
        ],
      );

      const [
        [typeRows],
        [officeRows],
        [velocityRows],
        [[editorialAgg]],
        [[reviewAgg]],
        [expiringRows],
      ] = await Promise.all([
        pool.execute(
          `SELECT c.content_type, COUNT(*) AS cnt FROM contents c ${cWhere} GROUP BY c.content_type`,
          cParams,
        ),
        pool.execute(
          `SELECT COALESCE(d.office_name, 'Zone Administration') AS name, COUNT(*) AS count
           FROM contents c
           LEFT JOIN departments d ON c.department_id = d.id
           ${cWhere}
           GROUP BY COALESCE(d.office_name, 'Zone Administration')
           ORDER BY count DESC
           LIMIT 6`,
          cParams,
        ),
        pool.execute(
          `SELECT DATE_FORMAT(c.created_at, '%Y-%m-%d') AS dateStr,
                  c.content_type AS contentType,
                  COUNT(*) AS cnt
           FROM contents c
           ${cWhere}
           GROUP BY DATE_FORMAT(c.created_at, '%Y-%m-%d'), c.content_type
           ORDER BY dateStr ASC`,
          cParams,
        ),
        pool.execute(
          `SELECT
             ROUND(AVG(CASE WHEN c.status = 'PUBLISHED' AND c.submitted_at IS NOT NULL AND c.published_at IS NOT NULL AND c.published_at >= c.submitted_at THEN TIMESTAMPDIFF(HOUR, c.submitted_at, c.published_at) END), 1) AS avgTurnaroundHours,
             SUM(CASE WHEN c.status = 'PUBLISHED' THEN 1 ELSE 0 END) AS publishedTotal,
             SUM(CASE WHEN c.status = 'PUBLISHED' AND EXISTS (SELECT 1 FROM content_translations ct WHERE ct.content_id = c.id AND ct.lang_code = 'am' AND NULLIF(TRIM(ct.title), '') IS NOT NULL) THEN 1 ELSE 0 END) AS amTranslatedCount,
             SUM(CASE WHEN c.status = 'PUBLISHED' AND EXISTS (SELECT 1 FROM content_translations ct WHERE ct.content_id = c.id AND ct.lang_code = 'hdy' AND NULLIF(TRIM(ct.title), '') IS NOT NULL) THEN 1 ELSE 0 END) AS hdyTranslatedCount
           FROM contents c`,
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS totalReviews,
             SUM(CASE WHEN decision = 'APPROVED' THEN 1 ELSE 0 END) AS approvedCount,
             SUM(CASE WHEN decision = 'RETURNED' THEN 1 ELSE 0 END) AS returnedCount,
             SUM(CASE WHEN decision = 'REJECTED' THEN 1 ELSE 0 END) AS rejectedCount
           FROM content_reviews`,
        ),
        pool.execute(
          `SELECT c.id, c.title, ad.announcement_kind AS announcementKind,
                  ad.bid_reference AS bidReference,
                  COALESCE(ad.bid_closing_at, ad.expires_at) AS deadlineAt
           FROM contents c
           INNER JOIN announcement_details ad ON c.id = ad.content_id
           WHERE c.content_type = 'ANNOUNCEMENT'
             AND c.status = 'PUBLISHED'
             AND COALESCE(ad.bid_closing_at, ad.expires_at) BETWEEN NOW() AND DATE_ADD(NOW(), INTERVAL 7 DAY)
           ORDER BY deadlineAt ASC
           LIMIT 6`,
        ),
      ]);

      const byType = {};
      for (const r of typeRows) {
        byType[r.content_type] = Number(r.cnt);
      }

      const pubTotal = Number(editorialAgg?.publishedTotal || 0);
      const totalReviews = Number(reviewAgg?.totalReviews || 0);
      const approvedCount = Number(reviewAgg?.approvedCount || 0);
      const returnedCount = Number(reviewAgg?.returnedCount || 0);
      const rejectedCount = Number(reviewAgg?.rejectedCount || 0);

      contentStats = {
        total: Number(cAgg?.total || 0),
        published: Number(cAgg?.published || 0),
        pendingReview: Number(cAgg?.pendingReview || 0),
        pendingTotal: Number(cAgg?.pendingTotal || 0),
        draft: Number(cAgg?.draft || 0),
        myDrafts: Number(cAgg?.myDrafts || 0),
        returned: Number(cAgg?.returned || 0),
        myReturned: Number(cAgg?.myReturned || 0),
        rejected: Number(cAgg?.rejected || 0),
        byType,
        byOffice: officeRows.map((r) => ({ name: r.name, count: Number(r.count) })),
        velocitySeries: velocityRows.map((r) => ({
          dateStr: r.dateStr,
          contentType: r.contentType,
          count: Number(r.cnt),
        })),
        editorialAnalytics: {
          avgTurnaroundHours:
            editorialAgg?.avgTurnaroundHours !== null &&
            editorialAgg?.avgTurnaroundHours !== undefined
              ? Number(editorialAgg.avgTurnaroundHours)
              : null,
          publishedTotal: pubTotal,
          amTranslatedCount: Number(editorialAgg?.amTranslatedCount || 0),
          hdyTranslatedCount: Number(editorialAgg?.hdyTranslatedCount || 0),
          totalReviews,
          approvedCount,
          returnedCount,
          rejectedCount,
          approvalRatePercent:
            totalReviews > 0 ? Math.round((approvedCount / totalReviews) * 100) : null,
          expiringSoon: expiringRows.map((r) => ({
            id: r.id,
            title: r.title,
            announcementKind: r.announcementKind,
            bidReference: r.bidReference,
            deadlineAt: r.deadlineAt,
          })),
        },
      };
    }

    // 2. Citizen E-Services, Appointments, Vacancies, Procurement & Feedback (SUPER_ADMIN + DEPARTMENT_OFFICER)
    let operations = {
      serviceRequests: { total: 0, pending: 0, actionRequired: 0, completed: 0, overdueCount: 0, avgResolutionHours: null },
      appointments: { total: 0, active: 0, todayCount: 0 },
      vacancies: { total: 0, openCount: 0, applicationsTotal: 0, unscreenedApps: 0, interviewsScheduled: 0 },
      procurement: { openTenders: 0, bidsTotal: 0, unreviewedBids: 0, awardedBids: 0 },
      feedback: { total: 0, unread: 0, open: 0, overdueSla: 0, responded: 0 },
      users: { total: 0, active: 0, pendingPasswordResets: 0 },
      offices: { total: 0, active: 0 },
      woredas: { total: 0, active: 0 },
      auditLogsCount: 0,
      auditLast24hCount: 0,
      departmentPerformance: [],
      dailyActivity: [],
      upcomingSchedule: [],
    };

    if (isSuperAdmin || isOfficer) {
      const deptFilterSr = isOfficer ? "WHERE sr.department_id = ?" : "WHERE 1=1";
      const deptFilterApt = isOfficer ? "WHERE a.department_id = ?" : "WHERE 1=1";
      const deptFilterVac = isOfficer ? "WHERE v.department_id = ?" : "WHERE 1=1";
      const deptFilterBid = isOfficer ? "WHERE c.department_id = ?" : "WHERE 1=1";
      const deptFilterFb = isOfficer ? "WHERE f.target_department_id = ?" : "WHERE 1=1";
      const deptParams = isOfficer ? (deptId ? [deptId] : [-1]) : [];

      const [
        [[srAgg]],
        [[aptAgg]],
        [[vacAgg]],
        [[vAppAgg]],
        [[tenderAgg]],
        [[bidAgg]],
        [[fbAgg]],
      ] = await Promise.all([
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN sr.status IN ('SUBMITTED', 'UNDER_VERIFICATION') THEN 1 ELSE 0 END) AS pending,
             SUM(CASE WHEN sr.status = 'ACTION_REQUIRED' THEN 1 ELSE 0 END) AS actionRequired,
             SUM(CASE WHEN sr.status IN ('APPROVED', 'READY_FOR_PICKUP', 'COMPLETED') THEN 1 ELSE 0 END) AS completed,
             SUM(CASE WHEN sr.status IN ('SUBMITTED', 'UNDER_VERIFICATION', 'ACTION_REQUIRED') AND sr.sla_due_at IS NOT NULL AND sr.sla_due_at < NOW() THEN 1 ELSE 0 END) AS overdueCount,
             ROUND(AVG(CASE WHEN sr.resolved_at IS NOT NULL AND sr.resolved_at >= sr.submitted_at THEN TIMESTAMPDIFF(HOUR, sr.submitted_at, sr.resolved_at) END), 1) AS avgResolutionHours
           FROM service_requests sr ${deptFilterSr}`,
          deptParams,
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN a.status IN ('BOOKED', 'CHECKED_IN') THEN 1 ELSE 0 END) AS active,
             SUM(CASE WHEN a.appointment_date = CURDATE() AND a.status = 'BOOKED' THEN 1 ELSE 0 END) AS todayCount
           FROM appointments a ${deptFilterApt}`,
          deptParams,
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN v.status = 'OPEN' AND v.deadline_at >= NOW() THEN 1 ELSE 0 END) AS openCount
           FROM vacancies v ${deptFilterVac}`,
          deptParams,
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN va.status IN ('SUBMITTED', 'UNDER_SCREENING') THEN 1 ELSE 0 END) AS unscreenedApps,
             SUM(CASE WHEN va.status = 'INTERVIEW_SCHEDULED' THEN 1 ELSE 0 END) AS interviewsScheduled
           FROM vacancy_applications va
           INNER JOIN vacancies v ON va.vacancy_id = v.id
           ${deptFilterVac}`,
          deptParams,
        ),
        pool.execute(
          `SELECT COUNT(*) AS openTenders
           FROM contents c
           INNER JOIN announcement_details ad ON c.id = ad.content_id
           ${deptFilterBid}
             AND c.content_type = 'ANNOUNCEMENT'
             AND c.status = 'PUBLISHED'
             AND ad.announcement_kind = 'PROCUREMENT_BID'
             AND COALESCE(ad.award_status, 'OPEN') = 'OPEN'
             AND (ad.bid_closing_at IS NULL OR ad.bid_closing_at >= NOW())`,
          deptParams,
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN bs.status IN ('SUBMITTED', 'UNDER_EVALUATION') THEN 1 ELSE 0 END) AS unreviewedBids,
             SUM(CASE WHEN bs.status = 'AWARDED' THEN 1 ELSE 0 END) AS awardedBids
           FROM bid_submissions bs
           INNER JOIN contents c ON bs.announcement_content_id = c.id
           ${deptFilterBid}`,
          deptParams,
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN f.status = 'NEW' THEN 1 ELSE 0 END) AS unread,
             SUM(CASE WHEN f.status IN ('NEW', 'UNDER_REVIEW') THEN 1 ELSE 0 END) AS open,
             SUM(CASE WHEN f.status IN ('NEW', 'UNDER_REVIEW') AND f.sla_due_at IS NOT NULL AND f.sla_due_at < NOW() THEN 1 ELSE 0 END) AS overdueSla,
             SUM(CASE WHEN f.status IN ('RESPONDED', 'CLOSED') THEN 1 ELSE 0 END) AS responded
           FROM feedback f ${deptFilterFb}`,
          deptParams,
        ),
      ]);

      // Build 14-day operational case volume trend for DEPARTMENT_OFFICER & SUPER_ADMIN
      const [srTrend] = await pool.execute(
        `SELECT DATE_FORMAT(sr.submitted_at, '%Y-%m-%d') AS d, COUNT(*) AS cnt
         FROM service_requests sr
         ${deptFilterSr} AND sr.submitted_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
         GROUP BY d`,
        deptParams,
      );
      const [fbTrend] = await pool.execute(
        `SELECT DATE_FORMAT(f.created_at, '%Y-%m-%d') AS d, COUNT(*) AS cnt
         FROM feedback f
         ${deptFilterFb} AND f.created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
         GROUP BY d`,
        deptParams,
      );
      const [aptTrend] = await pool.execute(
        `SELECT DATE_FORMAT(a.created_at, '%Y-%m-%d') AS d, COUNT(*) AS cnt
         FROM appointments a
         ${deptFilterApt} AND a.created_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
         GROUP BY d`,
        deptParams,
      );

      const trendMap = new Map();
      for (const row of [...srTrend, ...fbTrend, ...aptTrend]) {
        trendMap.set(row.d, (trendMap.get(row.d) || 0) + Number(row.cnt));
      }
      const dailyActivity = [];
      for (let i = 13; i >= 0; i--) {
        const dt = new Date();
        dt.setDate(dt.getDate() - i);
        const key = dt.toISOString().slice(0, 10);
        dailyActivity.push({
          date: key,
          label: dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          count: trendMap.get(key) || 0,
        });
      }

      // Unified Schedule Calendar Items (Appointments + Panel Interviews + Tender Deadlines)
      const [schedAppts] = await pool.execute(
        `SELECT a.confirmation_code AS code, a.citizen_name AS title,
                DATE_FORMAT(a.appointment_date, '%Y-%m-%d') AS dateStr,
                a.time_slot AS subLabel, a.status, d.office_name
         FROM appointments a
         INNER JOIN departments d ON a.department_id = d.id
         ${deptFilterApt} AND a.appointment_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
         ORDER BY a.appointment_date ASC, a.time_slot ASC
         LIMIT 60`,
        deptParams,
      );

      const [schedInterviews] = await pool.execute(
        `SELECT va.reference_code AS code,
                CONCAT(va.applicant_name, ' — ', v.title) AS title,
                DATE_FORMAT(va.interview_date, '%Y-%m-%d') AS dateStr,
                DATE_FORMAT(va.interview_date, '%H:%i') AS subLabel,
                va.status, d.office_name
         FROM vacancy_applications va
         INNER JOIN vacancies v ON va.vacancy_id = v.id
         INNER JOIN departments d ON v.department_id = d.id
         ${deptFilterVac} AND va.interview_date IS NOT NULL AND va.interview_date >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
         ORDER BY va.interview_date ASC
         LIMIT 40`,
        deptParams,
      );

      const [schedTenders] = await pool.execute(
        `SELECT COALESCE(ad.bid_reference, c.slug) AS code,
                c.title,
                DATE_FORMAT(ad.bid_closing_at, '%Y-%m-%d') AS dateStr,
                'Tender Closing' AS subLabel,
                COALESCE(ad.award_status, 'OPEN') AS status,
                COALESCE(d.office_name, 'Zone Procurement') AS office_name
         FROM contents c
         INNER JOIN announcement_details ad ON c.id = ad.content_id
         LEFT JOIN departments d ON c.department_id = d.id
         ${deptFilterBid}
           AND c.content_type = 'ANNOUNCEMENT'
           AND ad.announcement_kind = 'PROCUREMENT_BID'
           AND ad.bid_closing_at IS NOT NULL
           AND ad.bid_closing_at >= DATE_SUB(CURDATE(), INTERVAL 7 DAY)
         ORDER BY ad.bid_closing_at ASC
         LIMIT 30`,
        deptParams,
      );

      const upcomingSchedule = [
        ...schedAppts.map((r) => ({ ...r, kind: "APPOINTMENT" })),
        ...schedInterviews.map((r) => ({ ...r, kind: "INTERVIEW" })),
        ...schedTenders.map((r) => ({ ...r, kind: "TENDER_CLOSING" })),
      ].sort((a, b) => String(a.dateStr).localeCompare(String(b.dateStr)));

      operations = {
        ...operations,
        serviceRequests: {
          total: Number(srAgg?.total || 0),
          pending: Number(srAgg?.pending || 0),
          actionRequired: Number(srAgg?.actionRequired || 0),
          completed: Number(srAgg?.completed || 0),
          overdueCount: Number(srAgg?.overdueCount || 0),
          avgResolutionHours:
            srAgg?.avgResolutionHours !== null && srAgg?.avgResolutionHours !== undefined
              ? Number(srAgg.avgResolutionHours)
              : null,
        },
        appointments: {
          total: Number(aptAgg?.total || 0),
          active: Number(aptAgg?.active || 0),
          todayCount: Number(aptAgg?.todayCount || 0),
        },
        vacancies: {
          total: Number(vacAgg?.total || 0),
          openCount: Number(vacAgg?.openCount || 0),
          applicationsTotal: Number(vAppAgg?.total || 0),
          unscreenedApps: Number(vAppAgg?.unscreenedApps || 0),
          interviewsScheduled: Number(vAppAgg?.interviewsScheduled || 0),
        },
        procurement: {
          openTenders: Number(tenderAgg?.openTenders || 0),
          bidsTotal: Number(bidAgg?.total || 0),
          unreviewedBids: Number(bidAgg?.unreviewedBids || 0),
          awardedBids: Number(bidAgg?.awardedBids || 0),
        },
        feedback: {
          total: Number(fbAgg?.total || 0),
          unread: Number(fbAgg?.unread || 0),
          open: Number(fbAgg?.open || 0),
          overdueSla: Number(fbAgg?.overdueSla || 0),
          responded: Number(fbAgg?.responded || 0),
        },
        dailyActivity,
        upcomingSchedule,
      };
    }

    if (isCommOfficer) {
      const [[commAgg]] = await pool.execute(
        `SELECT COUNT(*) AS activeOfficers
         FROM users u
         INNER JOIN roles r ON u.role_id = r.id
         WHERE u.status = 'ACTIVE' AND r.role_name = 'COMMUNICATION_OFFICER'`,
      );
      const activeOfficersCount = Number(commAgg?.activeOfficers || 0);
      operations.commWorkflow = {
        activeOfficersCount,
        singleOfficerMode: activeOfficersCount <= 1,
      };
    }

    if (isSuperAdmin) {
      const [[[uAgg]], [[prAgg]], [[oAgg]], [[auditAgg]], [[wAgg]], [deptPerfRows]] = await Promise.all([
        pool.execute(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active FROM users`,
        ),
        pool.execute(
          `SELECT COUNT(*) AS pendingResets FROM password_reset_requests WHERE status = 'PENDING'`,
        ),
        pool.execute(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active FROM departments`,
        ),
        pool.execute(
          `SELECT COUNT(*) AS total,
                  SUM(CASE WHEN created_at >= DATE_SUB(NOW(), INTERVAL 24 HOUR) THEN 1 ELSE 0 END) AS last24hCount
           FROM audit_logs`,
        ),
        pool.execute(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS active FROM woredas`,
        ),
        pool.execute(
          `SELECT d.id, d.office_name AS officeName,
             (SELECT COUNT(*) FROM service_requests sr WHERE sr.department_id = d.id) AS srTotal,
             (SELECT COUNT(*) FROM service_requests sr WHERE sr.department_id = d.id AND sr.status IN ('SUBMITTED','UNDER_VERIFICATION','ACTION_REQUIRED')) AS srPending,
             (SELECT COUNT(*) FROM service_requests sr WHERE sr.department_id = d.id AND sr.status IN ('SUBMITTED','UNDER_VERIFICATION','ACTION_REQUIRED') AND sr.sla_due_at IS NOT NULL AND sr.sla_due_at < NOW()) AS srOverdue,
             (SELECT COUNT(*) FROM appointments a WHERE a.department_id = d.id AND a.status IN ('BOOKED','CHECKED_IN')) AS aptActive,
             (SELECT COUNT(*) FROM feedback f WHERE f.target_department_id = d.id AND f.status IN ('NEW','UNDER_REVIEW')) AS fbOpen,
             (SELECT COUNT(*) FROM feedback f WHERE f.target_department_id = d.id AND f.status IN ('NEW','UNDER_REVIEW') AND f.sla_due_at IS NOT NULL AND f.sla_due_at < NOW()) AS fbOverdue,
             (SELECT COUNT(*) FROM vacancies v WHERE v.department_id = d.id AND v.status = 'OPEN' AND v.deadline_at >= NOW()) AS vacOpen,
             (SELECT COUNT(*) FROM contents c INNER JOIN announcement_details ad ON c.id = ad.content_id WHERE c.department_id = d.id AND c.content_type = 'ANNOUNCEMENT' AND c.status = 'PUBLISHED' AND ad.announcement_kind = 'PROCUREMENT_BID' AND COALESCE(ad.award_status, 'OPEN') = 'OPEN' AND (ad.bid_closing_at IS NULL OR ad.bid_closing_at >= NOW())) AS openTenders
           FROM departments d
           WHERE d.status = 'ACTIVE'
           ORDER BY srPending DESC, fbOpen DESC, d.office_name ASC
           LIMIT 15`,
        ),
      ]);
      operations.users = {
        total: Number(uAgg?.total || 0),
        active: Number(uAgg?.active || 0),
        pendingPasswordResets: Number(prAgg?.pendingResets || 0),
      };
      operations.offices = {
        total: Number(oAgg?.total || 0),
        active: Number(oAgg?.active || 0),
      };
      operations.woredas = {
        total: Number(wAgg?.total || 0),
        active: Number(wAgg?.active || 0),
      };
      operations.auditLogsCount = Number(auditAgg?.total || 0);
      operations.auditLast24hCount = Number(auditAgg?.last24hCount || 0);
      operations.departmentPerformance = deptPerfRows.map((row) => ({
        id: row.id,
        officeName: row.officeName,
        srTotal: Number(row.srTotal || 0),
        srPending: Number(row.srPending || 0),
        srOverdue: Number(row.srOverdue || 0),
        aptActive: Number(row.aptActive || 0),
        fbOpen: Number(row.fbOpen || 0),
        fbOverdue: Number(row.fbOverdue || 0),
        vacOpen: Number(row.vacOpen || 0),
        openTenders: Number(row.openTenders || 0),
      }));
    }

    let slaScorecard = null;
    if (isSuperAdmin || isOfficer) {
      slaScorecard = await getWoredaSlaScorecard({
        departmentId: isOfficer ? deptId : null,
      });
    }

    return res.json({
      success: true,
      data: {
        role,
        contentStats,
        ...operations,
        slaScorecard,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load executive overview stats.", error);
  }
}

module.exports = {
  getAdminOverviewStats,
};
