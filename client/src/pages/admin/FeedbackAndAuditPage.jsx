import React, { useState, useEffect, useCallback } from "react";
import {
  MessageSquare,
  History,
  Loader2,
  Search,
  Send,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Download,
  ShieldAlert,
  Building2,
} from "lucide-react";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { formatEcDate, formatEcDateTime } from "../../utils/ethiopianCalendar";
import { exportToCsv } from "../../utils/exportReport";
import { hasAnyPerm, hasPerm } from "../../utils/adminPermissions";

const FEEDBACK_STATUSES = ["ALL", "NEW", "UNDER_REVIEW", "RESPONDED", "CLOSED"];
const AUDIT_ROLES = ["ALL", "SUPER_ADMIN", "COMMUNICATION_OFFICER", "DEPARTMENT_OFFICER"];

function isSecurityAnomalyLog(action = "") {
  const lower = String(action).toLowerCase();
  return (
    lower.includes("failed") ||
    lower.includes("blocked") ||
    lower.includes("override") ||
    lower.includes("password") ||
    lower.includes("role") ||
    lower.includes("permission") ||
    lower.includes("reassigned") ||
    lower.includes("deleted")
  );
}

export default function FeedbackAndAuditPage({ initialView = "FEEDBACK" }) {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isCommOfficer = user?.role === "COMMUNICATION_OFFICER";
  const isOfficer = user?.role === "DEPARTMENT_OFFICER";
  const canRespondFeedback = hasAnyPerm(user, "manage_feedback", "respond_feedback");
  const canTriageTickets = hasPerm(user, "triage_tickets");
  const canSeeFeedback = canRespondFeedback || canTriageTickets;
  const isTriageOnly = !canRespondFeedback && canTriageTickets;

  const [view, setView] = useState(canSeeFeedback ? initialView : "AUDIT");
  const [feedbackList, setFeedbackList] = useState([]);
  const [fbMeta, setFbMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditMeta, setAuditMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [reviewsList, setReviewsList] = useState([]);
  const [reviewsLimit, setReviewsLimit] = useState(20);
  const [offices, setOffices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [exportingCsv, setExportingCsv] = useState(false);

  // Search & Filters
  const [search, setSearch] = useState("");
  const [fbStatus, setFbStatus] = useState("ALL");
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [deptFilter, setDeptFilter] = useState("");
  const [fbPage, setFbPage] = useState(1);

  const [auditRole, setAuditRole] = useState("ALL");
  const [auditFromDate, setAuditFromDate] = useState("");
  const [auditToDate, setAuditToDate] = useState("");
  const [securityOnly, setSecurityOnly] = useState(false);
  const [auditPage, setAuditPage] = useState(1);

  // Actions
  const [replyDrafts, setReplyDrafts] = useState({});
  const [replyVisibility, setReplyVisibility] = useState({});
  const [sendingReplyId, setSendingReplyId] = useState(null);
  const [reassigningId, setReassigningId] = useState(null);
  const [banner, setBanner] = useState(null);

  useEffect(() => {
    setView(canSeeFeedback ? initialView : "AUDIT");
  }, [initialView, canSeeFeedback]);

  useEffect(() => {
    if (isSuperAdmin) {
      portalApi
        .getOffices()
        .then((res) => setOffices(res.data?.data || []))
        .catch(() => {});
    }
  }, [isSuperAdmin]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const fbParams = {
        page: fbPage,
        limit: 20,
        status: fbStatus !== "ALL" ? fbStatus : undefined,
        overdueOnly: overdueOnly ? "true" : undefined,
        departmentId: deptFilter || undefined,
        search: view === "FEEDBACK" && search.trim() ? search.trim() : undefined,
      };
      const auditParams = {
        page: auditPage,
        limit: 25,
        search: view === "AUDIT" && search.trim() ? search.trim() : undefined,
        role: auditRole !== "ALL" ? auditRole : undefined,
        fromDate: auditFromDate || undefined,
        toDate: auditToDate || undefined,
        securityOnly: securityOnly ? "true" : undefined,
      };

      const canFetchReviews =
        (isSuperAdmin || isCommOfficer) &&
        hasAnyPerm(user, "review_content", "publish_content", "view_audit_logs");

      const [fbRes, auditRes, reviewsRes] = await Promise.allSettled([
        canSeeFeedback
          ? portalApi.getFeedbackList(fbParams)
          : Promise.resolve({ data: { data: [], meta: { total: 0, page: 1, totalPages: 1 } } }),
        isSuperAdmin || isCommOfficer
          ? portalApi.getAuditLogs(auditParams)
          : Promise.resolve({ data: { data: [], meta: { total: 0, page: 1, totalPages: 1 } } }),
        canFetchReviews
          ? portalApi.getReviews()
          : Promise.resolve({ data: { data: [] } }),
      ]);

      if (fbRes.status === "fulfilled") {
        setFeedbackList(fbRes.value.data?.data || []);
        setFbMeta(fbRes.value.data?.meta || { total: 0, page: 1, totalPages: 1 });
      }
      if (auditRes.status === "fulfilled") {
        const rawLogs = auditRes.value.data?.data || [];
        const meta = auditRes.value.data?.meta || { total: rawLogs.length, page: 1, totalPages: 1 };
        setAuditMeta(meta);
        setAuditLogs(rawLogs);
      }
      if (reviewsRes.status === "fulfilled") {
        setReviewsList(reviewsRes.value.data?.data || []);
      }
    } catch (err) {
      console.error("Error loading governance records:", err);
    } finally {
      setLoading(false);
    }
  }, [
    canSeeFeedback,
    isSuperAdmin,
    isCommOfficer,
    user,
    view,
    search,
    fbPage,
    fbStatus,
    overdueOnly,
    deptFilter,
    auditPage,
    auditRole,
    auditFromDate,
    auditToDate,
    securityOnly,
  ]);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      await portalApi.updateFeedbackStatus(id, newStatus);
      setFeedbackList((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      );
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setBanner({
        type: "error",
        text: err.response?.data?.message || "Failed to update feedback status.",
      });
    }
  };

  const handleReassignDepartment = async (item, newDepartmentId) => {
    if (!newDepartmentId || Number(newDepartmentId) === Number(item.target_department_id)) return;
    setReassigningId(item.id);
    setBanner(null);
    try {
      const res = await portalApi.reassignFeedbackDepartment(item.id, Number(newDepartmentId));
      setBanner({
        type: "success",
        text: res.data?.message || `Ticket ${item.reference_code} reassigned cleanly.`,
      });
      await fetchRecords();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setBanner({
        type: "error",
        text: err.response?.data?.message || "Could not reassign department.",
      });
    } finally {
      setReassigningId(null);
    }
  };

  const handleSendReply = async (item) => {
    const draft = (replyDrafts[item.id] || "").trim();
    if (!draft) return;

    const isPublicReply = replyVisibility[item.id] !== false;
    setSendingReplyId(item.id);
    setBanner(null);
    try {
      await portalApi.postFeedbackResponse(item.id, {
        responseText: draft,
        isPublic: isPublicReply,
        nextStatus: isPublicReply ? "RESPONDED" : item.status,
      });
      setReplyDrafts((prev) => ({ ...prev, [item.id]: "" }));
      setBanner({
        type: "success",
        text: isPublicReply
          ? `Official public reply posted for ${item.reference_code} (visible on /track).`
          : `Internal private note saved on ${item.reference_code}.`,
      });
      await fetchRecords();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setBanner({
        type: "error",
        text: err.response?.data?.message || "Could not post official reply.",
      });
    } finally {
      setSendingReplyId(null);
    }
  };

  const handleExportCurrentCsv = async () => {
    setExportingCsv(true);
    try {
      if (view === "FEEDBACK") {
        let rowsToExport = feedbackList;
        if (fbMeta.total > feedbackList.length) {
          const res = await portalApi.getFeedbackList({
            page: 1,
            limit: 500,
            status: fbStatus !== "ALL" ? fbStatus : undefined,
            overdueOnly: overdueOnly ? "true" : undefined,
            departmentId: deptFilter || undefined,
            search: search.trim() ? search.trim() : undefined,
          });
          rowsToExport = res.data?.data || feedbackList;
        }
        exportToCsv(
          "hadiya-feedback-sla-report.csv",
          [
            { label: "Reference Code", key: "reference_code" },
            { label: "Department", value: (r) => r.office_name || "General Administration" },
            { label: "Category", key: "category" },
            { label: "Subject", key: "subject" },
            { label: "Status", key: "status" },
            { label: "SLA Overdue", value: (r) => (r.is_overdue ? "YES" : "NO") },
            { label: "SLA Due At", key: "sla_due_at" },
            { label: "Citizen Contact", key: "citizen_contact" },
            { label: "Created At", key: "created_at" },
          ],
          rowsToExport
        );
      } else {
        let logsToExport = auditLogs;
        if (auditMeta.total > auditLogs.length) {
          const res = await portalApi.getAuditLogs({
            page: 1,
            limit: 500,
            search: search.trim() ? search.trim() : undefined,
            role: auditRole !== "ALL" ? auditRole : undefined,
            fromDate: auditFromDate || undefined,
            toDate: auditToDate || undefined,
            securityOnly: securityOnly ? "true" : undefined,
          });
          logsToExport = res.data?.data || auditLogs;
        }
        exportToCsv(
          "hadiya-audit-trail.csv",
          [
            { label: "Timestamp", key: "created_at" },
            { label: "Administrator", key: "actor_name" },
            { label: "Role", key: "actor_role" },
            { label: "Action", key: "action" },
            { label: "Source IP", key: "ip_address" },
            { label: "Target Type", key: "target_type" },
            { label: "Target Title", key: "target_title" },
          ],
          logsToExport
        );
      }
    } catch (err) {
      setBanner({
        type: "error",
        text: err.response?.data?.message || "Failed to export CSV report.",
      });
    } finally {
      setExportingCsv(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          {view === "FEEDBACK" && canSeeFeedback
            ? "Citizen Feedback & Official Responses"
            : isCommOfficer
              ? "Peer Review & Publication History"
              : "System Audit Logs"}
        </h1>

        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          {isSuperAdmin && canSeeFeedback && (
            <>
              <button
                type="button"
                onClick={() => {
                  setView("FEEDBACK");
                  setFbPage(1);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
                  view === "FEEDBACK"
                    ? "bg-[#24211E] text-white shadow-sm"
                    : "bg-white/90 border border-stone-200/80 text-stone-600 hover:bg-stone-100"
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-rose-400" />
                Citizen Feedback ({fbMeta.total || feedbackList.length})
              </button>
              <button
                type="button"
                onClick={() => {
                  setView("AUDIT");
                  setAuditPage(1);
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
                  view === "AUDIT"
                    ? "bg-[#24211E] text-white shadow-sm"
                    : "bg-white/90 border border-stone-200/80 text-stone-600 hover:bg-stone-100"
                }`}
              >
                <History className="w-3.5 h-3.5 text-amber-400" />
                System Audit Logs ({auditMeta.total || auditLogs.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleExportCurrentCsv}
            disabled={
              exportingCsv ||
              (view === "FEEDBACK" ? feedbackList.length === 0 : auditLogs.length === 0)
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
          >
            {exportingCsv ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-700" />
            ) : (
              <Download className="w-3.5 h-3.5 text-emerald-700" />
            )}
            <span>{exportingCsv ? "Exporting..." : "Export CSV"}</span>
          </button>
        </div>
      </div>

      {banner && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between ${
            banner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Content Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        {/* Filter Toolbar */}
        <div className="p-4 sm:p-5 border-b border-gray-100 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="relative w-full lg:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setFbPage(1);
                  setAuditPage(1);
                  setReviewsLimit(20);
                }}
                placeholder={
                  view === "FEEDBACK"
                    ? "Search ref code, office, subject, contact..."
                    : "Search actor, IP address, action, target..."
                }
                className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>

            {view === "FEEDBACK" && canSeeFeedback ? (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setOverdueOnly((v) => !v);
                    setFbPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    overdueOnly
                      ? "border-rose-600 bg-rose-600 text-white"
                      : "border-rose-200 bg-rose-50 text-rose-800 hover:bg-rose-100"
                  }`}
                >
                  <AlertTriangle size={13} />
                  <span>SLA Overdue Only</span>
                </button>

                {isSuperAdmin && offices.length > 0 && (
                  <select
                    value={deptFilter}
                    onChange={(e) => {
                      setDeptFilter(e.target.value);
                      setFbPage(1);
                    }}
                    className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700"
                  >
                    <option value="">All Departments</option>
                    <option value="GENERAL">Unassigned (General Zone)</option>
                    {offices.map((o) => (
                      <option key={o.id} value={String(o.id)}>
                        {o.office_name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={auditRole}
                  onChange={(e) => {
                    setAuditRole(e.target.value);
                    setAuditPage(1);
                  }}
                  className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700"
                >
                  {AUDIT_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {r === "ALL" ? "All Roles" : r}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  value={auditFromDate}
                  onChange={(e) => {
                    setAuditFromDate(e.target.value);
                    setAuditPage(1);
                  }}
                  aria-label="Audit from date"
                  className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-xs text-gray-700"
                />
                <input
                  type="date"
                  value={auditToDate}
                  onChange={(e) => {
                    setAuditToDate(e.target.value);
                    setAuditPage(1);
                  }}
                  aria-label="Audit to date"
                  className="rounded-xl border border-gray-200 bg-gray-50 px-2.5 py-2 text-xs text-gray-700"
                />
                <button
                  type="button"
                  onClick={() => {
                    setSecurityOnly((v) => !v);
                    setAuditPage(1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                    securityOnly
                      ? "border-[#971A28] bg-[#971A28] text-white"
                      : "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                  }`}
                >
                  <ShieldAlert size={13} />
                  <span>Security Events</span>
                </button>
              </div>
            )}
          </div>

          {view === "FEEDBACK" && canSeeFeedback && (
            <div className="flex flex-wrap items-center gap-1.5">
              {FEEDBACK_STATUSES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setFbStatus(st);
                    setFbPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-[11px] font-bold transition cursor-pointer ${
                    fbStatus === st
                      ? "bg-[#181B20] text-[#E5A124]"
                      : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                  }`}
                >
                  {st.replace(/_/g, " ")}
                </button>
              ))}
            </div>
          )}
        </div>

        {view === "FEEDBACK" && isTriageOnly && (
          <div className="mx-4 mt-4 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs font-semibold text-amber-900">
            Feedback Triage &amp; SLA Oversight Mode: Citizen phone/email details and private notes are protected. Route unassigned (&ldquo;General Zone&rdquo;) or misrouted tickets to a responsible department officer to respond.
          </div>
        )}

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs">Loading records...</span>
          </div>
        ) : view === "FEEDBACK" ? (
          <div>
            <div className="divide-y divide-gray-100">
              {feedbackList.length === 0 ? (
                <p className="py-12 text-center text-xs text-gray-400">
                  No citizen feedback inquiries match your current filters.
                </p>
              ) : (
                feedbackList.map((item) => {
                  const replies = Array.isArray(item.responses) ? item.responses : [];
                  return (
                    <div
                      key={item.id}
                      className="p-5 hover:bg-gray-50/40 transition space-y-4"
                    >
                      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                        <div className="space-y-1.5 max-w-2xl">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-md bg-[#0F1117] text-red-400 font-mono text-[11px] font-bold border border-zinc-700">
                              {item.reference_code}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[10px] font-bold uppercase">
                              {item.category?.replace(/_/g, " ")}
                            </span>
                            {item.is_overdue ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-800 text-[10px] font-extrabold uppercase">
                                <AlertTriangle className="w-3 h-3" /> SLA Overdue
                              </span>
                            ) : item.sla_due_at && item.status !== "CLOSED" && item.status !== "RESPONDED" ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-50 text-amber-800 text-[10px] font-bold">
                                <Clock className="w-3 h-3" /> Due{" "}
                                {formatEcDate(item.sla_due_at)}
                              </span>
                            ) : null}
                            <span className="text-[11px] text-gray-400">
                              {item.office_name || "General Administration"} •{" "}
                              {formatEcDateTime(item.created_at)}
                            </span>
                          </div>
                          <h3 className="text-sm font-extrabold text-[#141414]">
                            {item.subject}
                          </h3>
                          <p className="text-xs text-gray-600 leading-relaxed">
                            {item.message}
                          </p>
                          <p className="text-[11px] text-gray-500 font-medium">
                            Citizen Contact: {item.citizen_contact || "Anonymous Citizen"}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          {isSuperAdmin && offices.length > 0 && (
                            <div className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5">
                              <Building2 size={13} className="text-stone-500" />
                              <select
                                value={item.target_department_id ? String(item.target_department_id) : ""}
                                disabled={reassigningId === item.id}
                                onChange={(e) => handleReassignDepartment(item, e.target.value)}
                                aria-label="Reassign department"
                                className="bg-transparent text-[11px] font-bold text-stone-700 focus:outline-none cursor-pointer max-w-[150px]"
                              >
                                <option value="">Route to Department...</option>
                                {offices.map((o) => (
                                  <option key={o.id} value={String(o.id)}>
                                    {o.office_name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {canRespondFeedback && (
                            <select
                              value={item.status}
                              onChange={(e) => handleStatusChange(item.id, e.target.value)}
                              className="px-3 py-2 rounded-xl text-xs font-bold border border-gray-300 bg-white text-[#141414] focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
                            >
                              <option value="NEW">NEW</option>
                              <option value="UNDER_REVIEW">UNDER REVIEW</option>
                              <option value="RESPONDED">RESPONDED</option>
                              <option value="CLOSED">CLOSED</option>
                            </select>
                          )}
                        </div>
                      </div>

                      {/* Response Thread & Reply Box */}
                      <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-3.5 space-y-3">
                        {replies.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-[10px] font-extrabold uppercase tracking-wider text-stone-500">
                              Official Response History ({replies.length})
                            </p>
                            {replies.map((r) => (
                              <div
                                key={r.id}
                                className={`rounded-xl border bg-white p-3 text-xs space-y-1 ${
                                  r.is_public ? "border-emerald-200" : "border-amber-200"
                                }`}
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                                  <span
                                    className={`font-bold inline-flex items-center gap-1 ${
                                      r.is_public ? "text-emerald-800" : "text-amber-800"
                                    }`}
                                  >
                                    <CheckCircle2 className="w-3 h-3" />
                                    {r.responder_name || "Official"} ({r.responder_role})
                                    <span
                                      className={`ml-1 rounded px-1.5 py-0.5 text-[9px] uppercase ${
                                        r.is_public
                                          ? "bg-emerald-50 text-emerald-700"
                                          : "bg-amber-50 text-amber-800"
                                      }`}
                                    >
                                      {r.is_public ? "Public" : "Internal"}
                                    </span>
                                  </span>
                                  <span className="text-stone-400">
                                    {formatEcDateTime(r.created_at)}
                                  </span>
                                </div>
                                <p className="text-stone-700 whitespace-pre-line">
                                  {r.response_text}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        {canRespondFeedback ? (
                          <div className="flex flex-col sm:flex-row gap-2">
                            <input
                              type="text"
                              value={replyDrafts[item.id] || ""}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value,
                                }))
                              }
                              placeholder={
                                replyVisibility[item.id] !== false
                                  ? "Write an official public reply (shown on /track)..."
                                  : "Write an internal private staff note..."
                              }
                              className="flex-1 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs focus:border-[#971A28] focus:outline-none"
                            />
                            <select
                              value={replyVisibility[item.id] !== false ? "PUBLIC" : "PRIVATE"}
                              onChange={(e) =>
                                setReplyVisibility((prev) => ({
                                  ...prev,
                                  [item.id]: e.target.value === "PUBLIC",
                                }))
                              }
                              aria-label="Reply visibility"
                              className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-[11px] font-bold text-stone-700 cursor-pointer"
                            >
                              <option value="PUBLIC">Public Reply (/track)</option>
                              <option value="PRIVATE">Internal Note (Private)</option>
                            </select>
                            <button
                              type="button"
                              disabled={
                                sendingReplyId === item.id ||
                                !(replyDrafts[item.id] || "").trim()
                              }
                              onClick={() => handleSendReply(item)}
                              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#971A28] hover:bg-[#7E1420] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer shrink-0"
                            >
                              {sendingReplyId === item.id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Send className="w-3.5 h-3.5" />
                              )}
                              <span>Post Reply</span>
                            </button>
                          </div>
                        ) : (
                          <p className="text-[11px] font-semibold text-amber-800">
                            Official responses and status resolution are restricted to the assigned Department Officer.
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {fbMeta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-5 py-3 text-xs font-semibold text-gray-600">
                <span>
                  Page {fbMeta.page} of {fbMeta.totalPages} ({fbMeta.total} total)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={fbPage <= 1}
                    onClick={() => setFbPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={fbPage >= fbMeta.totalPages}
                    onClick={() => setFbPage((p) => Math.min(fbMeta.totalPages, p + 1))}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-gray-200">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                    <th className="py-3.5 px-5">Timestamp</th>
                    <th className="py-3.5 px-4">Administrator</th>
                    <th className="py-3.5 px-4">Role</th>
                    <th className="py-3.5 px-4">Action</th>
                    <th className="py-3.5 px-4">Source IP</th>
                    <th className="py-3.5 px-5">Target Record</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-gray-400">
                        No audit log events match your filters.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map((log) => {
                      const isAnomaly = isSecurityAnomalyLog(log.action);
                      return (
                        <tr
                          key={log.id}
                          className={
                            isAnomaly
                              ? "bg-rose-50/60 hover:bg-rose-50"
                              : "hover:bg-gray-50/70"
                          }
                        >
                          <td className="py-3.5 px-5 text-gray-500 whitespace-nowrap">
                            {formatEcDateTime(log.created_at)}
                          </td>
                          <td className="py-3.5 px-4 font-bold text-[#141414]">
                            {log.actor_name || "System"}
                          </td>
                          <td className="py-3.5 px-4">
                            <span className="px-2 py-0.5 rounded bg-[#0F1117] text-white text-[10px] font-extrabold uppercase border border-zinc-700">
                              {log.actor_role || "SYSTEM"}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-semibold text-gray-800">
                            <span className="inline-flex items-center gap-1.5">
                              {isAnomaly && (
                                <ShieldAlert size={13} className="text-rose-600 shrink-0" />
                              )}
                              <span>{log.action}</span>
                            </span>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[11px] text-gray-500 whitespace-nowrap">
                            {log.ip_address || "—"}
                          </td>
                          <td className="py-3.5 px-5 text-gray-600">
                            {log.target_title ||
                              `${log.target_type || ""} #${log.target_id || ""}`}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {auditMeta.totalPages > 1 && (
              <div className="flex items-center justify-between bg-gray-50 px-5 py-3 text-xs font-semibold text-gray-600">
                <span>
                  Page {auditMeta.page} of {auditMeta.totalPages} ({auditMeta.total} events)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={auditPage <= 1}
                    onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={auditPage >= auditMeta.totalPages}
                    onClick={() => setAuditPage((p) => Math.min(auditMeta.totalPages, p + 1))}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}

            {reviewsList.length > 0 && (() => {
              const reviewSearch = view === "AUDIT" ? search.trim().toLowerCase() : "";
              const filteredReviews = reviewSearch
                ? reviewsList.filter(
                    (rev) =>
                      rev.content_title?.toLowerCase().includes(reviewSearch) ||
                      rev.reviewer_name?.toLowerCase().includes(reviewSearch) ||
                      rev.decision?.toLowerCase().includes(reviewSearch) ||
                      rev.comment?.toLowerCase().includes(reviewSearch)
                  )
                : reviewsList;
              if (filteredReviews.length === 0) return null;
              return (
                <div className="p-5 bg-[#FAF8F5] space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-700">
                    Editorial Review Decisions History ({filteredReviews.length})
                  </h3>
                  <div className="space-y-2">
                    {filteredReviews.slice(0, reviewsLimit).map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-0.5">
                          <div className="font-bold text-[#141414]">
                            {rev.content_title || `Content #${rev.content_id}`}
                            <span className="ml-2 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-amber-50 text-amber-800 border border-amber-200">
                              {rev.decision}
                            </span>
                          </div>
                          {(rev.comment || rev.comments) && (
                            <p className="text-stone-600">{rev.comment || rev.comments}</p>
                          )}
                        </div>
                        <div className="text-[11px] text-stone-400 shrink-0">
                          {rev.reviewer_name || "Peer Reviewer"} •{" "}
                          {formatEcDateTime(rev.reviewed_at || rev.created_at)}
                        </div>
                      </div>
                    ))}
                  </div>
                  {filteredReviews.length > reviewsLimit && (
                    <div className="flex justify-center pt-1">
                      <button
                        type="button"
                        onClick={() => setReviewsLimit((prev) => prev + 20)}
                        className="rounded-xl border border-stone-300 bg-white px-4 py-1.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        Show 20 More ({filteredReviews.length - reviewsLimit} remaining)
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
