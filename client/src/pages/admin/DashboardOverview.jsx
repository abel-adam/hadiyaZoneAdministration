import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Settings,
  RefreshCw,
  Clock,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Building2,
  Users,
  MessageSquare,
  RotateCcw,
  Image as ImageIcon,
  Layers,
  Compass,
  FileCheck2,
  CalendarClock,
  AlertTriangle,
  Printer,
  Download,
  ShieldAlert,
} from "lucide-react";
import { motion } from "framer-motion";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../context/LanguageContext";
import {
  toEthiopianDate,
  formatEcDate,
  formatEcDateTime,
} from "../../utils/ethiopianCalendar";
import ScheduleCalendar from "../../components/common/ScheduleCalendar";
import { getTodayLocalDateStr } from "../../utils/dateSchedule";
import { exportToCsv, printExecutiveReport } from "../../utils/exportReport";
import KpiCard, {
  containerVariants,
  cardVariants,
} from "../../components/admin/dashboard/KpiCard";
import VelocityChart from "../../components/admin/dashboard/VelocityChart";
import { AreaBarComboChart } from "../../components/admin/dashboard/AnalyticsCharts";
import {
  CommActionQueueCard,
  CommDirectoryShortcutsCard,
  CommEditorialAnalyticsCard,
  SuperAdminOperationsCard,
  SuperAdminDeptPerformanceCard,
  ResetRequestsOverviewCard,
  BottomActivityRow,
  formatRoleLabel,
  formatStatusText,
} from "../../components/admin/dashboard/DashboardPanels";
import WoredaScorecardPanel from "../../features/dashboard/WoredaScorecardPanel";

const DOC_FILE_TYPES = new Set(["PDF", "DOC", "DOCX", "XLS", "XLSX"]);

const ROLE_HERO_CONFIG = {
  SUPER_ADMIN: {
    consoleLabel: "System Administration Console",
    title: "System Overview",
    subtitle:
      "Monitor platform performance, IT security, user roles, and department delivery across Hadiya Zone.",
  },
  COMMUNICATION_OFFICER: {
    consoleLabel: "Zone Communication Affairs",
    title: "Communication Overview",
    subtitle:
      "Publish official news, notices, events, and initiatives, peer-review colleague submissions, and manage public media.",
  },
  DEPARTMENT_OFFICER: {
    consoleLabel: "Department Service & Case Worker Desk",
    title: "Department Desk Overview",
    subtitle:
      "Process citizen e-service applications, verify scanned documents, check in Hosaena office appointments, and answer department inquiries.",
  },
};

function isReviewOrSubmissionAudit(log) {
  const action = (log?.action || "").toLowerCase();
  return (
    action.includes("review decision") ||
    action.includes("submitted") ||
    action.includes("resubmitted") ||
    action.includes("publish")
  );
}

/**
 * Role-Aware Dashboard Overview (`DashboardOverview.jsx`)
 * Renders dedicated overviews, KPI cards, analytics, and shortcuts aligned
 * to the signed-in role (`SUPER_ADMIN`, `COMMUNICATION_OFFICER`, `DEPARTMENT_OFFICER`).
 */
export default function DashboardOverview({ onNavigateTab }) {
  const { user } = useAuth();
  const { apiLang } = useLanguage();
  const role = user?.role || "SUPER_ADMIN";
  const isSuperAdmin = role === "SUPER_ADMIN";
  const isCommOfficer = role === "COMMUNICATION_OFFICER";
  const isOfficer = role === "DEPARTMENT_OFFICER";

  const [loading, setLoading] = useState(true);
  const [overviewStats, setOverviewStats] = useState(null);
  const [selectedScheduleDate, setSelectedScheduleDate] = useState(getTodayLocalDateStr);
  const [contents, setContents] = useState([]);
  const [offices, setOffices] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [mediaAssets, setMediaAssets] = useState([]);
  const [serviceRequestsList, setServiceRequestsList] = useState([]);
  const [appointmentsList, setAppointmentsList] = useState([]);
  const [resetRequests, setResetRequests] = useState([]);
  const [timeRange, setTimeRange] = useState("30d");
  const [chartMetric, setChartMetric] = useState("ALL");

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const currentRole = user?.role;
      const superAdmin = currentRole === "SUPER_ADMIN";
      const commOfficer = currentRole === "COMMUNICATION_OFFICER";
      const officer = currentRole === "DEPARTMENT_OFFICER";

      const results = await Promise.allSettled([
        portalApi.getAdminOverviewStats(),
        commOfficer
          ? portalApi.getAdminContents()
          : Promise.resolve({ data: { data: [] } }),
        superAdmin || commOfficer
          ? portalApi.getOffices()
          : Promise.resolve({ data: { data: [] } }),
        superAdmin
          ? portalApi.getUsers()
          : Promise.resolve({ data: { data: [] } }),
        officer
          ? portalApi.getFeedbackList({ limit: 50 })
          : Promise.resolve({ data: { data: [] } }),
        superAdmin || commOfficer
          ? portalApi.getAuditLogs({ limit: 40 })
          : Promise.resolve({ data: { data: [] } }),
        commOfficer
          ? portalApi.getMediaLibrary()
          : Promise.resolve({ data: { data: [] } }),
        officer
          ? portalApi.getAdminServiceRequests({ limit: 15 })
          : Promise.resolve({ data: { data: [] } }),
        officer
          ? portalApi.getAdminAppointments({ limit: 15 })
          : Promise.resolve({ data: { data: [] } }),
        superAdmin
          ? portalApi.getPasswordResetRequests()
          : Promise.resolve({ data: { data: [] } }),
      ]);

      if (results[0].status === "fulfilled") setOverviewStats(results[0].value.data?.data || null);
      if (results[1].status === "fulfilled") setContents(results[1].value.data?.data || []);
      if (results[2].status === "fulfilled") setOffices(results[2].value.data?.data || []);
      if (results[3].status === "fulfilled") setUsersList(results[3].value.data?.data || []);
      if (results[4].status === "fulfilled") setFeedbackList(results[4].value.data?.data || []);
      if (results[5].status === "fulfilled") setAuditLogs(results[5].value.data?.data || []);
      if (results[6].status === "fulfilled") setMediaAssets(results[6].value.data?.data || []);
      if (results[7].status === "fulfilled") setServiceRequestsList(results[7].value.data?.data || []);
      if (results[8].status === "fulfilled") setAppointmentsList(results[8].value.data?.data || []);
      if (results[9].status === "fulfilled") setResetRequests(results[9].value.data?.data || []);
    } catch (err) {
      console.error("Error loading dashboard metrics:", err);
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    setChartMetric("ALL");
    fetchDashboardData();
  }, [fetchDashboardData]);

  const scopedContents = contents;

  const commMediaAssets = useMemo(
    () => (isCommOfficer ? mediaAssets : []),
    [mediaAssets, isCommOfficer],
  );

  const imageAssetsCount = useMemo(
    () =>
      commMediaAssets.filter(
        (m) => !DOC_FILE_TYPES.has((m.file_type || "").toUpperCase()),
      ).length,
    [commMediaAssets],
  );
  const docAssetsCount = commMediaAssets.length - imageAssetsCount;

  const singleOfficerMode = Boolean(overviewStats?.commWorkflow?.singleOfficerMode);
  const publishedItems = useMemo(() => scopedContents.filter((c) => c.status === "PUBLISHED"), [scopedContents]);
  const pendingItems = useMemo(() => scopedContents.filter((c) => c.status === "PENDING_REVIEW"), [scopedContents]);
  const actionablePendingItems = useMemo(
    () =>
      pendingItems.filter(
        (c) => singleOfficerMode || !c.created_by || Number(c.created_by) !== Number(user?.id),
      ),
    [pendingItems, singleOfficerMode, user?.id],
  );
  const draftItems = useMemo(() => scopedContents.filter((c) => c.status === "DRAFT"), [scopedContents]);
  const myDraftItems = useMemo(
    () => draftItems.filter((c) => Number(c.created_by) === Number(user?.id)),
    [draftItems, user?.id],
  );
  const returnedItems = useMemo(() => scopedContents.filter((c) => c.status === "RETURNED"), [scopedContents]);
  const myReturnedItems = useMemo(
    () => returnedItems.filter((c) => Number(c.created_by) === Number(user?.id)),
    [returnedItems, user?.id],
  );

  const newsCount = useMemo(() => scopedContents.filter((c) => c.content_type === "NEWS").length, [scopedContents]);
  const noticeCount = useMemo(() => scopedContents.filter((c) => c.content_type === "ANNOUNCEMENT").length, [scopedContents]);
  const eventCount = useMemo(() => scopedContents.filter((c) => c.content_type === "EVENT").length, [scopedContents]);
  const initiativeCount = useMemo(() => scopedContents.filter((c) => c.content_type === "INITIATIVE").length, [scopedContents]);
  const serviceCount = useMemo(() => scopedContents.filter((c) => c.content_type === "SERVICE").length, [scopedContents]);
  const tourismCount = useMemo(
    () => scopedContents.filter((c) => c.content_type === "TOURISM" || c.content_type === "CULTURE").length,
    [scopedContents],
  );
  const documentCount = useMemo(() => scopedContents.filter((c) => c.content_type === "DOCUMENT").length, [scopedContents]);

  const pendingNewsCount = useMemo(() => actionablePendingItems.filter((c) => c.content_type === "NEWS").length, [actionablePendingItems]);
  const pendingNoticeCount = useMemo(() => actionablePendingItems.filter((c) => c.content_type === "ANNOUNCEMENT").length, [actionablePendingItems]);
  const pendingOtherCount = actionablePendingItems.length - pendingNewsCount - pendingNoticeCount;

  const activeUsersCount = useMemo(() => usersList.filter((u) => u.status === "ACTIVE").length || usersList.length, [usersList]);
  const officesCount = offices.length;
  const activeOfficesCount = useMemo(() => offices.filter((o) => o.status === "ACTIVE").length, [offices]);
  const unreadFeedbackCount = useMemo(() => feedbackList.filter((f) => f.status === "NEW").length, [feedbackList]);
  const resolvedFeedbackCount = useMemo(
    () =>
      feedbackList.filter((f) =>
        ["RESPONDED", "CLOSED", "REVIEWED", "ARCHIVED"].includes(f.status),
      ).length,
    [feedbackList],
  );

  const commReviewLogs = useMemo(() => auditLogs.filter(isReviewOrSubmissionAudit), [auditLogs]);

  const typeDistribution = useMemo(() => {
    const bt = overviewStats?.contentStats?.byType;
    const items = [
      {
        label: "News Articles",
        count: bt ? Number(bt.NEWS || 0) : newsCount,
        type: "news",
        bg: "bg-gradient-to-r from-rose-500 to-red-600",
      },
      {
        label: "Notices & Bids",
        count: bt ? Number(bt.ANNOUNCEMENT || 0) : noticeCount,
        type: "announcements",
        bg: "bg-gradient-to-r from-amber-500 to-orange-500",
      },
      {
        label: "Public Events",
        count: bt ? Number(bt.EVENT || 0) : eventCount,
        type: "events",
        bg: "bg-gradient-to-r from-emerald-500 to-teal-500",
      },
      {
        label: "Initiatives",
        count: bt ? Number(bt.INITIATIVE || 0) : initiativeCount,
        type: "initiatives",
        bg: "bg-gradient-to-r from-stone-600 to-stone-800",
      },
    ];
    const total = items.reduce((a, b) => a + b.count, 0) || 1;
    return items.map((i) => ({
      ...i,
      percentage: Math.round((i.count / total) * 100),
    }));
  }, [newsCount, noticeCount, eventCount, initiativeCount, overviewStats]);

  const velocityChartData = useMemo(() => {
    const now = new Date();
    const sqlSeries = Array.isArray(overviewStats?.contentStats?.velocitySeries)
      ? overviewStats.contentStats.velocitySeries
      : null;

    // Normalize both SQL velocitySeries and raw scopedContents into { dateStr, count }
    const normalizedEntries = sqlSeries
      ? sqlSeries
          .filter((row) => {
            if (chartMetric === "ALL") return true;
            if (chartMetric === "TOURISM") {
              return row.contentType === "TOURISM" || row.contentType === "CULTURE";
            }
            return row.contentType === chartMetric;
          })
          .map((row) => ({ dateStr: row.dateStr, count: Number(row.count || 0) }))
      : (chartMetric === "ALL"
          ? scopedContents
          : chartMetric === "TOURISM"
            ? scopedContents.filter((c) => c.content_type === "TOURISM" || c.content_type === "CULTURE")
            : scopedContents.filter((c) => c.content_type === chartMetric)
        )
          .filter((c) => c.created_at)
          .map((c) => ({
            dateStr: new Date(c.created_at).toISOString().split("T")[0],
            count: 1,
          }));

    if (timeRange === "1y") {
      const months = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const ec = toEthiopianDate(`${ym}-15`);
        const label = ec
          ? apiLang === "am"
            ? ec.ecMonthNameAm
            : apiLang === "hdy"
              ? ec.ecMonthNameHd.slice(0, 4)
              : ec.ecMonthName.slice(0, 4)
          : d.toLocaleDateString("en-US", { month: "short" });
        const count = normalizedEntries
          .filter((e) => String(e.dateStr || "").startsWith(ym))
          .reduce((sum, e) => sum + e.count, 0);
        months.push({ date: ym, label, count });
      }
      return months;
    }

    if (timeRange === "all") {
      const grouped = {};
      [...normalizedEntries]
        .sort((a, b) => String(a.dateStr).localeCompare(String(b.dateStr)))
        .forEach((e) => {
          const d = new Date(`${e.dateStr}T12:00:00Z`);
          if (Number.isNaN(d.getTime())) return;
          const ec = toEthiopianDate(e.dateStr);
          const key = ec
            ? `${(apiLang === "am" ? ec.ecMonthNameAm : ec.ecMonthName.slice(0, 3))} '${String(ec.ecYear).slice(-2)}`
            : `${d.toLocaleDateString("en-US", { month: "short" })} '${String(d.getFullYear()).slice(-2)}`;
          grouped[key] = (grouped[key] || 0) + e.count;
        });
      const entries = Object.entries(grouped).slice(-12);
      if (entries.length >= 2) {
        return entries.map(([label, count]) => ({ label, count }));
      }
    }

    const days = timeRange === "7d" ? 7 : 30;
    const points = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const label = formatEcDate(dateStr, apiLang, { short: true });
      const count = normalizedEntries
        .filter((e) => e.dateStr === dateStr)
        .reduce((sum, e) => sum + e.count, 0);
      points.push({ date: dateStr, label, count });
    }

    if (points.length > 14) {
      const step = Math.ceil(points.length / 10);
      const sampled = [];
      for (let i = 0; i < points.length; i += step) {
        const slice = points.slice(i, i + step);
        const firstLabel = slice[0].label;
        const lastLabel = slice[slice.length - 1]?.label;
        const bucketLabel =
          slice.length > 1 && lastLabel && lastLabel !== firstLabel
            ? `${firstLabel}–${lastLabel.split(" ").pop()}`
            : firstLabel;
        sampled.push({
          label: bucketLabel,
          count: slice.reduce((a, b) => a + b.count, 0),
        });
      }
      return sampled;
    }

    return points;
  }, [scopedContents, overviewStats, timeRange, chartMetric]);

  const heroConfig = ROLE_HERO_CONFIG[role] || ROLE_HERO_CONFIG.SUPER_ADMIN;

  const scheduleEvents = useMemo(
    () => (Array.isArray(overviewStats?.upcomingSchedule) ? overviewStats.upcomingSchedule : []),
    [overviewStats]
  );

  const selectedDayAgenda = useMemo(
    () => scheduleEvents.filter((ev) => String(ev.dateStr || "").slice(0, 10) === selectedScheduleDate),
    [scheduleEvents, selectedScheduleDate]
  );

  const handleExportExecutiveCsv = useCallback(() => {
    const cs = overviewStats?.contentStats || {};
    const ea = cs.editorialAnalytics || {};
    const sr = overviewStats?.serviceRequests || {};
    const ap = overviewStats?.appointments || {};
    const vc = overviewStats?.vacancies || {};
    const pr = overviewStats?.procurement || {};
    const fb = overviewStats?.feedback || {};
    const us = overviewStats?.users || {};
    const of = overviewStats?.offices || {};
    const wd = overviewStats?.woredas || {};

    let rows = [];
    if (isOfficer) {
      rows = [
        {
          metric: "E-Service Requests (Pending / Total)",
          value: `${sr.pending ?? 0} / ${sr.total ?? serviceRequestsList.length}`,
          details: `Completed: ${sr.completed ?? 0} | Overdue SLA: ${sr.overdueCount ?? 0} | Avg Resolution: ${sr.avgResolutionHours !== null && sr.avgResolutionHours !== undefined ? `${sr.avgResolutionHours}h` : "N/A"}`,
        },
        {
          metric: "Office Appointments (Active / Today)",
          value: `${ap.active ?? 0} / ${ap.todayCount ?? 0}`,
          details: `Total logged: ${ap.total ?? appointmentsList.length}`,
        },
        {
          metric: "Citizen Inquiries (Open / Overdue 72h SLA)",
          value: `${fb.open ?? 0} / ${fb.overdueSla ?? 0}`,
          details: `Unread: ${fb.unread ?? unreadFeedbackCount} | Responded: ${fb.responded ?? resolvedFeedbackCount}`,
        },
        {
          metric: "Job Vacancies (Open / Unscreened Applicants)",
          value: `${vc.openCount ?? 0} / ${vc.unscreenedApps ?? 0}`,
          details: `Total Applications: ${vc.applicationsTotal ?? 0} | Interviews Scheduled: ${vc.interviewsScheduled ?? 0}`,
        },
        {
          metric: "Procurement (Open Tenders / Queued Bids)",
          value: `${pr.openTenders ?? 0} / ${pr.unreviewedBids ?? 0}`,
          details: `Total Bids: ${pr.bidsTotal ?? 0} | Awarded: ${pr.awardedBids ?? 0}`,
        },
      ];
    } else if (isCommOfficer) {
      rows = [
        { metric: "Published Live Content", value: cs.published ?? publishedItems.length, details: `Total CMS records: ${cs.total ?? scopedContents.length}` },
        { metric: "Peer Review Queue (Actionable)", value: cs.pendingReview ?? actionablePendingItems.length, details: `All pending in workflow: ${cs.pendingTotal ?? pendingItems.length}` },
        { metric: "My Drafts & Returned", value: (cs.myDrafts ?? myDraftItems.length) + (cs.myReturned ?? myReturnedItems.length), details: `Drafts: ${cs.myDrafts ?? myDraftItems.length} | Returned: ${cs.myReturned ?? myReturnedItems.length}` },
        { metric: "Media Repository", value: commMediaAssets.length, details: `Photos: ${imageAssetsCount} | Documents: ${docAssetsCount}` },
        { metric: "Editorial Turnaround & Approval Rate", value: `${ea.avgTurnaroundHours ?? "N/A"}h / ${ea.approvalRatePercent ?? "N/A"}%`, details: `Amharic: ${ea.amTranslatedCount ?? 0}/${ea.publishedTotal ?? 0} | Hadiyyisa: ${ea.hdyTranslatedCount ?? 0}/${ea.publishedTotal ?? 0}` },
      ];
    } else {
      rows = [
        { metric: "Staff Administrators (Active / Total)", value: `${us.active ?? activeUsersCount} / ${us.total ?? usersList.length}`, details: `Pending password resets: ${us.pendingPasswordResets ?? 0}` },
        { metric: "Active Government Offices & Woredas", value: `${of.active ?? activeOfficesCount} Offices / ${wd.active ?? 0} Woredas`, details: `Registered Offices: ${of.total ?? officesCount}` },
        { metric: "Audit Events (Total / Last 24h)", value: `${overviewStats?.auditLogsCount ?? auditLogs.length} / ${overviewStats?.auditLast24hCount ?? 0}`, details: `System SLA Overdue Inquiries: ${fb.overdueSla ?? 0}` },
        { metric: "Published Content", value: cs.published ?? 0, details: `Total CMS items: ${cs.total ?? 0} | Pending review: ${cs.pendingTotal ?? cs.pendingReview ?? 0}` },
        { metric: "E-Service Requests (Pending / Total)", value: `${sr.pending ?? 0} / ${sr.total ?? 0}`, details: `Completed: ${sr.completed ?? 0} | Overdue SLA: ${sr.overdueCount ?? 0}` },
        { metric: "Appointments (Active / Today)", value: `${ap.active ?? 0} / ${ap.todayCount ?? 0}`, details: `Total logged: ${ap.total ?? 0}` },
        { metric: "Vacancies (Open / Unscreened Applicants)", value: `${vc.openCount ?? 0} / ${vc.unscreenedApps ?? 0}`, details: `Interviews scheduled: ${vc.interviewsScheduled ?? 0}` },
        { metric: "Procurement (Open Tenders / Unreviewed Bids)", value: `${pr.openTenders ?? 0} / ${pr.unreviewedBids ?? 0}`, details: `Awarded: ${pr.awardedBids ?? 0}` },
      ];
    }

    exportToCsv(
      `hadiya-${isOfficer ? "department" : isCommOfficer ? "communication" : "executive"}-summary-${getTodayLocalDateStr()}.csv`,
      [
        { label: "Metric", key: "metric" },
        { label: "Count / Ratio", key: "value" },
        { label: "Operational Details", key: "details" },
      ],
      rows
    );
  }, [
    isOfficer,
    isCommOfficer,
    overviewStats,
    serviceRequestsList.length,
    appointmentsList.length,
    unreadFeedbackCount,
    resolvedFeedbackCount,
    publishedItems.length,
    scopedContents.length,
    actionablePendingItems.length,
    pendingItems.length,
    myDraftItems.length,
    myReturnedItems.length,
    commMediaAssets.length,
    imageAssetsCount,
    docAssetsCount,
    activeUsersCount,
    usersList.length,
    activeOfficesCount,
    officesCount,
    auditLogs.length,
  ]);

  const kpiCards = useMemo(() => {
    if (isOfficer) {
      const srStats = overviewStats?.serviceRequests;
      const apStats = overviewStats?.appointments;
      const fbStats = overviewStats?.feedback;

      const totalSrv = srStats ? srStats.total : serviceRequestsList.length;
      const pendingSrv = srStats
        ? srStats.pending
        : serviceRequestsList.filter((r) => ["SUBMITTED", "UNDER_VERIFICATION"].includes(r.status)).length;
      const readyOrCompleted = srStats
        ? srStats.completed
        : serviceRequestsList.filter((r) => ["APPROVED", "READY_FOR_PICKUP", "COMPLETED"].includes(r.status)).length;
      const activeAppts = apStats
        ? apStats.active
        : appointmentsList.filter((a) => ["BOOKED", "CHECKED_IN"].includes(a.status)).length;
      const totalAppts = apStats ? apStats.total : appointmentsList.length;
      const todayAppts = apStats ? apStats.todayCount : 0;
      const openFb = fbStats
        ? fbStats.open
        : feedbackList.filter((f) => ["NEW", "UNDER_REVIEW"].includes(f.status)).length;
      const totalFb = fbStats ? fbStats.total : feedbackList.length;
      const overdueFb = fbStats ? fbStats.overdueSla : 0;

      return [
        {
          id: "officer-pending",
          label: "New & Verifying Requests",
          value: pendingSrv,
          icon: FileCheck2,
          badgeText: `${totalSrv} Total`,
          badgeClass: pendingSrv > 0 ? "bg-rose-100 text-rose-800 border-rose-300" : "bg-emerald-100 text-emerald-800 border-emerald-300",
          subtext: "Submitted citizen e-service applications awaiting review",
          footerLabel: "Department Queue",
          footerValue: "Inspect Requests →",
          footerBadgeClass: "bg-rose-100 text-rose-800",
          cardThemeClass: "border-rose-200 hover:border-rose-400",
          iconBgClass: "bg-gradient-to-br from-rose-600 to-red-700 text-white",
          onClick: () => onNavigateTab && onNavigateTab("service-requests"),
        },
        {
          id: "officer-ready",
          label: "Approved & Completed",
          value: readyOrCompleted,
          icon: CheckCircle2,
          badgeText: "Processed",
          badgeClass: "bg-emerald-100 text-emerald-800 border-emerald-300",
          subtext: "Applications approved, ready for pickup, or finalized",
          footerLabel: "Service Delivery",
          footerValue: "View Queue →",
          footerBadgeClass: "bg-emerald-100 text-emerald-800",
          cardThemeClass: "border-emerald-200 hover:border-emerald-400",
          iconBgClass: "bg-gradient-to-br from-emerald-600 to-teal-700 text-white",
          onClick: () => onNavigateTab && onNavigateTab("service-requests"),
        },
        {
          id: "officer-appts",
          label: "Upcoming Appointments",
          value: activeAppts,
          icon: CalendarClock,
          badgeText: todayAppts > 0 ? `${todayAppts} Today` : `${totalAppts} Logged`,
          badgeClass: "bg-amber-100 text-amber-800 border-amber-300",
          subtext: "Booked & checked-in Hosaena desk visitor time slots",
          footerLabel: "Visit Schedule",
          footerValue: "Appointments →",
          footerBadgeClass: "bg-amber-100 text-amber-800",
          cardThemeClass: "border-amber-200 hover:border-amber-400",
          iconBgClass: "bg-gradient-to-br from-amber-500 to-orange-600 text-white",
          onClick: () => onNavigateTab && onNavigateTab("appointments"),
        },
        {
          id: "officer-feedback",
          label: "Department Inquiries",
          value: openFb,
          icon: MessageSquare,
          badgeText: overdueFb > 0 ? `${overdueFb} Overdue SLA` : `${totalFb} Assigned`,
          badgeClass: overdueFb > 0 ? "bg-rose-600 text-white border-rose-700" : openFb > 0 ? "bg-rose-100 text-rose-800 border-rose-300" : "bg-stone-200 text-stone-800 border-stone-300",
          subtext: "Citizen tickets routed to your department",
          footerLabel: "72h Response SLA",
          footerValue: "Answer Inquiries →",
          footerBadgeClass: "bg-stone-200 text-stone-900",
          cardThemeClass: "border-stone-300 hover:border-stone-400",
          iconBgClass: "bg-gradient-to-br from-[#2B2724] to-[#1A1816] text-amber-300",
          onClick: () => onNavigateTab && onNavigateTab("feedback"),
        },
      ];
    }

    if (isCommOfficer) {
      const cs = overviewStats?.contentStats;
      const totalCms = cs ? cs.total : scopedContents.length;
      const pubCms = cs ? cs.published : publishedItems.length;
      const pendCms = cs ? cs.pendingReview : actionablePendingItems.length;
      const myDrafts = cs?.myDrafts ?? myDraftItems.length;
      const myReturned = cs?.myReturned ?? myReturnedItems.length;
      const pubPct = totalCms > 0 ? Math.round((pubCms / totalCms) * 100) : 100;

      return [
        {
          id: "comm-published",
          label: "Published Live",
          value: pubCms,
          icon: FileText,
          badgeText: `${totalCms} Total`,
          badgeClass: "text-emerald-800 bg-emerald-100 border-emerald-300",
          subtext: `${cs?.byType?.NEWS ?? newsCount} News • ${cs?.byType?.ANNOUNCEMENT ?? noticeCount} Notices • ${cs?.byType?.INITIATIVE ?? initiativeCount} Initiatives`,
          footerLabel: "Public visibility",
          footerValue: `${pubPct}% live`,
          footerBadgeClass: "bg-rose-100 text-rose-800",
          cardThemeClass:
            "border-rose-200 shadow-[0_6px_24px_-10px_rgba(225,29,72,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(225,29,72,0.22)] hover:border-rose-400",
          iconBgClass: "bg-gradient-to-br from-rose-600 to-red-700 text-white shadow-rose-500/25",
          onClick: () => onNavigateTab && onNavigateTab("news"),
        },
        {
          id: "comm-peer-queue",
          label: "Peer Review Queue",
          value: pendCms,
          icon: ShieldCheck,
          badgeText: pendCms > 0 ? "Action Needed" : "Queue Clear",
          badgeClass:
            pendCms > 0
              ? "bg-amber-100 text-amber-800 border-amber-300"
              : "bg-emerald-100 text-emerald-800 border-emerald-300",
          subtext: `${pendingNewsCount} News • ${pendingNoticeCount} Notices • ${pendingOtherCount} Other (${cs?.pendingTotal ?? pendingItems.length} total pending)`,
          footerLabel: "Peer verification",
          footerValue: "Inspect Queue →",
          footerBadgeClass: "bg-amber-100 text-amber-800",
          cardThemeClass:
            "border-amber-200 shadow-[0_6px_24px_-10px_rgba(245,158,11,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(245,158,11,0.22)] hover:border-amber-400",
          iconBgClass: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25",
          onClick: () => onNavigateTab && onNavigateTab("approvals"),
        },
        {
          id: "comm-drafts-returned",
          label: "My Drafts & Returned",
          value: myDrafts + myReturned,
          icon: RotateCcw,
          badgeText:
            myReturned > 0 ? `${myReturned} Returned` : "In Progress",
          badgeClass:
            myReturned > 0
              ? "bg-rose-100 text-rose-800 border-rose-300"
              : "bg-emerald-100 text-emerald-800 border-emerald-300",
          subtext: `${myDrafts} My Drafts • ${myReturned} Returned to Me`,
          footerLabel: "Personal workspace",
          footerValue: "My Submissions →",
          footerBadgeClass:
            myReturned > 0
              ? "bg-rose-100 text-rose-800"
              : "bg-emerald-100 text-emerald-800",
          cardThemeClass:
            "border-emerald-200 shadow-[0_6px_24px_-10px_rgba(16,185,129,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(16,185,129,0.22)] hover:border-emerald-400",
          iconBgClass: "bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-emerald-500/25",
          onClick: () => onNavigateTab && onNavigateTab("my-submissions"),
        },
        {
          id: "comm-media",
          label: "Media Repository",
          value: commMediaAssets.length,
          icon: ImageIcon,
          badgeText: `${imageAssetsCount} Photos`,
          badgeClass: "text-stone-800 bg-stone-200/80 border-stone-300",
          subtext: `${imageAssetsCount} Photos • ${docAssetsCount} Documents hosted`,
          footerLabel: "Digital assets",
          footerValue: "Media Library →",
          footerBadgeClass: "bg-stone-200 text-stone-900",
          cardThemeClass:
            "border-stone-300 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.10)] hover:shadow-[0_18px_36px_-12px_rgba(28,25,23,0.18)] hover:border-stone-400",
          iconBgClass: "bg-gradient-to-br from-[#2B2724] to-[#1A1816] text-amber-300 shadow-stone-800/20",
          onClick: () => onNavigateTab && onNavigateTab("media"),
        },
      ];
    }

    const us = overviewStats?.users;
    const of = overviewStats?.offices;
    const fb = overviewStats?.feedback;

    const uTotal = us ? us.total : usersList.length;
    const uActive = us ? us.active : activeUsersCount;
    const pendingResets = us
      ? us.pendingPasswordResets
      : resetRequests.filter((t) => t.status === "PENDING").length;
    const oTotal = of ? of.total : officesCount;
    const oActive = of ? of.active : activeOfficesCount;
    const woredaTotal =
      overviewStats?.woredas?.active ??
      overviewStats?.slaScorecard?.woredaScores?.length ??
      0;
    const auditTotalCount = overviewStats?.auditLogsCount ?? auditLogs.length;
    const slaOverdue = fb?.overdueSla ?? 0;

    return [
      {
        id: "admin-security",
        label: "Pending Password Resets",
        value: pendingResets,
        icon: ShieldAlert,
        badgeText: pendingResets > 0 ? "Action Needed" : "All Clear",
        badgeClass:
          pendingResets > 0
            ? "bg-rose-600 text-white border-rose-700"
            : "bg-emerald-100 text-emerald-800 border-emerald-300",
        subtext: "Locked or forgotten administrator account tickets",
        footerLabel: "IT Support Desk",
        footerValue: "Open Reset Queue →",
        footerBadgeClass: pendingResets > 0 ? "bg-rose-100 text-rose-800" : "bg-stone-200 text-stone-900",
        cardThemeClass:
          "border-rose-200 shadow-[0_6px_24px_-10px_rgba(225,29,72,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(225,29,72,0.22)] hover:border-rose-400",
        iconBgClass: "bg-gradient-to-br from-rose-600 to-red-700 text-white shadow-rose-500/25",
        onClick: () => onNavigateTab && onNavigateTab("resets"),
      },
      {
        id: "admin-staff",
        label: "Staff Administrators",
        value: uActive,
        icon: Users,
        badgeText: `${uTotal} Total`,
        badgeClass: "text-emerald-800 bg-emerald-100 border-emerald-300",
        subtext: "Active governance, communication & department staff",
        footerLabel: "Access Control",
        footerValue: "Manage Users →",
        footerBadgeClass: "bg-emerald-100 text-emerald-800",
        cardThemeClass:
          "border-emerald-200 shadow-[0_6px_24px_-10px_rgba(16,185,129,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(16,185,129,0.22)] hover:border-emerald-400",
        iconBgClass: "bg-gradient-to-br from-emerald-600 to-teal-700 text-white shadow-emerald-500/25",
        onClick: () => onNavigateTab && onNavigateTab("users"),
      },
      {
        id: "admin-offices",
        label: "Active Government Offices",
        value: oActive,
        icon: Building2,
        badgeText: `${woredaTotal} Woredas`,
        badgeClass: "text-amber-800 bg-amber-100 border-amber-300",
        subtext: `${oTotal} Registered Offices • Zone & Municipal Directory`,
        footerLabel: "Directories",
        footerValue: "Manage Offices →",
        footerBadgeClass: "bg-amber-100 text-amber-800",
        cardThemeClass:
          "border-amber-200 shadow-[0_6px_24px_-10px_rgba(245,158,11,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(245,158,11,0.22)] hover:border-amber-400",
        iconBgClass: "bg-gradient-to-br from-amber-500 to-orange-600 text-white shadow-amber-500/25",
        onClick: () => onNavigateTab && onNavigateTab("offices"),
      },
      {
        id: "admin-audits",
        label: "Audit & SLA Monitor",
        value: auditTotalCount,
        icon: ShieldCheck,
        badgeText:
          slaOverdue > 0
            ? `${slaOverdue} SLA Overdue`
            : `${overviewStats?.auditLast24hCount ?? 0} in 24h`,
        badgeClass:
          slaOverdue > 0
            ? "bg-rose-100 text-rose-800 border-rose-300"
            : "bg-stone-200 text-stone-800 border-stone-300",
        subtext: "Total security changes, sign-ins & system activity",
        footerLabel: "System Compliance",
        footerValue: "Inspect Audit Log →",
        footerBadgeClass: "bg-stone-200 text-stone-900",
        cardThemeClass:
          "border-stone-300 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.10)] hover:shadow-[0_18px_36px_-12px_rgba(28,25,23,0.18)] hover:border-stone-400",
        iconBgClass: "bg-gradient-to-br from-[#2B2724] to-[#1A1816] text-amber-300 shadow-stone-800/20",
        onClick: () => onNavigateTab && onNavigateTab("audit"),
      },
    ];
  }, [
    isCommOfficer, scopedContents.length, publishedItems.length,
    actionablePendingItems.length, pendingItems.length, myDraftItems.length, myReturnedItems.length,
    newsCount, noticeCount, initiativeCount, pendingNewsCount, pendingNoticeCount,
    pendingOtherCount, commMediaAssets.length, imageAssetsCount, docAssetsCount,
    usersList.length, officesCount, activeOfficesCount, activeUsersCount, feedbackList,
    unreadFeedbackCount, resolvedFeedbackCount, onNavigateTab,
    isOfficer, serviceRequestsList, appointmentsList, overviewStats,
    resetRequests, auditLogs.length,
  ]);

  const commDirectoryCards = [
    { label: "Public Services", count: serviceCount, tab: "services", icon: Layers, accent: "text-rose-600 bg-rose-50" },
    { label: "Tourism & Culture", count: tourismCount, tab: "tourism", icon: Compass, accent: "text-amber-600 bg-amber-50" },
    { label: "Public Documents", count: documentCount, tab: "documents", icon: FileText, accent: "text-emerald-600 bg-emerald-50" },
    { label: "Media Library", count: commMediaAssets.length, tab: "media", icon: ImageIcon, accent: "text-stone-700 bg-stone-100" },
  ];

  const commPipelineBreakdown = [
    { label: "Published Live", count: publishedItems.length, dotClass: "bg-emerald-500", pillClass: "bg-emerald-50 text-emerald-800 border-emerald-200" },
    { label: "Peer Review Queue", count: actionablePendingItems.length, dotClass: "bg-amber-500", pillClass: "bg-amber-50 text-amber-800 border-amber-200" },
    { label: "Returned for Revision", count: myReturnedItems.length, dotClass: "bg-rose-500", pillClass: "bg-rose-50 text-rose-800 border-rose-200" },
    { label: "Saved Drafts", count: myDraftItems.length, dotClass: "bg-stone-500", pillClass: "bg-stone-100 text-stone-700 border-stone-200" },
  ];

  const visibleAuditLogs = isCommOfficer ? commReviewLogs : auditLogs;

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5 pb-10 print:pb-2"
    >
      {/* Print-Only Official Executive Header */}
      <div className="hidden print:block border-b-2 border-[#971A28] pb-3 mb-4">
        <p className="text-[11px] font-bold uppercase tracking-widest text-[#971A28]">
          Hadiya Zone Administration • Executive Governance Summary
        </p>
        <h1 className="text-xl font-extrabold text-stone-900">{heroConfig.title}</h1>
        <p className="text-xs text-stone-600">
          Prepared for: {user?.fullName || "Administrator"} ({formatRoleLabel(role)}) • Generated {formatEcDateTime(new Date(), apiLang)}
        </p>
      </div>

      {/* Hero Banner */}
      <motion.div
        variants={cardVariants}
        className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 print:shadow-none print:border-stone-300"
      >
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#971A28]">
            {heroConfig.consoleLabel}
          </span>
          <h1 className="text-2xl font-semibold text-stone-900 tracking-tight mt-0.5">
            {heroConfig.title}
          </h1>
          <p className="text-xs text-stone-500 mt-1 max-w-2xl">
            {heroConfig.subtitle}
          </p>
        </div>

        <div className="relative z-10 flex flex-row flex-wrap items-center gap-2.5 shrink-0">
          {isSuperAdmin && (
            <>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("users")}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Add Administrator</span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("settings")}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-white hover:bg-amber-50/70 text-stone-800 hover:text-rose-700 text-sm font-medium transition cursor-pointer border border-stone-200/90 shadow-2xs"
              >
                <Settings className="w-4 h-4 text-rose-600" />
                <span>System Settings</span>
              </motion.button>
            </>
          )}

          {isCommOfficer && (
            <>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("news")}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>Create Article</span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("approvals")}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-sm font-medium shadow-sm transition cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  Peer Review ({overviewStats?.contentStats?.pendingReview ?? actionablePendingItems.length})
                </span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("my-submissions")}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-white hover:bg-amber-50/70 text-stone-800 hover:text-rose-700 text-sm font-medium transition cursor-pointer border border-stone-200/90 shadow-2xs"
              >
                <Clock className="w-4 h-4 text-rose-600" />
                <span>My Submissions</span>
              </motion.button>
            </>
          )}

          {isOfficer && (
            <>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("service-requests")}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition cursor-pointer"
              >
                <FileCheck2 className="w-4 h-4 text-amber-400" />
                <span>
                  E-Service Queue ({overviewStats?.serviceRequests?.pending ?? serviceRequestsList.length})
                </span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("appointments")}
                className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-white hover:bg-amber-50/70 text-stone-800 hover:text-rose-700 text-sm font-medium transition cursor-pointer border border-stone-200/90 shadow-2xs"
              >
                <CalendarClock className="w-4 h-4 text-rose-600" />
                <span>
                  Appointments ({overviewStats?.appointments?.active ?? appointmentsList.length})
                </span>
              </motion.button>
            </>
          )}

          {(isSuperAdmin || isOfficer) && (
            <>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleExportExecutiveCsv}
                className="print:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-stone-100 text-stone-800 text-xs font-semibold transition cursor-pointer border border-stone-200 shadow-2xs"
              >
                <Download className="w-3.5 h-3.5 text-emerald-700" />
                <span>Export CSV</span>
              </motion.button>
              <motion.button
                type="button"
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={printExecutiveReport}
                className="print:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white hover:bg-stone-100 text-stone-800 text-xs font-semibold transition cursor-pointer border border-stone-200 shadow-2xs"
              >
                <Printer className="w-3.5 h-3.5 text-stone-700" />
                <span>Print Report</span>
              </motion.button>
            </>
          )}

          <motion.button
            type="button"
            whileHover={{ rotate: 90 }}
            whileTap={{ scale: 0.92 }}
            transition={{ duration: 0.2 }}
            onClick={fetchDashboardData}
            title="Refresh metrics"
            className="print:hidden p-2.5 rounded-full bg-white border border-stone-200/90 text-stone-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/40 transition cursor-pointer shadow-2xs"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-rose-600" : ""}`} />
          </motion.button>
        </div>
      </motion.div>

      {/* Role-Based KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card) => (
          <KpiCard key={card.id} loading={loading} {...card} />
        ))}
      </div>

      {/* SUPER_ADMIN Clear Governance Overview */}
      {isSuperAdmin && (
        <div className="space-y-5">
          {(overviewStats?.users?.pendingPasswordResets || 0) > 0 && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 px-5 py-4 text-xs text-amber-950">
              <div className="flex items-center gap-2.5">
                <ShieldAlert size={18} className="text-amber-700 shrink-0" />
                <div>
                  <p className="font-bold">
                    {overviewStats.users.pendingPasswordResets} password reset ticket
                    {overviewStats.users.pendingPasswordResets === 1 ? " is" : "s are"} waiting for your action.
                  </p>
                  <p className="text-amber-800">
                    Issue a temporary password so locked staff members can sign back in.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("resets")}
                className="rounded-xl bg-[#971A28] px-3.5 py-2 font-bold text-white hover:bg-[#7E1420] cursor-pointer shrink-0"
              >
                Open Reset Queue →
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <ResetRequestsOverviewCard
                resetTickets={resetRequests}
                onNavigateTab={onNavigateTab}
              />
            </div>
            <div className="lg:col-span-5">
              <SuperAdminOperationsCard overviewStats={overviewStats} />
            </div>
          </div>

          <SuperAdminDeptPerformanceCard
            departments={overviewStats?.departmentPerformance}
            onNavigateTab={onNavigateTab}
          />

          <BottomActivityRow
            isSuperAdmin={true}
            isCommOfficer={false}
            scopedContents={scopedContents}
            visibleAuditLogs={visibleAuditLogs}
            usersList={usersList}
            commPipelineBreakdown={commPipelineBreakdown}
            onNavigateTab={onNavigateTab}
          />
        </div>
      )}

      {/* COMMUNICATION_OFFICER Clear Publishing Overview (No Duplicate Cards) */}
      {isCommOfficer && (
        <div className="space-y-5">
          {overviewStats?.commWorkflow?.singleOfficerMode && (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-5 py-3.5 text-xs text-amber-900">
              <div className="flex items-center gap-2.5">
                <AlertTriangle size={17} className="text-amber-700 shrink-0" />
                <p>
                  <strong>Single-Officer Mode:</strong> Only 1 active Communication Officer is configured, so Peer Review allows single-officer sign-off. Ask an IT Super Admin to add a second officer for 2-person verification.
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <VelocityChart
              colSpanClass="lg:col-span-7"
              role={role}
              isCommOfficer={true}
              timeRange={timeRange}
              setTimeRange={setTimeRange}
              chartMetric={chartMetric}
              setChartMetric={setChartMetric}
              velocityChartData={velocityChartData}
              typeDistribution={typeDistribution}
              onNavigateTab={onNavigateTab}
            />
            <div className="lg:col-span-5 space-y-5">
              <CommActionQueueCard
                pendingItems={actionablePendingItems}
                returnedItems={myReturnedItems}
                onNavigateTab={onNavigateTab}
              />
              <CommDirectoryShortcutsCard
                directoryCards={commDirectoryCards}
                onNavigateTab={onNavigateTab}
              />
            </div>
          </div>

          <CommEditorialAnalyticsCard
            analytics={overviewStats?.contentStats?.editorialAnalytics}
            onNavigateTab={onNavigateTab}
          />

          <BottomActivityRow
            isSuperAdmin={false}
            isCommOfficer={true}
            scopedContents={scopedContents}
            visibleAuditLogs={visibleAuditLogs}
            usersList={usersList}
            commPipelineBreakdown={commPipelineBreakdown}
            onNavigateTab={onNavigateTab}
          />
        </div>
      )}

      {isOfficer && (
        <div className="space-y-5">
          {((overviewStats?.feedback?.overdueSla || 0) > 0 ||
            (overviewStats?.serviceRequests?.overdueCount || 0) > 0) && (() => {
            const fbOverdue = overviewStats?.feedback?.overdueSla || 0;
            const srOverdue = overviewStats?.serviceRequests?.overdueCount || 0;
            const parts = [];
            if (srOverdue > 0) {
              parts.push(
                `${srOverdue} e-service request${srOverdue === 1 ? "" : "s"}`,
              );
            }
            if (fbOverdue > 0) {
              parts.push(
                `${fbOverdue} citizen inquir${fbOverdue === 1 ? "y" : "ies"}`,
              );
            }
            return (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 px-5 py-4 text-xs text-rose-900">
                <div className="flex items-center gap-2.5">
                  <AlertTriangle size={18} className="text-rose-600 shrink-0" />
                  <div>
                    <p className="font-extrabold">
                      Urgent SLA Alert: {parts.join(" and ")} exceeded target response windows.
                    </p>
                    <p className="text-rose-700">
                      Prioritize overdue items below to restore your department SLA compliance.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {srOverdue > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab && onNavigateTab("service-requests")}
                      className="rounded-xl bg-[#971A28] px-3.5 py-2 font-bold text-white hover:bg-[#7E1420] cursor-pointer"
                    >
                      Open Overdue Requests →
                    </button>
                  )}
                  {fbOverdue > 0 && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab && onNavigateTab("feedback")}
                      className="rounded-xl bg-rose-700 px-3.5 py-2 font-bold text-white hover:bg-rose-800 cursor-pointer"
                    >
                      Resolve Overdue Inquiries →
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Department Case Volume Chart + Plain-Language Action Queue */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#971A28]">
                    14-Day Case Volume Trend
                  </span>
                  <h3 className="text-base font-semibold text-stone-900">
                    Daily E-Services, Visits &amp; Inquiries
                  </h3>
                </div>
                <span className="rounded-full bg-rose-50 border border-rose-200/70 px-3 py-0.5 text-[11px] font-bold text-[#971A28] whitespace-nowrap shrink-0">
                  Last 14 Days
                </span>
              </div>

              <AreaBarComboChart
                data={overviewStats?.dailyActivity || []}
                height={190}
                gradientId="officerTrendFill"
                strokeId="officerTrendStroke"
                unitLabel="cases"
              />
            </div>

            <div className="lg:col-span-5 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-stone-900">
                    Your Action Queue Today
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Click any desk below to process waiting items
                  </p>
                </div>
              </div>

              <div className="space-y-2.5">
                {[
                  {
                    label: "Citizen E-Services",
                    count: `${overviewStats?.serviceRequests?.pending ?? 0} waiting`,
                    detail: `${overviewStats?.serviceRequests?.completed ?? 0} completed of ${overviewStats?.serviceRequests?.total ?? 0}${overviewStats?.serviceRequests?.avgResolutionHours !== null && overviewStats?.serviceRequests?.avgResolutionHours !== undefined ? ` • Avg ${overviewStats.serviceRequests.avgResolutionHours}h resolution` : ""}`,
                    tab: "service-requests",
                    urgent:
                      (overviewStats?.serviceRequests?.pending ?? 0) > 0 ||
                      (overviewStats?.serviceRequests?.overdueCount ?? 0) > 0,
                  },
                  {
                    label: "Citizen Inquiries (72h SLA)",
                    count:
                      (overviewStats?.feedback?.overdueSla ?? 0) > 0
                        ? `${overviewStats.feedback.overdueSla} overdue`
                        : `${overviewStats?.feedback?.open ?? 0} open`,
                    detail: `${overviewStats?.feedback?.responded ?? 0} answered of ${overviewStats?.feedback?.total ?? 0}`,
                    tab: "feedback",
                    urgent: (overviewStats?.feedback?.overdueSla ?? 0) > 0,
                  },
                  {
                    label: "Job Applicant Screening",
                    count: `${overviewStats?.vacancies?.unscreenedApps ?? 0} unscreened`,
                    detail: `${overviewStats?.vacancies?.openCount ?? 0} open vacancies`,
                    tab: "vacancies",
                    urgent: (overviewStats?.vacancies?.unscreenedApps ?? 0) > 0,
                  },
                  {
                    label: "Procurement Bid Evaluation",
                    count: `${overviewStats?.procurement?.unreviewedBids ?? 0} queued`,
                    detail: `${overviewStats?.procurement?.openTenders ?? 0} open tenders`,
                    tab: "procurement",
                    urgent: (overviewStats?.procurement?.unreviewedBids ?? 0) > 0,
                  },
                ].map((q) => (
                  <button
                    key={q.tab}
                    type="button"
                    onClick={() => onNavigateTab && onNavigateTab(q.tab)}
                    className="w-full rounded-2xl border border-stone-200/80 bg-[#F8F7F5] hover:bg-rose-50/40 hover:border-rose-200 px-4 py-3 flex items-center justify-between gap-3 text-left transition cursor-pointer"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900">{q.label}</p>
                      <p className="text-xs text-stone-500 truncate mt-0.5">{q.detail}</p>
                    </div>
                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${
                        q.urgent
                          ? "bg-rose-50 text-rose-700 border-rose-200"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200"
                      }`}
                    >
                      {q.count} →
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          <WoredaScorecardPanel canOpenQueues={true} onNavigateTab={onNavigateTab} />

          {/* Department Schedule Calendar + Day Agenda */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <ScheduleCalendar
                mode="schedule"
                title="Department Schedule Calendar"
                selectedDate={selectedScheduleDate}
                onSelectDate={setSelectedScheduleDate}
                events={scheduleEvents}
              />
            </div>
            <div className="lg:col-span-5 rounded-3xl border border-stone-200 bg-white p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between border-b border-stone-100 pb-2.5">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#971A28]">
                    Agenda for {selectedScheduleDate}
                  </p>
                  <h3 className="text-sm font-extrabold text-stone-900">
                    Visits &amp; Interviews
                  </h3>
                </div>
                <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[11px] font-bold text-stone-700">
                  {selectedDayAgenda.length}
                </span>
              </div>
              {selectedDayAgenda.length === 0 ? (
                <p className="py-6 text-center text-xs text-stone-400">
                  No scheduled office visits or interviews on {selectedScheduleDate}.
                </p>
              ) : (
                <div className="max-h-64 space-y-2 overflow-y-auto">
                  {selectedDayAgenda.map((ev, idx) => (
                    <div key={`${ev.code}-${idx}`} className="rounded-xl border border-stone-200 bg-stone-50 p-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[10px] font-bold text-[#971A28]">{ev.code}</span>
                        <span className="text-[10px] font-bold text-stone-600">{formatStatusText(ev.status)}</span>
                      </div>
                      <p className="font-bold text-stone-900 mt-0.5">{ev.title}</p>
                      <p className="text-[11px] text-stone-500">{ev.subLabel}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-medium text-stone-900">
                  Recent Citizen Applications
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab("service-requests")}
                  className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                >
                  Open Full Queue →
                </button>
              </div>
              {serviceRequestsList.length === 0 ? (
                <p className="text-xs text-stone-400 py-4">No applications submitted to your desk yet.</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {serviceRequestsList.slice(0, 5).map((r) => (
                    <div key={r.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-stone-900 truncate">{r.service_title}</p>
                        <p className="text-stone-500 truncate">
                          {r.reference_code} • {r.applicant_name}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-[10px] font-bold shrink-0">
                        {formatStatusText(r.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-medium text-stone-900">
                  Upcoming Scheduled Office Visits
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateTab && onNavigateTab("appointments")}
                  className="text-xs font-medium text-rose-700 hover:underline cursor-pointer"
                >
                  Manage Slots →
                </button>
              </div>
              {appointmentsList.length === 0 ? (
                <p className="text-xs text-stone-400 py-4">No scheduled office visits queued yet.</p>
              ) : (
                <div className="divide-y divide-stone-100">
                  {appointmentsList.slice(0, 5).map((a) => (
                    <div key={a.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-stone-900 truncate">{a.citizen_name}</p>
                        <p className="text-stone-500 truncate">
                          {formatEcDate(a.appointment_date, apiLang)} • {a.time_slot}
                        </p>
                      </div>
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 text-sky-800 text-[10px] font-bold shrink-0">
                        {formatStatusText(a.status)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
