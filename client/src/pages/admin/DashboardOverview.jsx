import React, { useState, useEffect, useCallback } from "react";
import { Plus, Settings, Loader2, RefreshCw } from "lucide-react";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

export default function DashboardOverview({ onNavigateTab }) {
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [contents, setContents] = useState([]);
  const [offices, setOffices] = useState([]);
  const [users, setUsers] = useState([]);
  const [feedbackList, setFeedbackList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);

  const fetchDashboardData = useCallback(async () => {
    setLoading(true);
    try {
      const results = await Promise.allSettled([
        portalApi.getAdminContents(),
        portalApi.getOffices(),
        portalApi.getUsers(),
        portalApi.getFeedbackList(),
        portalApi.getAuditLogs(),
      ]);

      if (results[0].status === "fulfilled") {
        setContents(results[0].value.data?.data || []);
      }
      if (results[1].status === "fulfilled") {
        setOffices(results[1].value.data?.data || []);
      }
      if (results[2].status === "fulfilled") {
        setUsers(results[2].value.data?.data || []);
      }
      if (results[3].status === "fulfilled") {
        setFeedbackList(results[3].value.data?.data || []);
      }
      if (results[4].status === "fulfilled") {
        setAuditLogs(results[4].value.data?.data || []);
      }
    } catch (err) {
      console.error("Error loading dashboard metrics:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

  // Dynamic calculations matching the design screenshot
  const activeUsersCount =
    users.filter((u) => u.status === "ACTIVE").length || users.length;
  const publishedItems = contents.filter((c) => c.status === "PUBLISHED");
  const pendingItems = contents.filter((c) => c.status === "PENDING_REVIEW");

  const newsCount = contents.filter((c) => c.content_type === "NEWS").length;
  const noticeCount = contents.filter(
    (c) => c.content_type === "ANNOUNCEMENT",
  ).length;
  const serviceCount = contents.filter(
    (c) => c.content_type === "SERVICE",
  ).length;
  const documentCount = contents.filter(
    (c) => c.content_type === "DOCUMENT",
  ).length;
  const officesCount = offices.length;

  const unreadFeedbackCount = feedbackList.filter(
    (f) => f.status === "NEW",
  ).length;

  // Progress bar helper
  const getBarWidth = (count, max = 12) => {
    if (!count) return "8%";
    return `${Math.min(100, Math.max(12, Math.round((count / max) * 100)))}%`;
  };

  const roleConsoleLabel =
    user?.role === "APPROVER"
      ? "CONTENT APPROVAL & QUALITY ASSURANCE CONSOLE"
      : user?.role === "EDITOR"
        ? "EDITORIAL & MEDIA PUBLISHING CONSOLE"
        : "SYSTEM ADMINISTRATION CONSOLE";

  const firstNameGreeting = user?.fullName || "Ato Bereket";

  return (
    <div className="space-y-6">
      {/* Top Greeting Banner (Exact match to screenshot) */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-7 shadow-sm flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span className="text-[11px] font-bold uppercase tracking-widest text-gray-500">
              {roleConsoleLabel}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#141414] tracking-tight">
            Good morning, {firstNameGreeting}
          </h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Monitor platform activity, manage staff accounts, and oversee portal
            configuration.
          </p>
        </div>

        {/* Action Buttons on the Right */}
        <div className="flex flex-wrap items-center gap-3">
          {user?.role === "SUPER_ADMIN" && (
            <>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("users")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141414] hover:bg-[#262626] text-white text-xs font-bold shadow-sm transition"
              >
                <Plus className="w-4 h-4 text-[#E89C30]" />
                Add Administrator
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("settings")}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#141414] text-xs font-bold transition"
              >
                <Settings className="w-4 h-4 text-gray-600" />
                System Settings
              </button>
            </>
          )}

          {user?.role === "EDITOR" && (
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab("news")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#141414] hover:bg-[#262626] text-white text-xs font-bold shadow-sm transition"
            >
              <Plus className="w-4 h-4 text-[#E89C30]" />
              Create New Content
            </button>
          )}

          {user?.role === "APPROVER" && (
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab("approvals")}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E89C30] hover:bg-[#d68b22] text-[#141414] text-xs font-bold shadow-sm transition"
            >
              Inspect Approval Queue ({pendingItems.length})
            </button>
          )}

          <button
            type="button"
            onClick={fetchDashboardData}
            title="Refresh live database metrics"
            className="p-2.5 rounded-xl border border-gray-200 text-gray-500 hover:text-[#141414] hover:bg-gray-50 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* 4 Colored-Border KPI Cards (Exact match to screenshot) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Registered Staff */}
        <div
          onClick={() => onNavigateTab && onNavigateTab("users")}
          className="bg-white rounded-2xl border border-gray-300 p-5 shadow-sm hover:shadow-md transition cursor-pointer"
        >
          <p className="text-xs font-semibold text-gray-500">
            Registered Staff
          </p>
          <p className="text-3xl font-extrabold text-[#141414] mt-2">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
            ) : (
              users.length
            )}
          </p>
          <p className="text-xs text-gray-500 mt-2">
            {activeUsersCount} Active Accounts
          </p>
        </div>

        {/* Card 2: Published Content (Teal/Emerald Border) */}
        <div
          onClick={() => onNavigateTab && onNavigateTab("news")}
          className="bg-white rounded-2xl border border-emerald-400 p-5 shadow-sm hover:shadow-md transition cursor-pointer"
        >
          <p className="text-xs font-semibold text-gray-500">
            Published Content
          </p>
          <p className="text-3xl font-extrabold text-[#141414] mt-2">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
            ) : (
              publishedItems.length
            )}
          </p>
          <p className="text-xs text-emerald-600 font-medium mt-2">
            {newsCount} News • {noticeCount} Notices
          </p>
        </div>

        {/* Card 3: Pending Approval (Gold/Amber Border) */}
        <div
          onClick={() => onNavigateTab && onNavigateTab("approvals")}
          className="bg-white rounded-2xl border border-[#E89C30] p-5 shadow-sm hover:shadow-md transition cursor-pointer"
        >
          <p className="text-xs font-semibold text-gray-500">
            Pending Approval
          </p>
          <p className="text-3xl font-extrabold text-[#141414] mt-2">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-[#E89C30]" />
            ) : (
              pendingItems.length
            )}
          </p>
          <p className="text-xs text-gray-600 mt-2">Awaiting Approver review</p>
        </div>

        {/* Card 4: Citizen Feedback (Rose/Red Border) */}
        <div
          onClick={() => onNavigateTab && onNavigateTab("feedback")}
          className="bg-white rounded-2xl border border-rose-300 p-5 shadow-sm hover:shadow-md transition cursor-pointer"
        >
          <p className="text-xs font-semibold text-gray-500">
            Citizen Feedback
          </p>
          <p className="text-3xl font-extrabold text-[#141414] mt-2">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-rose-500" />
            ) : (
              feedbackList.length
            )}
          </p>
          <p className="text-xs text-gray-500 mt-2">
            {unreadFeedbackCount} Unread inquiries
          </p>
        </div>
      </div>

      {/* Main Two-Column Grid (Left: Portal Content & Directory Status | Right: Administrator Accounts + Recent Activity) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 Cols): Portal Content & Directory Status */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="text-base font-extrabold text-[#141414]">
                Portal Content & Directory Status
              </h2>
              <p className="text-xs text-gray-500 mt-0.5">
                Live record counts across public portal modules
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab("news")}
              className="text-xs font-bold text-[#E89C30] hover:underline"
            >
              Manage Content →
            </button>
          </div>

          <div className="space-y-4">
            {/* Row 1: Official News Articles */}
            <div
              onClick={() => onNavigateTab && onNavigateTab("news")}
              className="p-4 rounded-xl bg-gray-50/80 border border-gray-100 hover:border-gray-200 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#141414] mb-2">
                <span>Official News Articles</span>
                <span>{newsCount} records</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#141414]"
                  style={{ width: getBarWidth(newsCount, 12) }}
                />
              </div>
            </div>

            {/* Row 2: Public Announcements & Bids */}
            <div
              onClick={() => onNavigateTab && onNavigateTab("announcements")}
              className="p-4 rounded-xl bg-gray-50/80 border border-gray-100 hover:border-gray-200 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#141414] mb-2">
                <span>Public Announcements & Bids</span>
                <span>{noticeCount} records</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#E89C30]"
                  style={{ width: getBarWidth(noticeCount, 10) }}
                />
              </div>
            </div>

            {/* Row 3: Government Sector Offices */}
            <div
              onClick={() => onNavigateTab && onNavigateTab("offices")}
              className="p-4 rounded-xl bg-gray-50/80 border border-gray-100 hover:border-gray-200 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#141414] mb-2">
                <span>Government Sector Offices</span>
                <span>{officesCount} records</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600"
                  style={{ width: getBarWidth(officesCount, 12) }}
                />
              </div>
            </div>

            {/* Row 4: Citizen Public Services */}
            <div
              onClick={() => onNavigateTab && onNavigateTab("services")}
              className="p-4 rounded-xl bg-gray-50/80 border border-gray-100 hover:border-gray-200 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#141414] mb-2">
                <span>Citizen Public Services</span>
                <span>{serviceCount} records</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-600"
                  style={{ width: getBarWidth(serviceCount, 10) }}
                />
              </div>
            </div>

            {/* Row 5: Downloadable PDF Documents */}
            <div
              onClick={() => onNavigateTab && onNavigateTab("documents")}
              className="p-4 rounded-xl bg-gray-50/80 border border-gray-100 hover:border-gray-200 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs font-bold text-[#141414] mb-2">
                <span>Downloadable PDF Documents</span>
                <span>{documentCount} records</span>
              </div>
              <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-rose-600"
                  style={{ width: getBarWidth(documentCount, 10) }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column (5 Cols): Administrator Accounts + Recent Administrative Activity */}
        <div className="lg:col-span-5 space-y-6">
          {/* Administrator Accounts Card */}
          <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-extrabold text-[#141414]">
                Administrator Accounts
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("users")}
                className="text-xs font-bold text-[#E89C30] hover:underline"
              >
                Manage Users
              </button>
            </div>

            <div className="space-y-3">
              {users.length === 0 ? (
                <p className="text-xs text-gray-400 py-4 text-center">
                  No administrator accounts loaded.
                </p>
              ) : (
                users.slice(0, 4).map((staff) => (
                  <div
                    key={staff.id}
                    className="p-3.5 rounded-xl bg-gray-50/90 border border-gray-100 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-[#141414] truncate">
                        {staff.full_name}
                      </p>
                      <p className="text-[11px] text-gray-500 truncate mt-0.5">
                        {staff.office_name || "Zone ICT Directorate"}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-md bg-[#141414] text-[#E89C30] text-[10px] font-extrabold uppercase tracking-wider shrink-0">
                      {staff.role_name}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Recent Administrative Activity Card */}
          <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-base font-extrabold text-[#141414]">
                Recent Administrative Activity
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("audit")}
                className="text-xs font-bold text-[#E89C30] hover:underline"
              >
                All Logs
              </button>
            </div>

            <div className="space-y-3">
              {auditLogs.length === 0 ? (
                <div className="p-3.5 rounded-xl bg-gray-50/90 border border-gray-100">
                  <p className="text-xs font-bold text-[#141414]">
                    System Initialized & Active
                  </p>
                  <p className="text-[11px] text-gray-500 mt-0.5">
                    All administrative actions are recorded in the audit log.
                  </p>
                </div>
              ) : (
                auditLogs.slice(0, 3).map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl bg-gray-50/90 border border-gray-100"
                  >
                    <p className="text-xs font-extrabold text-[#141414]">
                      {log.action.replace(/_/g, " ")}
                    </p>
                    {log.target_title && (
                      <p className="text-xs text-gray-600 truncate mt-0.5">
                        {log.target_title}
                      </p>
                    )}
                    <p className="text-[11px] text-[#E89C30] font-medium mt-1">
                      {log.actor_name || "System Admin"} (
                      {log.actor_role || "ADMIN"}) •{" "}
                      {new Date(log.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
