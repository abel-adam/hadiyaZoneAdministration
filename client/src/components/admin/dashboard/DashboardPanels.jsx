import React, { useState } from "react";
import {
  CheckCircle2,
  FileText,
  Clock,
  Activity,
  Languages,
  CalendarClock,
  Building2,
} from "lucide-react";
import { motion } from "framer-motion";
import { cardVariants } from "./KpiCard";
import { DonutRingChart, RadialGaugeRing } from "./AnalyticsCharts";

const STATUS_DOT_HEX = {
  "bg-amber-500": "#F59E0B",
  "bg-emerald-500": "#10B981",
  "bg-rose-500": "#E11D48",
  "bg-stone-500": "#78716C",
};

const CONTENT_TYPE_TO_TAB = {
  NEWS: "news",
  ANNOUNCEMENT: "announcements",
  EVENT: "events",
  INITIATIVE: "initiatives",
  SERVICE: "services",
  TOURISM: "tourism",
  CULTURE: "tourism",
  DOCUMENT: "documents",
};

export function formatRoleLabel(roleName) {
  switch (roleName) {
    case "SUPER_ADMIN":
      return "IT Super Admin";
    case "COMMUNICATION_OFFICER":
      return "Communication Officer";
    case "DEPARTMENT_OFFICER":
      return "Department Officer";
    default:
      return roleName ? String(roleName).replace(/_/g, " ") : "System";
  }
}

export function formatStatusText(status) {
  if (!status) return "Unknown";
  return String(status)
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

const STATUS_BADGE_CLASSES = {
  PUBLISHED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PENDING_REVIEW: "bg-amber-100 text-amber-800 border-amber-200",
  RETURNED: "bg-rose-100 text-rose-800 border-rose-200",
  REJECTED: "bg-stone-200 text-stone-800 border-stone-300",
  DRAFT: "bg-stone-100 text-stone-700 border-stone-200",
};

export function CommActionQueueCard({
  pendingItems = [],
  returnedItems = [],
  onNavigateTab,
}) {
  const [queueTab, setQueueTab] = React.useState(
    returnedItems.length > 0 && pendingItems.length === 0 ? "RETURNED" : "PENDING",
  );
  const items = queueTab === "RETURNED" ? returnedItems : pendingItems;

  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-semibold text-stone-900 tracking-tight">
          Editorial Action Queue
        </h3>
        <button
          type="button"
          onClick={() =>
            onNavigateTab &&
            onNavigateTab(queueTab === "RETURNED" ? "my-submissions" : "approvals")
          }
          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer shrink-0"
        >
          Open Full List →
        </button>
      </div>

      <div className="flex items-center gap-2 rounded-2xl bg-stone-100 p-1 text-xs">
        <button
          type="button"
          onClick={() => setQueueTab("PENDING")}
          className={`flex-1 rounded-xl px-3 py-1.5 font-semibold transition cursor-pointer ${
            queueTab === "PENDING"
              ? "bg-white text-stone-900 shadow-2xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          To Review ({pendingItems.length})
        </button>
        <button
          type="button"
          onClick={() => setQueueTab("RETURNED")}
          className={`flex-1 rounded-xl px-3 py-1.5 font-semibold transition cursor-pointer ${
            queueTab === "RETURNED"
              ? "bg-white text-stone-900 shadow-2xs"
              : "text-stone-600 hover:text-stone-900"
          }`}
        >
          Needs Fixes ({returnedItems.length})
        </button>
      </div>

      <div className="space-y-2.5">
        {items.length === 0 ? (
          <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-[#F8F7F5] text-center border border-emerald-100/90">
            <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
            <p className="text-sm font-medium text-stone-800">
              {queueTab === "RETURNED" ? "Nothing returned for edits" : "Review queue is clear"}
            </p>
            <p className="text-xs text-stone-500 mt-0.5 font-normal">
              {queueTab === "RETURNED"
                ? "All of your submissions are clean."
                : "No colleague posts waiting right now."}
            </p>
          </div>
        ) : (
          items.slice(0, 4).map((item) => (
            <motion.div
              key={item.id}
              whileHover={{ x: 3 }}
              onClick={() =>
                onNavigateTab &&
                onNavigateTab(item.status === "PENDING_REVIEW" ? "approvals" : "my-submissions")
              }
              className="p-3.5 rounded-2xl bg-[#F8F7F5] hover:bg-rose-50/50 border border-stone-200/60 hover:border-rose-200 transition cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
                    STATUS_BADGE_CLASSES[item.status] || STATUS_BADGE_CLASSES.DRAFT
                  }`}
                >
                  {formatStatusText(item.content_type)}
                </span>
                <span className="text-xs text-stone-400 font-normal">
                  {item.created_at
                    ? new Date(item.created_at).toLocaleDateString()
                    : "Pending"}
                </span>
              </div>
              <p className="text-sm font-medium text-stone-900 line-clamp-1">
                {item.title}
              </p>
              <p className="text-xs text-stone-500 mt-0.5 truncate font-normal">
                {item.status === "RETURNED" && item.latest_review_comment
                  ? `Reviewer note: ${item.latest_review_comment}`
                  : `By ${item.author_name || "Communication Officer"} • Click to review`}
              </p>
            </motion.div>
          ))
        )}
      </div>
    </motion.div>
  );
}

export function CommDirectoryShortcutsCard({ directoryCards, onNavigateTab }) {
  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
    >
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-stone-900 tracking-tight">
          Quick Content Shortcuts
        </h3>
        <button
          type="button"
          onClick={() => onNavigateTab && onNavigateTab("media")}
          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
        >
          Media Library →
        </button>
      </div>

      <div className="space-y-2.5">
        {directoryCards.map((entry) => {
          const EntryIcon = entry.icon;
          return (
            <motion.button
              key={entry.tab}
              type="button"
              whileHover={{ x: 3 }}
              onClick={() => onNavigateTab && onNavigateTab(entry.tab)}
              className="w-full p-3 rounded-2xl bg-[#F8F7F5] hover:bg-amber-50/40 border border-stone-200/60 flex items-center justify-between gap-3 transition cursor-pointer text-left"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${entry.accent}`}
                >
                  <EntryIcon className="w-4 h-4" />
                </span>
                <span className="text-sm font-medium text-stone-800 truncate">
                  {entry.label}
                </span>
              </div>
              <span className="px-2.5 py-0.5 rounded-full bg-white border border-stone-200 text-xs font-medium text-stone-800 shrink-0">
                {entry.count}
              </span>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}

export function SuperAdminOperationsCard({ overviewStats }) {
  const rows = [
    {
      label: "Citizen E-Services",
      primary: `${overviewStats?.serviceRequests?.pending ?? 0} waiting`,
      secondary: `${overviewStats?.serviceRequests?.completed ?? 0} completed of ${overviewStats?.serviceRequests?.total ?? 0}`,
      tone: (overviewStats?.serviceRequests?.pending ?? 0) > 0 ? "text-amber-700 bg-amber-50 border-amber-200" : "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Citizen Inquiries (72h SLA)",
      primary:
        (overviewStats?.feedback?.overdueSla ?? 0) > 0
          ? `${overviewStats.feedback.overdueSla} overdue`
          : `${overviewStats?.feedback?.open ?? 0} open`,
      secondary: `${overviewStats?.feedback?.responded ?? 0} answered of ${overviewStats?.feedback?.total ?? 0}`,
      tone: (overviewStats?.feedback?.overdueSla ?? 0) > 0 ? "text-rose-700 bg-rose-50 border-rose-200" : "text-emerald-700 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Job Recruitment",
      primary: `${overviewStats?.vacancies?.openCount ?? 0} open roles`,
      secondary: `${overviewStats?.vacancies?.unscreenedApps ?? 0} unscreened • ${overviewStats?.vacancies?.interviewsScheduled ?? 0} interviews`,
      tone: "text-stone-700 bg-stone-100 border-stone-200",
    },
    {
      label: "Procurement Tenders",
      primary: `${overviewStats?.procurement?.openTenders ?? 0} open tenders`,
      secondary: `${overviewStats?.procurement?.unreviewedBids ?? 0} bids queued • ${overviewStats?.procurement?.awardedBids ?? 0} awarded`,
      tone: "text-stone-700 bg-stone-100 border-stone-200",
    },
  ];

  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-stone-900 tracking-tight">
            Department Operations Snapshot
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Live workload summary across government offices
          </p>
        </div>
        <span className="rounded-full bg-stone-100 border border-stone-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-stone-600 shrink-0">
          Read-Only
        </span>
      </div>

      <div className="space-y-2.5">
        {rows.map((r) => (
          <div
            key={r.label}
            className="rounded-2xl border border-stone-200/70 bg-[#F8F7F5] px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <p className="text-sm font-medium text-stone-900">{r.label}</p>
              <p className="text-xs text-stone-500 mt-0.5 truncate">{r.secondary}</p>
            </div>
            <span
              className={`rounded-full border px-2.5 py-1 text-xs font-semibold whitespace-nowrap shrink-0 ${r.tone}`}
            >
              {r.primary}
            </span>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

export function ResetRequestsOverviewCard({ resetTickets = [], onNavigateTab }) {
  const pendingTickets = resetTickets.filter((t) => t.status === "PENDING");
  const recentHandled = resetTickets.filter((t) => t.status !== "PENDING").slice(0, 4);

  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-stone-900 tracking-tight">
            {pendingTickets.length > 0
              ? `Password Reset Requests Waiting (${pendingTickets.length})`
              : "Password Reset Queue"}
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            {pendingTickets.length > 0
              ? "Staff members waiting for a temporary password reset"
              : "All clear — no pending password reset requests"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab && onNavigateTab("resets")}
          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer shrink-0"
        >
          {pendingTickets.length > 0 ? "Handle Resets →" : "Open Reset Queue →"}
        </button>
      </div>

      {pendingTickets.length > 0 ? (
        <div className="divide-y divide-stone-100">
          {pendingTickets.slice(0, 5).map((ticket) => (
            <div
              key={ticket.id}
              onClick={() => onNavigateTab && onNavigateTab("resets")}
              className="py-3 flex items-center justify-between gap-3 cursor-pointer hover:bg-amber-50/40 rounded-xl px-2 -mx-2 transition"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-stone-900 truncate">
                  {ticket.matched_user_name || ticket.requested_email}
                </p>
                <p className="text-xs text-stone-500 truncate">
                  {ticket.requested_email}
                  {ticket.note ? ` • "${ticket.note}"` : ""}
                </p>
              </div>
              <span className="rounded-full bg-amber-100 border border-amber-200 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 shrink-0">
                Issue Temp Password →
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-[#F8F7F5] border border-emerald-100/90 flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            <div>
              <p className="text-sm font-medium text-stone-800">
                Zero Pending Password Reset Tickets
              </p>
              <p className="text-xs text-stone-500 font-normal">
                All staff password recovery requests have been handled.
              </p>
            </div>
          </div>

          {recentHandled.length > 0 && (
            <div className="divide-y divide-stone-100">
              {recentHandled.map((ticket) => (
                <div
                  key={ticket.id}
                  onClick={() => onNavigateTab && onNavigateTab("resets")}
                  className="py-2.5 flex items-center justify-between gap-3 cursor-pointer hover:bg-stone-50 rounded-xl px-2 -mx-2 transition"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-stone-900 truncate">
                      {ticket.matched_user_name || ticket.requested_email}
                    </p>
                    <p className="text-[11px] text-stone-500 truncate">
                      {ticket.requested_email}
                      {ticket.resolved_by_name ? ` • Handled by ${ticket.resolved_by_name}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-stone-100 border border-stone-200 px-2 py-0.5 text-[10px] font-semibold text-stone-700 shrink-0">
                    {formatStatusText(ticket.status)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

export function RecentZoneCommunicationsCard({
  scopedContents,
  onNavigateTab,
  className = "",
}) {
  return (
    <motion.div
      variants={cardVariants}
      className={`bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] ${className}`}
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-medium text-stone-900 tracking-tight">
          Recent Zone Communications
        </h2>
        <button
          type="button"
          onClick={() => onNavigateTab && onNavigateTab("news")}
          className="text-sm font-normal text-rose-600 hover:underline cursor-pointer shrink-0"
        >
          Open Studio →
        </button>
      </div>

      <div className="divide-y divide-stone-100">
        {scopedContents.length === 0 ? (
          <div className="py-8 text-center text-stone-400">
            <FileText className="w-8 h-8 text-stone-300 mx-auto mb-2" />
            <p className="text-sm font-medium text-stone-700">
              No communication records created yet
            </p>
            <p className="text-xs text-stone-400 mt-1 font-normal">
              Click &quot;Create Article&quot; above to draft and publish your first entry.
            </p>
          </div>
        ) : (
          scopedContents.slice(0, 5).map((item, idx) => (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 + idx * 0.05, duration: 0.25 }}
              onClick={() =>
                onNavigateTab &&
                onNavigateTab(CONTENT_TYPE_TO_TAB[item.content_type] || "news")
              }
              className="py-3 flex items-start justify-between gap-3 first:pt-0 last:pb-0 cursor-pointer hover:bg-stone-50/70 rounded-xl px-2 -mx-2 transition"
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-9 h-9 rounded-full bg-rose-50 border border-rose-100 flex items-center justify-center shrink-0 mt-0.5">
                  <FileText className="w-4 h-4 text-rose-600" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-medium text-stone-900 tracking-tight truncate">
                    {item.title}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mt-1">
                    <span className="text-[11px] font-medium uppercase text-stone-500">
                      {item.content_type}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-medium uppercase border ${
                        STATUS_BADGE_CLASSES[item.status] ||
                        STATUS_BADGE_CLASSES.DRAFT
                      }`}
                    >
                      {item.status?.replace("_", " ")}
                    </span>
                  </div>
                  {item.status === "RETURNED" && item.latest_review_comment && (
                    <p className="text-xs text-rose-700 mt-1 line-clamp-1 font-normal">
                      Feedback: {item.latest_review_comment}
                    </p>
                  )}
                </div>
              </div>

              <span className="text-xs font-normal text-stone-400 whitespace-nowrap shrink-0">
                {item.updated_at || item.created_at
                  ? new Date(
                      item.updated_at || item.created_at,
                    ).toLocaleDateString("en-US", {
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
  );
}

export function EditorialWorkflowCard({ commPipelineBreakdown, onNavigateTab }) {
  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold text-stone-900 tracking-tight">
          Editorial Workflow Breakdown
        </h2>
        <button
          type="button"
          onClick={() => onNavigateTab && onNavigateTab("approvals")}
          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer whitespace-nowrap shrink-0"
        >
          Peer Queue →
        </button>
      </div>

      <DonutRingChart
        segments={commPipelineBreakdown.map((row) => ({
          label: row.label,
          value: row.count,
          color: STATUS_DOT_HEX[row.dotClass] || "#971A28",
        }))}
        centerLabel="Pipeline"
        size={116}
        strokeWidth={15}
        onSelectSegment={() => onNavigateTab && onNavigateTab("my-submissions")}
      />
    </motion.div>
  );
}

export function BottomActivityRow({
  isSuperAdmin,
  isCommOfficer,
  scopedContents,
  visibleAuditLogs,
  usersList,
  commPipelineBreakdown,
  onNavigateTab,
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {isCommOfficer ? (
        <RecentZoneCommunicationsCard
          scopedContents={scopedContents}
          onNavigateTab={onNavigateTab}
          className="lg:col-span-7"
        />
      ) : (
        <motion.div
          variants={cardVariants}
          className="lg:col-span-7 bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
        >
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-medium text-stone-900 tracking-tight">
              Activity Audit Trail
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab && onNavigateTab("audit")}
              className="text-sm font-normal text-rose-600 hover:underline cursor-pointer"
            >
              Full Log →
            </button>
          </div>

          <div className="divide-y divide-stone-100">
            {visibleAuditLogs.length === 0 ? (
              <div className="py-8 text-center text-stone-400">
                <Clock className="w-8 h-8 text-stone-300 mx-auto mb-2" />
                <p className="text-sm font-medium text-stone-700">
                  Audit system active
                </p>
                <p className="text-xs text-stone-400 mt-1 font-normal">
                  Administrative actions are recorded automatically.
                </p>
              </div>
            ) : (
              visibleAuditLogs.slice(0, 5).map((log, idx) => (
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
                        {log.action
                          ? log.action.replace(/_/g, " ")
                          : "System Operation"}
                      </p>
                      {log.target_title && (
                        <p className="text-xs text-stone-600 truncate mt-0.5 font-normal">
                          {log.target_title}
                        </p>
                      )}
                      <p className="text-xs text-stone-400 mt-0.5 font-normal">
                        <span className="font-medium text-stone-700">
                          {log.actor_name || "Admin"}
                        </span>{" "}
                        • {formatRoleLabel(log.actor_role)}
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
      )}

      {/* Right Column (5 cols) */}
      <div className="lg:col-span-5 space-y-5">
        {isSuperAdmin && (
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
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium shrink-0 ${
                        staff.role_name === "SUPER_ADMIN"
                          ? "bg-rose-50 text-rose-700 border border-rose-200"
                          : "bg-amber-50 text-amber-800 border border-amber-200"
                      }`}
                    >
                      {formatRoleLabel(staff.role_name)}
                    </span>
                  </motion.div>
                ))
              )}
            </div>
          </motion.div>
        )}

        {isCommOfficer && (
          <EditorialWorkflowCard
            commPipelineBreakdown={commPipelineBreakdown}
            onNavigateTab={onNavigateTab}
          />
        )}
      </div>
    </div>
  );
}

const DEPT_WORKLOAD_METRICS = [
  { key: "srPending", label: "E-Services Queue", shortLabel: "E-Services", color: "#971A28" },
  { key: "aptActive", label: "Scheduled Visits", shortLabel: "Visits", color: "#D97706" },
  { key: "fbOpen", label: "Open Inquiries", shortLabel: "Inquiries", color: "#0284C7" },
  { key: "vacOpen", label: "Open Vacancies", shortLabel: "Vacancies", color: "#059669" },
  { key: "openTenders", label: "Open Tenders", shortLabel: "Tenders", color: "#6D28D9" },
];

function shortenOfficeLabel(name = "") {
  const cleaned = String(name)
    .replace(/\bHadiya Zone\b/gi, "")
    .replace(/\bDepartment\b/gi, "")
    .replace(/\bOffice\b/gi, "")
    .replace(/\s+/g, " ")
    .trim();
  const words = cleaned.split(" ").filter(Boolean);
  if (words.length <= 2) return cleaned.slice(0, 14);
  return `${words[0].slice(0, 6)} ${words[1].slice(0, 5)}`;
}

export function SuperAdminDeptPerformanceCard({ departments = [], onNavigateTab }) {
  const [viewMode, setViewMode] = useState("ALL");
  const [selectedDeptId, setSelectedDeptId] = useState(null);

  if (!Array.isArray(departments) || departments.length === 0) return null;

  const activeMetrics =
    viewMode === "SERVICES"
      ? DEPT_WORKLOAD_METRICS.filter((m) => ["srPending", "fbOpen", "aptActive"].includes(m.key))
      : viewMode === "OPS"
        ? DEPT_WORKLOAD_METRICS.filter((m) => ["vacOpen", "openTenders", "aptActive"].includes(m.key))
        : DEPT_WORKLOAD_METRICS;

  const donutSegments = DEPT_WORKLOAD_METRICS.map((m) => ({
    label: m.shortLabel,
    color: m.color,
    value: departments.reduce((acc, d) => acc + Number(d[m.key] || 0), 0),
  }));

  const totalSrPending = departments.reduce((acc, d) => acc + Number(d.srPending || 0), 0);
  const totalSrOverdue = departments.reduce((acc, d) => acc + Number(d.srOverdue || 0), 0);
  const totalFbOpen = departments.reduce((acc, d) => acc + Number(d.fbOpen || 0), 0);
  const totalFbOverdue = departments.reduce((acc, d) => acc + Number(d.fbOverdue || 0), 0);

  const rankedDepts = [...departments]
    .map((dept) => {
      const modeTotal = activeMetrics.reduce((acc, m) => acc + Number(dept[m.key] || 0), 0);
      const slaBreaches = Number(dept.srOverdue || 0) + Number(dept.fbOverdue || 0);
      return { ...dept, modeTotal, slaBreaches };
    })
    .sort((a, b) => b.modeTotal - a.modeTotal || b.slaBreaches - a.slaBreaches);

  const maxDeptLoad = Math.max(4, ...rankedDepts.map((d) => d.modeTotal));
  const yMax = Math.ceil(maxDeptLoad / 2) * 2;
  const yTicks = [yMax, Math.round(yMax / 2), 0];

  const focusedDept =
    rankedDepts.find((d) => d.id === selectedDeptId) || rankedDepts[0];

  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#971A28] block">
            Institutional Performance &amp; SLA Visualization
          </span>
          <h3 className="text-base font-semibold text-stone-900 tracking-tight">
            Office Workload &amp; SLA Analytics ({departments.length})
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-full bg-stone-100 p-1 border border-stone-200/80">
            {[
              { id: "ALL", label: "All Workload" },
              { id: "SERVICES", label: "Citizen & SLA" },
              { id: "OPS", label: "Jobs & Tenders" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setViewMode(tab.id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition cursor-pointer ${
                  viewMode === tab.id
                    ? "bg-[#24211E] text-white shadow-2xs"
                    : "text-stone-600 hover:text-stone-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab("offices")}
              className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer ml-1"
            >
              Manage Offices →
            </button>
          )}
        </div>
      </div>

      {/* Summary Donut & SLA Health Gauges */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center rounded-2xl border border-stone-200/70 bg-[#FAF8F5]/75 p-4">
        <div className="lg:col-span-7">
          <p className="text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-3">
            Zone-Wide Active Workload Mix
          </p>
          <DonutRingChart
            segments={donutSegments}
            centerLabel="Active Load"
            size={128}
            strokeWidth={16}
          />
        </div>

        <div className="lg:col-span-5 grid grid-cols-2 gap-3">
          <RadialGaugeRing
            label="E-Services On-Time"
            value={totalSrPending > 0 ? Math.max(0, totalSrPending - totalSrOverdue) : 1}
            total={totalSrPending > 0 ? totalSrPending : 1}
            subtitle={
              totalSrPending > 0
                ? `${totalSrOverdue} SLA breached`
                : "Queue clear"
            }
            color={totalSrOverdue > 0 ? "#E11D48" : "#059669"}
            size={64}
          />
          <RadialGaugeRing
            label="Inquiries On-Time"
            value={totalFbOpen > 0 ? Math.max(0, totalFbOpen - totalFbOverdue) : 1}
            total={totalFbOpen > 0 ? totalFbOpen : 1}
            subtitle={
              totalFbOpen > 0
                ? `${totalFbOverdue} SLA breached`
                : "Inbox clear"
            }
            color={totalFbOverdue > 0 ? "#E11D48" : "#0284C7"}
            size={64}
          />
        </div>
      </div>

      {/* Vertical Stacked Column Chart across Sector Offices */}
      <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5]/45 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-stone-500">
          <span className="font-bold uppercase tracking-wider text-stone-700">
            Vertical Workload Column Comparison (Click any office bar to inspect)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            {activeMetrics.map((m) => (
              <span key={m.key} className="inline-flex items-center gap-1.5 font-medium text-stone-600">
                <span
                  className="h-2.5 w-2.5 rounded-sm shrink-0"
                  style={{ backgroundColor: m.color }}
                />
                {m.shortLabel}
              </span>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div className="min-w-[540px] flex gap-3 pt-4">
            {/* Y-Axis Scale */}
            <div className="flex flex-col justify-between h-48 pb-11 text-[10px] font-mono font-semibold text-stone-400 select-none shrink-0 w-7 text-right">
              {yTicks.map((tick) => (
                <span key={tick}>{tick}</span>
              ))}
            </div>

            {/* Plot Area with horizontal gridlines & vertical columns */}
            <div className="relative flex-1 flex flex-col">
              <div className="relative h-37 border-b border-l border-stone-200 grid items-end gap-2 px-2"
                style={{ gridTemplateColumns: `repeat(${rankedDepts.length}, minmax(0, 1fr))` }}
              >
                {/* Dashed reference lines */}
                <div className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-stone-200/80" />
                <div className="pointer-events-none absolute inset-x-0 top-1/2 border-t border-dashed border-stone-200/80" />

                {rankedDepts.map((dept) => {
                  const isFocused = focusedDept?.id === dept.id;
                  const heightPct = dept.modeTotal > 0 ? Math.max(8, (dept.modeTotal / yMax) * 100) : 0;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setSelectedDeptId(dept.id)}
                      onMouseEnter={() => setSelectedDeptId(dept.id)}
                      className={`group relative h-full flex flex-col items-center justify-end cursor-pointer focus:outline-none rounded-t-xl transition ${
                        isFocused ? "bg-amber-100/35" : "hover:bg-stone-100/60"
                      }`}
                    >
                      {/* Top value + SLA indicator above column */}
                      <div className="mb-1 flex items-center gap-1 text-[10px] font-bold">
                        <span className={isFocused ? "text-stone-900" : "text-stone-500"}>
                          {dept.modeTotal}
                        </span>
                        {dept.slaBreaches > 0 && (
                          <span
                            title={`${dept.slaBreaches} SLA breach(es)`}
                            className="h-2 w-2 rounded-full bg-rose-600 ring-2 ring-rose-200"
                          />
                        )}
                      </div>

                      {/* Stacked Vertical Column */}
                      <div
                        className={`w-7 sm:w-9 rounded-t-xl overflow-hidden flex flex-col-reverse shadow-xs transition-all ${
                          isFocused ? "ring-2 ring-[#971A28]/70 ring-offset-1" : ""
                        }`}
                        style={{ height: `${heightPct}%`, minHeight: dept.modeTotal > 0 ? "8px" : "2px" }}
                      >
                        {dept.modeTotal === 0 ? (
                          <div className="w-full h-1 bg-stone-200 rounded-t" />
                        ) : (
                          activeMetrics.map((m) => {
                            const val = Number(dept[m.key] || 0);
                            if (val <= 0) return null;
                            const segH = (val / dept.modeTotal) * 100;
                            return (
                              <motion.div
                                key={m.key}
                                initial={{ height: 0 }}
                                animate={{ height: `${segH}%` }}
                                transition={{ duration: 0.4, ease: "easeOut" }}
                                style={{ backgroundColor: m.color }}
                                className="w-full border-t border-white/40 last:border-t-0"
                                title={`${dept.officeName} • ${m.label}: ${val}`}
                              />
                            );
                          })
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* X-Axis Labels */}
              <div
                className="grid gap-2 px-2 pt-2"
                style={{ gridTemplateColumns: `repeat(${rankedDepts.length}, minmax(0, 1fr))` }}
              >
                {rankedDepts.map((dept) => {
                  const isFocused = focusedDept?.id === dept.id;
                  return (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => setSelectedDeptId(dept.id)}
                      className={`text-center text-[10px] leading-tight cursor-pointer transition px-0.5 ${
                        isFocused ? "font-bold text-[#971A28]" : "font-medium text-stone-500 hover:text-stone-800"
                      }`}
                      title={dept.officeName}
                    >
                      <span className="line-clamp-2">{shortenOfficeLabel(dept.officeName)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Focused Office Drilldown Strip */}
        {focusedDept && (
          <div className="rounded-2xl border border-stone-200 bg-white px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#971A28] shrink-0" />
              <span className="text-xs font-bold text-stone-900 truncate">
                {focusedDept.officeName}
              </span>
              {focusedDept.slaBreaches > 0 ? (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[10px] font-extrabold shrink-0">
                  {focusedDept.slaBreaches} SLA Breach{focusedDept.slaBreaches > 1 ? "es" : ""}
                </span>
              ) : (
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold shrink-0">
                  Within SLA
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {activeMetrics.map((m) => (
                <span
                  key={m.key}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-200 bg-[#FAF8F5] px-2.5 py-1 font-semibold text-stone-700"
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: m.color }}
                  />
                  <span>{m.shortLabel}:</span>
                  <span className="font-bold text-stone-900">{Number(focusedDept[m.key] || 0)}</span>
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

export function CommEditorialAnalyticsCard({ analytics, onNavigateTab }) {
  if (!analytics) return null;

  const pubTotal = Number(analytics.publishedTotal || 0);
  const amPct = pubTotal > 0 ? Math.round((analytics.amTranslatedCount / pubTotal) * 100) : 0;
  const hdyPct = pubTotal > 0 ? Math.round((analytics.hdyTranslatedCount / pubTotal) * 100) : 0;
  const expiring = Array.isArray(analytics.expiringSoon) ? analytics.expiringSoon : [];

  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#971A28] block">
            Communication Performance &amp; Localization
          </span>
          <h3 className="text-base font-semibold text-stone-900 tracking-tight">
            Editorial Turnaround, Language Coverage &amp; Expiring Notices
          </h3>
        </div>
        {onNavigateTab && (
          <button
            type="button"
            onClick={() => onNavigateTab("announcements")}
            className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
          >
            Notices &amp; Tenders →
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">
            <Clock className="w-3.5 h-3.5 text-amber-600" />
            <span>Avg Review Turnaround</span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-stone-900">
            {analytics.avgTurnaroundHours !== null ? `${analytics.avgTurnaroundHours}h` : "—"}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">Submission to publish</p>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>Peer Approval Rate</span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-emerald-700">
            {analytics.approvalRatePercent !== null ? `${analytics.approvalRatePercent}%` : "—"}
          </p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            {analytics.approvedCount} approved • {analytics.returnedCount} returned
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">
            <Languages className="w-3.5 h-3.5 text-rose-600" />
            <span>Amharic Coverage</span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-stone-900">{amPct}%</p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            {analytics.amTranslatedCount} of {pubTotal} published
          </p>
        </div>

        <div className="rounded-2xl border border-stone-200/80 bg-[#FAF8F5] p-3.5">
          <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-500">
            <Languages className="w-3.5 h-3.5 text-amber-700" />
            <span>Hadiyyisa Coverage</span>
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-stone-900">{hdyPct}%</p>
          <p className="text-[11px] text-stone-500 mt-0.5">
            {analytics.hdyTranslatedCount} of {pubTotal} published
          </p>
        </div>
      </div>

      {expiring.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-950">
            <CalendarClock className="w-4 h-4 text-amber-700" />
            <span>Closing or Expiring Within 7 Days ({expiring.length})</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {expiring.map((ex) => (
              <button
                key={ex.id}
                type="button"
                onClick={() => onNavigateTab && onNavigateTab("announcements")}
                className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 text-left text-xs hover:border-amber-400 transition cursor-pointer"
              >
                <span className="font-semibold text-stone-900 truncate">{ex.title}</span>
                <span className="font-mono text-[10px] font-bold text-[#971A28] shrink-0">
                  {new Date(ex.deadlineAt).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </motion.div>
  );
}
