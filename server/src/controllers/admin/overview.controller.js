const { pool } = require("../../config/db");
const { sendServerError } = require("../../utils/validators");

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
      draft: 0,
      returned: 0,
      rejected: 0,
      byType: {},
      byOffice: [],
    };
    if (isSuperAdmin || isCommOfficer) {
      const cWhere = "WHERE 1=1";
      const cParams = [];

      const [[cAgg]] = await pool.execute(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN c.status = 'PUBLISHED' THEN 1 ELSE 0 END) AS published,
           SUM(CASE WHEN c.status = 'PENDING_REVIEW' THEN 1 ELSE 0 END) AS pendingReview,
           SUM(CASE WHEN c.status = 'DRAFT' THEN 1 ELSE 0 END) AS draft,
           SUM(CASE WHEN c.status = 'RETURNED' THEN 1 ELSE 0 END) AS returned,
           SUM(CASE WHEN c.status = 'REJECTED' THEN 1 ELSE 0 END) AS rejected
         FROM contents c ${cWhere}`,
        cParams,
      );

      const [typeRows] = await pool.execute(
        `SELECT c.content_type, COUNT(*) AS cnt FROM contents c ${cWhere} GROUP BY c.content_type`,
        cParams,
      );
      const byType = {};
      for (const r of typeRows) {
        byType[r.content_type] = Number(r.cnt);
      }

      const [officeRows] = await pool.execute(
        `SELECT COALESCE(d.office_name, 'Zone Administration') AS name, COUNT(*) AS count
         FROM contents c
         LEFT JOIN departments d ON c.department_id = d.id
         ${cWhere}
         GROUP BY COALESCE(d.office_name, 'Zone Administration')
         ORDER BY count DESC
         LIMIT 6`,
        cParams,
      );

      const [velocityRows] = await pool.execute(
        `SELECT DATE_FORMAT(c.created_at, '%Y-%m-%d') AS dateStr,
                c.content_type AS contentType,
                COUNT(*) AS cnt
         FROM contents c
         ${cWhere}
         GROUP BY DATE_FORMAT(c.created_at, '%Y-%m-%d'), c.content_type
         ORDER BY dateStr ASC`,
        cParams,
      );

      contentStats = {
        total: Number(cAgg?.total || 0),
        published: Number(cAgg?.published || 0),
        pendingReview: Number(cAgg?.pendingReview || 0),
        draft: Number(cAgg?.draft || 0),
        returned: Number(cAgg?.returned || 0),
        rejected: Number(cAgg?.rejected || 0),
        byType,
        byOffice: officeRows.map((r) => ({ name: r.name, count: Number(r.count) })),
        velocitySeries: velocityRows.map((r) => ({
          dateStr: r.dateStr,
          contentType: r.contentType,
          count: Number(r.cnt),
        })),
      };
    }

    // 2. Citizen E-Services, Appointments, Vacancies, Procurement & Feedback (SUPER_ADMIN + DEPARTMENT_OFFICER)
    let operations = {
      serviceRequests: { total: 0, pending: 0, actionRequired: 0, completed: 0 },
      appointments: { total: 0, active: 0, todayCount: 0 },
      vacancies: { total: 0, openCount: 0, applicationsTotal: 0, unscreenedApps: 0, interviewsScheduled: 0 },
      procurement: { openTenders: 0, bidsTotal: 0, unreviewedBids: 0, awardedBids: 0 },
      feedback: { total: 0, unread: 0, open: 0, overdueSla: 0, responded: 0 },
      users: { total: 0, active: 0, pendingPasswordResets: 0 },
      offices: { total: 0, active: 0 },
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
             SUM(CASE WHEN sr.status IN ('APPROVED', 'READY_FOR_PICKUP', 'COMPLETED') THEN 1 ELSE 0 END) AS completed
           FROM service_requests sr ${deptFilterSr}`,
          deptParams,
        ),
        pool.execute(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN a.status IN ('BOOKED', 'CHECKED_IN') THEN 1 ELSE 0 END) AS active,
             SUM(CASE WHEN a.appointment_date = CURDATE() AND a.status IN ('BOOKED', 'CHECKED_IN') THEN 1 ELSE 0 END) AS todayCount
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

    if (isSuperAdmin) {
      const [[[uAgg]], [[prAgg]], [[oAgg]]] = await Promise.all([
        pool.execute(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active FROM users`,
        ),
        pool.execute(
          `SELECT COUNT(*) AS pendingResets FROM password_reset_requests WHERE status = 'PENDING'`,
        ),
        pool.execute(
          `SELECT COUNT(*) AS total, SUM(CASE WHEN status = 'ACTIVE' THEN 1 ELSE 0 END) AS active FROM departments`,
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
    }

    return res.json({
      success: true,
      data: {
        role,
        contentStats,
        ...operations,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load executive overview stats.", error);
  }
}

module.exports = {
  getAdminOverviewStats,
};
