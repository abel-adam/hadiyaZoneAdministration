import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Settings,
  Loader2,
  RefreshCw,
  TrendingUp,
  Clock,
  ShieldCheck,
  CheckCircle2,
  FileText,
  Newspaper,
  Megaphone,
  Sparkles,
  Building2,
  Users,
  MessageSquare,
  Activity,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.06,
    },
  },
};

const cardVariants = {
  hidden: { opacity: 0, y: 16 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] },
  },
};

/**
 * Enterprise Dashboard Overview (`DashboardOverview.jsx`)
 * Warm, organic rounded-3xl card system over #F8F7F5 with zero blue colors,
 * 1Y yearly timeframe analytics, and full Framer Motion animations.
 */
export default function DashboardOverview({ onNavigateTab }) {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [contents, setContents] = useState([]);
  const [offices, setOffices] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [timeRange, setTimeRange] = useState("30d"); // '7d' | '30d' | '1y' | 'all'
  const [chartMetric, setChartMetric] = useState("ALL");
  const [hoveredDataPoint, setHoveredDataPoint] = useState(null);
  const [lastRefreshedAt, setLastRefreshedAt] = useState(new Date());

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const isSuperAdmin = user?.role === "SUPER_ADMIN";
      const canViewAudit = isSuperAdmin || user?.role === "APPROVER";
      const results = await Promise.allSettled([
        portalApi.getAdminContents(),
        portalApi.getOffices(),
        isSuperAdmin ? portalApi.getUsers() : Promise.resolve({ data: { data: [] } }),
        isSuperAdmin ? portalApi.getFeedbackList() : Promise.resolve({ data: { data: [] } }),
        canViewAudit ? portalApi.getAuditLogs() : Promise.resolve({ data: { data: [] } }),
      ]);

      if (results[0].status === "fulfilled") {
        setContents(results[0].value.data?.data || []);
      }
      if (results[1].status === "fulfilled") {
        setOffices(results[1].value.data?.data || []);
      }
      if (results[2].status === "fulfilled") {
        setUsersList(results[2].value.data?.data || []);
      }
      if (results[3].status === "fulfilled") {
        setFeedbackList(results[3].value.data?.data || []);
      }
      if (results[4].status === "fulfilled") {
        setAuditLogs(results[4].value.data?.data || []);
      }
      setLastRefreshedAt(new Date());
    } catch (err) {
      console.error("Error loading dashboard metrics:", err);
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Derived metrics
  const activeUsersCount = useMemo(
    () => usersList.filter((u) => u.status === "ACTIVE").length || usersList.length,
    [usersList]
  );
  const publishedItems = useMemo(
    () => contents.filter((c) => c.status === "PUBLISHED"),
    [contents]
  );
  const pendingItems = useMemo(
    () => contents.filter((c) => c.status === "PENDING_REVIEW"),
    [contents]
  );
  const draftItems = useMemo(
    () => contents.filter((c) => c.status === "DRAFT"),
    [contents]
  );

  const newsCount = useMemo(
    () => contents.filter((c) => c.content_type === "NEWS").length,
    [contents]
  );
  const noticeCount = useMemo(
    () => contents.filter((c) => c.content_type === "ANNOUNCEMENT").length,
    [contents]
  );
  const eventCount = useMemo(
    () => contents.filter((c) => c.content_type === "EVENT").length,
    [contents]
  );
  const initiativeCount = useMemo(
    () => contents.filter((c) => c.content_type === "INITIATIVE").length,
    [contents]
  );
  const officesCount = offices.length;

  const unreadFeedbackCount = useMemo(
    () => feedbackList.filter((f) => f.status === "NEW").length,
    [feedbackList]
  );
  const resolvedFeedbackCount = useMemo(
    () =>
      feedbackList.filter((f) =>
        ["RESPONDED", "CLOSED", "REVIEWED", "ARCHIVED"].includes(f.status),
      ).length,
    [feedbackList]
  );

  const approvalRatePercent = useMemo(() => {
    const totalDecisions = publishedItems.length + pendingItems.length;
    if (totalDecisions === 0) return 100;
    return Math.round((publishedItems.length / totalDecisions) * 100);
  }, [publishedItems.length, pendingItems.length]);

  const typeDistribution = useMemo(() => {
    const items = [
      {
        label: "News Articles",
        count: newsCount,
        type: "news",
        bg: "bg-gradient-to-r from-rose-500 to-red-600",
      },
      {
        label: "Notices & Bids",
        count: noticeCount,
        type: "announcements",
        bg: "bg-gradient-to-r from-amber-500 to-orange-500",
      },
      {
        label: "Public Events",
        count: eventCount,
        type: "events",
        bg: "bg-gradient-to-r from-emerald-500 to-teal-500",
      },
      {
        label: "Initiatives",
        count: initiativeCount,
        type: "initiatives",
        bg: "bg-gradient-to-r from-stone-600 to-stone-800",
      },
    ];

    const total = items.reduce((a, b) => a + b.count, 0) || 1;
    return items.map((i) => ({
      ...i,
      percentage: Math.round((i.count / total) * 100),
    }));
  }, [newsCount, noticeCount, eventCount, initiativeCount]);

  // Velocity chart series supporting 7d, 30d, 1y (12 months), and all
  const velocityChartData = useMemo(() => {
    const now = new Date();
    const sourceContents =
      chartMetric === "ALL"
        ? contents
        : contents.filter((c) => c.content_type === chartMetric);

    // 1 Year view: 12 monthly buckets
    if (timeRange === "1y") {
      const months = [];
      for (let i = 11; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        const label = d.toLocaleDateString("en-US", { month: "short" });
        const count = sourceContents.filter((c) => {
          if (!c.created_at) return false;
          const cd = new Date(c.created_at);
          const cym = `${cd.getFullYear()}-${String(cd.getMonth() + 1).padStart(2, "0")}`;
          return cym === ym;
        }).length;
        months.push({ date: ym, label, count });
      }
      return months;
    }

    // All-time view: group by month or day across all records
    if (timeRange === "all") {
      const grouped = {};
      const sorted = [...sourceContents]
        .filter((c) => c.created_at)
        .sort((a, b) => new Date(a.created_at) - new Date(b.created_at));

      sorted.forEach((c) => {
        const d = new Date(c.created_at);
        const key = `${d.toLocaleDateString("en-US", { month: "short" })} '${String(d.getFullYear()).slice(-2)}`;
        grouped[key] = (grouped[key] || 0) + 1;
      });

      const entries = Object.entries(grouped).slice(-12);
      if (entries.length >= 2) {
        return entries.map(([label, count]) => ({ label, count }));
      }
    }

    // 7d or 30d daily buckets
    const days = timeRange === "7d" ? 7 : 30;
    const points = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split("T")[0];
      const label = d.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });

      const count = sourceContents.filter((c) => {
        if (!c.created_at) return false;
        const cDate = new Date(c.created_at).toISOString().split("T")[0];
        return cDate === dateStr;
      }).length;

      points.push({ date: dateStr, label, count });
    }

    const totalCount = points.reduce((a, b) => a + b.count, 0);
    if (totalCount === 0 && sourceContents.length > 0) {
      const groupedByDate = {};
      sourceContents.forEach((c) => {
        const m = c.created_at
          ? new Date(c.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric" })
          : "Archive";
        groupedByDate[m] = (groupedByDate[m] || 0) + 1;
      });

      return Object.entries(groupedByDate).slice(-8).map(([label, count]) => ({
        label,
        count,
      }));
    }

    if (points.length > 14) {
      const step = Math.ceil(points.length / 10);
      const sampled = [];
      for (let i = 0; i < points.length; i += step) {
        const slice = points.slice(i, i + step);
        const sum = slice.reduce((a, b) => a + b.count, 0);
        sampled.push({
          label: slice[0].label,
          count: sum,
        });
      }
      return sampled;
    }

    return points;
  }, [contents, timeRange, chartMetric]);

  const officeContributions = useMemo(() => {
    const counts = {};
    contents.forEach((c) => {
      const officeName = c.office_name || "Zone Communication Affairs";
      counts[officeName] = (counts[officeName] || 0) + 1;
    });

    const sorted = Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);

    if (sorted.length === 0 && offices.length > 0) {
      return offices.slice(0, 5).map((o) => ({
        name: o.office_name,
        count: 0,
      }));
    }

    return sorted.slice(0, 5);
  }, [contents, offices]);

  const maxContribution = useMemo(() => {
    return Math.max(...officeContributions.map((o) => o.count), 1);
  }, [officeContributions]);

  const maxChartVal = useMemo(() => {
    return Math.max(...velocityChartData.map((d) => d.count), 4);
  }, [velocityChartData]);

  const roleConsoleLabel =
    user?.role === "APPROVER"
      ? "Content Approval Console"
      : user?.role === "EDITOR"
        ? "Editorial Console"
        : "System Administration Console";

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5 pb-10"
    >
      {/* 1. Crisp Organic Hero Banner */}
      <motion.div
        variants={cardVariants}
        className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
      >
        <div className="relative z-10">
          <h1 className="text-2xl sm:text-[28px] font-medium text-stone-900 tracking-tight">
            System Overview
          </h1>
          <p className="text-sm text-[#525B65] mt-1 max-w-xl leading-relaxed font-normal">
            Monitor platform performance, editorial workflows, and government communications across Hadiya Zone.
          </p>
        </div>

        {/* Pill-shaped Action Controls - System Settings right next to Add Administrator */}
        <div className="relative z-10 flex flex-row items-center gap-2.5 shrink-0">
          {user?.role === "SUPER_ADMIN" && (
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

          {user?.role === "EDITOR" && (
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
          )}

          {user?.role === "APPROVER" && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigateTab && onNavigateTab("approvals")}
              className="inline-flex items-center gap-2 px-4.5 py-2.5 rounded-full bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-sm font-medium shadow-sm transition cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Review Queue ({pendingItems.length})</span>
            </motion.button>
          )}

          <motion.button
            type="button"
            whileHover={{ rotate: 90 }}
            whileTap={{ scale: 0.92 }}
            transition={{ duration: 0.2 }}
            onClick={fetchDashboardData}
            title="Refresh metrics"
            className="p-2.5 rounded-full bg-white border border-stone-200/90 text-stone-500 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50/40 transition cursor-pointer shadow-2xs"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin text-rose-600" : ""}`} />
          </motion.button>
        </div>
      </motion.div>

      {/* 2. Top Crisp Clear KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* KPI 1: Published Content */}
        <motion.div
          variants={cardVariants}
          whileHover={{ y: -5, transition: { duration: 0.2 } }}
          whileTap={{ scale: 0.99 }}
          onClick={() => onNavigateTab && onNavigateTab("news")}
          className="relative overflow-hidden bg-white rounded-3xl border border-rose-200 p-5 shadow-[0_6px_24px_-10px_rgba(225,29,72,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(225,29,72,0.22)] hover:border-rose-400 transition-colors cursor-pointer group flex flex-col justify-between"
        >
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-stone-600">
                Published Content
              </span>
              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-600 to-red-700 text-white flex items-center justify-center shadow-md shadow-rose-500/25 group-hover:scale-110 transition-transform">
                <FileText className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 mt-3">
              <span className="text-3xl font-medium text-stone-900 tracking-tight">
                {loading ? <Loader2 className="w-6 h-6 animate-spin text-stone-500" /> : publishedItems.length}
              </span>
              <span className="inline-flex items-center text-xs font-normal text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full border border-emerald-300">
                <TrendingUp className="w-3 h-3 mr-1" /> +14.2%
              </span>
            </div>

            <p className="text-[13px] text-stone-600 font-normal mt-2">
              {newsCount} News • {noticeCount} Notices • {initiativeCount} Initiatives
            </p>
          </div>

          <div className="relative z-10 mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
            <span className="text-stone-600 font-normal">Public visibility</span>
            <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 font-medium">
              {contents.length > 0 ? Math.round((publishedItems.length / contents.length) * 100) : 100}% active
            </span>
          </div>
        </motion.div>

        {/* KPI 2: Approval Queue */}
        <motion.div
          variants={cardVariants}
          whileHover={{ y: -5, transition: { duration: 0.2 } }}
          whileTap={{ scale: 0.99 }}
          onClick={() => onNavigateTab && onNavigateTab("approvals")}
          className="relative overflow-hidden bg-white rounded-3xl border border-amber-200 p-5 shadow-[0_6px_24px_-10px_rgba(245,158,11,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(245,158,11,0.22)] hover:border-amber-400 transition-colors cursor-pointer group flex flex-col justify-between"
        >
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-stone-600">
                Approval Queue
              </span>
              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md shadow-amber-500/25 group-hover:scale-110 transition-transform">
                <ShieldCheck className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 mt-3">
              <span className="text-3xl font-medium text-stone-900 tracking-tight">
                {loading ? <Loader2 className="w-6 h-6 animate-spin text-stone-500" /> : pendingItems.length}
              </span>
              <span
                className={`text-xs font-normal px-2.5 py-0.5 rounded-full border ${
                  pendingItems.length > 0
                    ? "bg-rose-100 text-rose-800 border-rose-300"
                    : "bg-emerald-100 text-emerald-800 border-emerald-300"
                }`}
              >
                {pendingItems.length > 0 ? "Action Required" : "Up to date"}
              </span>
            </div>

            <p className="text-[13px] text-stone-600 font-normal mt-2">
              {draftItems.length} Drafts • {pendingItems.length} Awaiting Review
            </p>
          </div>

          <div className="relative z-10 mt-4 pt-3 border-t border-stone-100">
            <div className="flex justify-between text-xs mb-1.5">
              <span className="text-stone-600 font-normal">Approval Rate</span>
              <span className="font-medium text-amber-800">{approvalRatePercent}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-stone-200 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${approvalRatePercent}%` }}
                transition={{ duration: 0.7, ease: "easeOut", delay: 0.2 }}
                className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-600"
              />
            </div>
          </div>
        </motion.div>

        {/* KPI 3: Registered Staff */}
        <motion.div
          variants={cardVariants}
          whileHover={{ y: -5, transition: { duration: 0.2 } }}
          whileTap={{ scale: 0.99 }}
          onClick={() => onNavigateTab && onNavigateTab("users")}
          className="relative overflow-hidden bg-white rounded-3xl border border-emerald-200 p-5 shadow-[0_6px_24px_-10px_rgba(16,185,129,0.14)] hover:shadow-[0_18px_36px_-12px_rgba(16,185,129,0.22)] hover:border-emerald-400 transition-colors cursor-pointer group flex flex-col justify-between"
        >
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-stone-600">
                Registered Staff
              </span>
              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shadow-md shadow-emerald-500/25 group-hover:scale-110 transition-transform">
                <Users className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 mt-3">
              <span className="text-3xl font-medium text-stone-900 tracking-tight">
                {loading ? <Loader2 className="w-6 h-6 animate-spin text-stone-500" /> : usersList.length}
              </span>
              <span className="text-xs font-normal text-stone-800 bg-stone-200/80 px-2.5 py-0.5 rounded-full">
                {officesCount} Offices
              </span>
            </div>

            <p className="text-[13px] text-stone-600 font-normal mt-2">
              {activeUsersCount} Active Accounts • RBAC Enabled
            </p>
          </div>

          <div className="relative z-10 mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
            <span className="text-stone-600 font-normal">Directory Coverage</span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-medium">
              All Sectors Active
            </span>
          </div>
        </motion.div>

        {/* KPI 4: Citizen Feedback */}
        <motion.div
          variants={cardVariants}
          whileHover={{ y: -5, transition: { duration: 0.2 } }}
          whileTap={{ scale: 0.99 }}
          onClick={() => onNavigateTab && onNavigateTab("feedback")}
          className="relative overflow-hidden bg-white rounded-3xl border border-stone-300 p-5 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.10)] hover:shadow-[0_18px_36px_-12px_rgba(28,25,23,0.18)] hover:border-stone-400 transition-colors cursor-pointer group flex flex-col justify-between"
        >
          <div className="relative z-10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-wider text-stone-600">
                Citizen Feedback
              </span>
              <span className="w-10 h-10 rounded-full bg-gradient-to-br from-[#2B2724] to-[#1A1816] text-amber-300 flex items-center justify-center shadow-md shadow-stone-800/20 group-hover:scale-110 transition-transform">
                <MessageSquare className="w-4 h-4" />
              </span>
            </div>

            <div className="flex items-baseline gap-2.5 mt-3">
              <span className="text-3xl font-medium text-stone-900 tracking-tight">
                {loading ? <Loader2 className="w-6 h-6 animate-spin text-stone-500" /> : feedbackList.length}
              </span>
              <span
                className={`text-xs font-normal px-2.5 py-0.5 rounded-full border ${
                  unreadFeedbackCount > 0
                    ? "bg-rose-100 text-rose-800 border-rose-300"
                    : "bg-emerald-100 text-emerald-800 border-emerald-300"
                }`}
              >
                {unreadFeedbackCount} Unread
              </span>
            </div>

            <p className="text-[13px] text-stone-600 font-normal mt-2">
              {resolvedFeedbackCount} Inquiries Addressed
            </p>
          </div>

          <div className="relative z-10 mt-4 pt-3 border-t border-stone-100 flex items-center justify-between text-xs">
            <span className="text-stone-600 font-normal">Response Rate</span>
            <span className="px-2.5 py-0.5 rounded-full bg-stone-200 text-stone-900 font-medium">
              {feedbackList.length > 0
                ? `${Math.round((resolvedFeedbackCount / feedbackList.length) * 100)}%`
                : "100%"}
            </span>
          </div>
        </motion.div>
      </div>

      {/* 3. Analytics & Overview Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (8 cols): Publication Velocity */}
        <motion.div
          variants={cardVariants}
          className="lg:col-span-8 bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h2 className="text-lg font-medium text-stone-900 tracking-tight">
                  Publication Velocity & Activity
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/60 text-xs font-medium uppercase">
                  Analytics
                </span>
              </div>
              <p className="text-sm text-stone-500 mt-0.5 font-normal">
                Volume of published articles, announcements, and official notices
              </p>
            </div>

            {/* Timeframe Pills including Year (1Y) */}
            <div className="flex items-center gap-2">
              <div className="inline-flex rounded-full bg-[#F8F7F5] p-1 text-xs font-normal text-stone-600 border border-stone-200/70">
                {[
                  { id: "7d", label: "7D" },
                  { id: "30d", label: "30D" },
                  { id: "1y", label: "1Y" },
                  { id: "all", label: "All" },
                ].map((tf) => {
                  const isActive = timeRange === tf.id;
                  return (
                    <button
                      key={tf.id}
                      type="button"
                      onClick={() => setTimeRange(tf.id)}
                      className={`relative px-3 py-1 rounded-full transition-colors cursor-pointer ${
                        isActive
                          ? "text-rose-700 font-medium"
                          : "hover:text-stone-900 font-normal"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="velocityTimePill"
                          transition={{ type: "spring", stiffness: 400, damping: 30 }}
                          className="absolute inset-0 rounded-full bg-white shadow-xs"
                        />
                      )}
                      <span className="relative z-10">{tf.label}</span>
                    </button>
                  );
                })}
              </div>

              <select
                value={chartMetric}
                onChange={(e) => setChartMetric(e.target.value)}
                className="text-sm font-normal bg-[#F8F7F5] border border-stone-200 rounded-full px-3.5 py-1.5 text-stone-700 cursor-pointer focus:outline-none focus:border-amber-500"
              >
                <option value="ALL">All Modules</option>
                <option value="NEWS">News Articles</option>
                <option value="ANNOUNCEMENT">Announcements</option>
                <option value="EVENT">Public Events</option>
                <option value="INITIATIVE">Initiatives</option>
              </select>
            </div>
          </div>

          {/* Animated SVG Velocity Chart */}
          <div className="relative pt-3">
            <div className="h-52 w-full relative">
              <svg className="w-full h-full overflow-visible" viewBox="0 0 700 200" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="velocityFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#E11D48" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.0" />
                  </linearGradient>
                  <linearGradient id="velocityStroke" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#E11D48" />
                    <stop offset="50%" stopColor="#EA580C" />
                    <stop offset="100%" stopColor="#D97706" />
                  </linearGradient>
                </defs>

                {[0, 50, 100, 150].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2="700"
                    y2={y}
                    stroke="#F5F3F0"
                    strokeWidth="1"
                    strokeDasharray="4 4"
                  />
                ))}

                {(() => {
                  if (velocityChartData.length === 0) return null;
                  const stepX = 700 / (velocityChartData.length - 1 || 1);
                  const points = velocityChartData.map((pt, idx) => {
                    const x = idx * stepX;
                    const y = 170 - (pt.count / maxChartVal) * 130;
                    return { x, y, pt };
                  });

                  const dCurve = points.reduce((acc, curr, idx) => {
                    if (idx === 0) return `M ${curr.x} ${curr.y}`;
                    const prev = points[idx - 1];
                    const cx = (prev.x + curr.x) / 2;
                    return `${acc} C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
                  }, "");

                  const dArea = `${dCurve} L 700 180 L 0 180 Z`;
                  const animKey = `${timeRange}-${chartMetric}-${points.length}`;

                  return (
                    <g key={animKey}>
                      <motion.path
                        d={dArea}
                        fill="url(#velocityFill)"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.6, delay: 0.2 }}
                      />
                      <motion.path
                        d={dCurve}
                        fill="none"
                        stroke="url(#velocityStroke)"
                        strokeWidth="2.75"
                        strokeLinecap="round"
                        initial={{ pathLength: 0, opacity: 0.4 }}
                        animate={{ pathLength: 1, opacity: 1 }}
                        transition={{ duration: 0.85, ease: "easeOut" }}
                      />
                      {points.map((p, idx) => (
                        <g
                          key={idx}
                          className="cursor-pointer"
                          onMouseEnter={() => setHoveredDataPoint(p.pt)}
                          onMouseLeave={() => setHoveredDataPoint(null)}
                        >
                          <motion.circle
                            cx={p.x}
                            cy={p.y}
                            r="4.5"
                            initial={{ scale: 0, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            transition={{ delay: 0.15 + idx * 0.03, duration: 0.25 }}
                            whileHover={{ scale: 1.5 }}
                            className="fill-white stroke-rose-600 stroke-2"
                          />
                        </g>
                      ))}
                    </g>
                  );
                })()}
              </svg>

              <AnimatePresence>
                {hoveredDataPoint && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.95 }}
                    transition={{ duration: 0.15 }}
                    className="absolute top-2 right-4 bg-[#24211E] text-white px-3.5 py-2 rounded-2xl text-xs shadow-xl border border-white/10 font-normal"
                  >
                    <span className="font-medium text-amber-300">{hoveredDataPoint.count} records</span>
                    <span className="text-stone-300 ml-1.5">in {hoveredDataPoint.label}</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="flex justify-between text-[11px] font-normal text-stone-400 pt-3 border-t border-stone-100 gap-1">
              {velocityChartData.map((pt, idx) => (
                <span key={idx} className="truncate">
                  {pt.label}
                </span>
              ))}
            </div>
          </div>

          {/* Module Content Breakdown */}
          <div className="pt-4 border-t border-stone-100">
            <div className="flex items-center justify-between mb-3">
              <span className="text-sm font-medium text-stone-900">
                Content Modules
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("news")}
                className="text-sm font-normal text-rose-600 hover:text-rose-700 transition cursor-pointer"
              >
                Manage all modules →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {typeDistribution.map((item, idx) => (
                <motion.div
                  key={item.label}
                  whileHover={{ y: -2 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => onNavigateTab && onNavigateTab(item.type)}
                  className="p-3.5 rounded-2xl bg-[#F8F7F5] hover:bg-white border border-stone-200/70 hover:border-amber-300 hover:shadow-xs transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-stone-800 truncate">{item.label}</span>
                    <span className="font-normal text-stone-500 text-xs">{item.count}</span>
                  </div>
                  <div className="w-full h-1.5 rounded-full bg-stone-200/80 overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.max(8, item.percentage)}%` }}
                      transition={{ duration: 0.65, delay: 0.1 + idx * 0.08, ease: "easeOut" }}
                      className={`h-full rounded-full ${item.bg}`}
                    />
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </motion.div>

        {/* Right Column (4 cols): Sector Contribution & Approvals */}
        <div className="lg:col-span-4 space-y-5">
          {/* Sector Contribution */}
          <motion.div
            variants={cardVariants}
            className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
          >
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-base font-medium text-stone-900 tracking-tight">
                  Sector Contribution
                </h3>
                <p className="text-xs text-stone-400 mt-0.5 font-normal">
                  Content published by directorates
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("offices")}
                className="text-sm font-normal text-rose-600 hover:underline cursor-pointer"
              >
                Directory →
              </button>
            </div>

            <div className="space-y-3.5">
              {officeContributions.map((office, idx) => {
                const percent = Math.round((office.count / maxContribution) * 100);
                return (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-normal text-stone-800 truncate max-w-[165px]">
                        {office.name}
                      </span>
                      <span className="font-medium text-stone-900 text-xs">
                        {office.count} {office.count === 1 ? "record" : "records"}
                      </span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-stone-100 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(10, percent)}%` }}
                        transition={{ duration: 0.65, delay: 0.15 + idx * 0.08, ease: "easeOut" }}
                        className={`h-full rounded-full ${
                          idx === 0
                            ? "bg-gradient-to-r from-rose-500 to-amber-500"
                            : "bg-stone-600"
                        }`}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </motion.div>

          {/* Pending Approvals */}
          <motion.div
            variants={cardVariants}
            className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <h3 className="text-base font-medium text-stone-900 tracking-tight">
                  Pending Approvals
                </h3>
                {pendingItems.length > 0 && (
                  <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-medium">
                    {pendingItems.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("approvals")}
                className="text-sm font-normal text-rose-600 hover:underline cursor-pointer"
              >
                Review All →
              </button>
            </div>

            <div className="space-y-2.5">
              {pendingItems.length === 0 ? (
                <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-[#F8F7F5] text-center border border-emerald-100/90">
                  <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
                  <p className="text-sm font-medium text-stone-800">Queue is clear</p>
                  <p className="text-xs text-stone-400 mt-0.5 font-normal">
                    No articles or notices awaiting review
                  </p>
                </div>
              ) : (
                pendingItems.slice(0, 3).map((item) => (
                  <motion.div
                    key={item.id}
                    whileHover={{ x: 3 }}
                    onClick={() => onNavigateTab && onNavigateTab("approvals")}
                    className="p-3.5 rounded-2xl bg-[#F8F7F5] hover:bg-rose-50/50 border border-stone-200/60 hover:border-rose-200 transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium uppercase bg-rose-100 text-rose-700">
                        {item.content_type}
                      </span>
                      <span className="text-xs text-stone-400 font-normal">
                        {item.created_at ? new Date(item.created_at).toLocaleDateString() : "Pending"}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-stone-900 line-clamp-1">
                      {item.title}
                    </p>
                    <p className="text-xs text-stone-500 mt-0.5 truncate font-normal">
                      By {item.author_name || "Staff Editor"} • {item.office_name || "Communication Office"}
                    </p>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        </div>
      </div>

      {/* 4. Bottom Activity Trail & Direct Shortcuts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column (7 cols): Audit Trail */}
        <motion.div
          variants={cardVariants}
          className="lg:col-span-7 bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
        >
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-medium text-stone-900 tracking-tight">
                Activity Audit Trail
              </h2>
              <p className="text-sm text-stone-500 mt-0.5 font-normal">
                Logs recorded for governance, security, and traceability
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab("audit")}
              className="text-sm font-normal text-rose-600 hover:underline cursor-pointer"
            >
              Full Log →
            </button>
          </div>

          <div className="divide-y divide-stone-100">
            {auditLogs.length === 0 ? (
              <div className="py-8 text-center text-stone-400">
                <Clock className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-stone-700">Audit system active</p>
                <p className="text-xs text-stone-400 mt-1 font-normal">
                  Administrative actions are recorded automatically.
                </p>
              </div>
            ) : (
              auditLogs.slice(0, 5).map((log, idx) => (
                <motion.div
                  key={log.id}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.1 + idx * 0.05, duration: 0.25 }}
                  className="py-3 flex items-start justify-between gap-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0 mt-0.5">
                      <Activity className="w-4 h-4 text-rose-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 tracking-tight">
                        {log.action ? log.action.replace(/_/g, " ") : "System Operation"}
                      </p>
                      {log.target_title && (
                        <p className="text-xs text-stone-600 truncate mt-0.5 font-normal">
                          {log.target_title}
                        </p>
                      )}
                      <p className="text-xs text-stone-400 mt-0.5 font-normal">
                        <span className="font-medium text-stone-700">{log.actor_name || "Admin"}</span>
                        {" "}• {log.actor_role || "SYSTEM"}
                      </p>
                    </div>
                  </div>

                  <span className="text-xs font-normal text-stone-400 whitespace-nowrap shrink-0">
                    {log.created_at
                      ? new Date(log.created_at).toLocaleDateString("en-US", {
                          month: "short",
                          day: "numeric",
                        })
                      : "Recent"}
                  </span>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>

        {/* Right Column (5 cols): Staff Administrators + Quick Shortcuts */}
        <div className="lg:col-span-5 space-y-5">
          {/* Active Administrators Card */}
          <motion.div
            variants={cardVariants}
            className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
          >
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-medium text-stone-900 tracking-tight">
                Staff Administrators
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("users")}
                className="text-sm font-normal text-rose-600 hover:underline cursor-pointer"
              >
                Manage Staff →
              </button>
            </div>

            <div className="space-y-2.5">
              {usersList.length === 0 ? (
                <p className="text-sm text-stone-400 py-4 text-center font-normal">
                  No staff accounts loaded.
                </p>
              ) : (
                usersList.slice(0, 4).map((staff) => (
                  <motion.div
                    key={staff.id}
                    whileHover={{ x: 3 }}
                    className="p-3 rounded-2xl bg-[#F8F7F5] hover:bg-amber-50/40 border border-stone-200/60 flex items-center justify-between gap-3 transition"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-stone-900 truncate">
                        {staff.full_name}
                      </p>
                      <p className="text-xs text-stone-500 truncate mt-0.5 font-normal">
                        {staff.office_name || "Zone Central Administration"}
                      </p>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium uppercase tracking-wider shrink-0 ${
                        staff.role_name === "SUPER_ADMIN"
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {staff.role_name}
                    </span>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>

          {/* Quick Shortcuts matching warm charcoal sidebar */}
          <motion.div
            variants={cardVariants}
            className="bg-gradient-to-br from-[#292624] via-[#211E1C] to-[#1A1816] rounded-3xl p-5 sm:p-6 text-white shadow-lg border border-stone-700/40"
          >
            <div className="flex items-center justify-between mb-2.5">
              <span className="text-xs font-medium uppercase tracking-wider text-amber-300">
                Quick Shortcuts
              </span>
              <Sparkles className="w-4 h-4 text-rose-400" />
            </div>
            <h4 className="text-base font-medium text-white mb-3.5">
              Administrative Navigation
            </h4>

            <div className="grid grid-cols-2 gap-2.5 text-sm font-normal">
              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("news")}
                className="p-3 rounded-2xl bg-[#2E2926] hover:bg-[#3A2426] text-left border border-stone-600/70 hover:border-rose-400/60 transition cursor-pointer"
              >
                <Newspaper className="w-4 h-4 text-rose-400 mb-1.5" />
                <span className="font-medium block text-white">News Articles</span>
                <span className="text-xs text-stone-300">Press Releases</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("announcements")}
                className="p-3 rounded-2xl bg-[#2E2926] hover:bg-[#3A2E20] text-left border border-stone-600/70 hover:border-amber-400/60 transition cursor-pointer"
              >
                <Megaphone className="w-4 h-4 text-amber-400 mb-1.5" />
                <span className="font-medium block text-white">Notices & Bids</span>
                <span className="text-xs text-stone-300">Public Tenders</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("offices")}
                className="p-3 rounded-2xl bg-[#2E2926] hover:bg-[#22352E] text-left border border-stone-600/70 hover:border-emerald-400/60 transition cursor-pointer"
              >
                <Building2 className="w-4 h-4 text-emerald-400 mb-1.5" />
                <span className="font-medium block text-white">Zone Offices</span>
                <span className="text-xs text-stone-300">Directorates</span>
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ scale: 1.03, y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigateTab && onNavigateTab("settings")}
                className="p-3 rounded-2xl bg-[#2E2926] hover:bg-[#3A3532] text-left border border-stone-600/70 hover:border-amber-300/60 transition cursor-pointer"
              >
                <Settings className="w-4 h-4 text-amber-300 mb-1.5" />
                <span className="font-medium block text-white">System Settings</span>
                <span className="text-xs text-stone-300">Website Config</span>
              </motion.button>
            </div>
          </motion.div>
        </div>
      </div>
    </motion.div>
  );
}
