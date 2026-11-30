import React from "react";
import {
  CheckCircle2,
  FileText,
  Clock,
  Activity,
} from "lucide-react";
import { motion } from "framer-motion";
import { cardVariants } from "./KpiCard";
import { DonutRingChart } from "./AnalyticsCharts";

const SECTOR_COLORS = ["#971A28", "#EA580C", "#D97706", "#059669", "#475569"];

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

const STATUS_BADGE_CLASSES = {
  PUBLISHED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  PENDING_REVIEW: "bg-amber-100 text-amber-800 border-amber-200",
  RETURNED: "bg-rose-100 text-rose-800 border-rose-200",
  REJECTED: "bg-stone-200 text-stone-800 border-stone-300",
  DRAFT: "bg-stone-100 text-stone-700 border-stone-200",
};

export function PendingApprovalsCard({
  isCommOfficer,
  pendingItems,
  onNavigateTab,
}) {
  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <h3 className="text-base font-medium text-stone-900 tracking-tight">
            {isCommOfficer ? "Peer Review Queue" : "Pending Approvals"}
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
                  {item.created_at
                    ? new Date(item.created_at).toLocaleDateString()
                    : "Pending"}
                </span>
              </div>
              <p className="text-sm font-medium text-stone-900 line-clamp-1">
                {item.title}
              </p>
              <p className="text-xs text-stone-500 mt-0.5 truncate font-normal">
                By {item.author_name || "Communication Officer"} •{" "}
                {item.office_name || "Zone Communication Affairs"}
              </p>
            </motion.div>
          ))
        )}
      </div>
    </motion.div>
  );
}

export function SectorContributionCard({
  isCommOfficer,
  officeContributions,
  maxContribution,
  onNavigateTab,
}) {
  const totalRecords = officeContributions.reduce((s, o) => s + Number(o.count || 0), 0);

  return (
    <motion.div
      variants={cardVariants}
      className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-semibold text-stone-900 tracking-tight">
            Sector Contribution
          </h3>
          <p className="text-xs text-stone-400 mt-0.5 font-normal">
            {isCommOfficer
              ? "Content & releases across directorates"
              : "Share of published records by office"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigateTab && onNavigateTab("offices")}
          className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer whitespace-nowrap shrink-0 mt-0.5"
        >
          Directory →
        </button>
      </div>

      {/* Stacked Share Ribbon */}
      {totalRecords > 0 && (
        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-stone-100 p-0.5 gap-0.5">
          {officeContributions.map((office, idx) => {
            const pct = (Number(office.count || 0) / totalRecords) * 100;
            if (pct <= 0) return null;
            return (
              <motion.div
                key={office.name}
                initial={{ width: 0 }}
                animate={{ width: `${pct}%` }}
                transition={{ duration: 0.65, delay: 0.08 * idx }}
                style={{ backgroundColor: SECTOR_COLORS[idx % SECTOR_COLORS.length] }}
                className="h-full rounded-full"
                title={`${office.name}: ${office.count} (${Math.round(pct)}%)`}
              />
            );
          })}
        </div>
      )}

      {/* Ranked Horizontal Share Graph */}
      <div className="space-y-3">
        {officeContributions.map((office, idx) => {
          const count = Number(office.count || 0);
          const relPercent = Math.round((count / Math.max(maxContribution, 1)) * 100);
          const sharePercent = totalRecords > 0 ? Math.round((count / totalRecords) * 100) : 0;
          const color = SECTOR_COLORS[idx % SECTOR_COLORS.length];

          return (
            <div key={office.name || idx} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-extrabold text-white shrink-0"
                    style={{ backgroundColor: color }}
                  >
                    {idx + 1}
                  </span>
                  <span className="font-semibold text-stone-800 truncate">
                    {office.name}
                  </span>
                </div>
                <span className="font-mono text-[11px] font-bold text-stone-700 whitespace-nowrap shrink-0">
                  {count} <span className="text-stone-400">({sharePercent}%)</span>
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-stone-100 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${count > 0 ? Math.max(8, relPercent) : 0}%` }}
                  transition={{
                    duration: 0.65,
                    delay: 0.12 + idx * 0.07,
                    ease: "easeOut",
                  }}
                  style={{ backgroundColor: color }}
                  className="h-full rounded-full"
                />
              </div>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
}

export function CommRolePanels({
  returnedItems,
  attentionSubmissions,
  directoryCards,
  onNavigateTab,
}) {
  return (
    <>
      <motion.div
        variants={cardVariants}
        className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-medium text-stone-900 tracking-tight">
              Needs Action / Peer Review
            </h3>
            {returnedItems.length > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-medium">
                {returnedItems.length} returned
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab && onNavigateTab("approvals")}
            className="text-sm font-normal text-rose-600 hover:underline cursor-pointer"
          >
            View All →
          </button>
        </div>

        <div className="space-y-2.5">
          {attentionSubmissions.length === 0 ? (
            <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/70 to-[#F8F7F5] text-center border border-emerald-100/90">
              <CheckCircle2 className="w-6 h-6 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm font-medium text-stone-800">
                No pending or returned items
              </p>
              <p className="text-xs text-stone-400 mt-0.5 font-normal">
                All drafts &amp; peer review items are clear
              </p>
            </div>
          ) : (
            attentionSubmissions.slice(0, 3).map((item) => (
              <motion.div
                key={item.id}
                whileHover={{ x: 3 }}
                onClick={() =>
                  onNavigateTab &&
                  onNavigateTab(
                    item.status === "PENDING_REVIEW" ? "approvals" : "my-submissions",
                  )
                }
                className="p-3.5 rounded-2xl bg-[#F8F7F5] hover:bg-amber-50/50 border border-stone-200/60 hover:border-amber-200 transition cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium uppercase border ${
                      STATUS_BADGE_CLASSES[item.status] ||
                      STATUS_BADGE_CLASSES.DRAFT
                    }`}
                  >
                    {item.status.replace("_", " ")}
                  </span>
                  <span className="text-[11px] text-stone-400 font-normal uppercase">
                    {item.content_type}
                  </span>
                </div>
                <p className="text-sm font-medium text-stone-900 line-clamp-1">
                  {item.title}
                </p>
                {item.status === "RETURNED" && item.latest_review_comment ? (
                  <p className="text-xs text-rose-700 mt-1 line-clamp-2 font-normal">
                    Note: {item.latest_review_comment}
                  </p>
                ) : (
                  <p className="text-xs text-stone-500 mt-0.5 truncate font-normal">
                    By {item.author_name || "Communication Officer"} • Awaiting peer verification
                  </p>
                )}
              </motion.div>
            ))
          )}
        </div>
      </motion.div>

      <motion.div
        variants={cardVariants}
        className="bg-white rounded-3xl border border-stone-200/80 p-5 sm:p-6 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)]"
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-medium text-stone-900 tracking-tight">
              Directory &amp; Media Output
            </h3>
            <p className="text-xs text-stone-400 mt-0.5 font-normal">
              Public services, documents &amp; media assets
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab && onNavigateTab("media")}
            className="text-sm font-normal text-rose-600 hover:underline cursor-pointer"
          >
            Media →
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
    </>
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
        <div>
          <h2 className="text-lg font-medium text-stone-900 tracking-tight">
            Recent Zone Communications
          </h2>
          <p className="text-sm text-stone-500 mt-0.5 font-normal">
            Latest news, public notices, events, and documents across Communication Affairs
          </p>
        </div>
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
                        • {log.actor_role || "SYSTEM"}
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
