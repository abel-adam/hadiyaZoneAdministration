import React, { useState, useEffect, useCallback } from "react";
import {
  MessageSquare,
  History,
  Loader2,
  CheckCircle2,
  Search,
} from "lucide-react";
import { portalApi } from "../../services/api";

export default function FeedbackAndAuditPage({ initialView = "FEEDBACK" }) {
  const [view, setView] = useState(initialView); // 'FEEDBACK' | 'AUDIT'
  const [feedbackList, setFeedbackList] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  useEffect(() => {
    setView(initialView);
  }, [initialView]);

  const fetchRecords = useCallback(async () => {
    setLoading(true);
    try {
      const [fbRes, auditRes] = await Promise.all([
        portalApi.getFeedbackList(),
        portalApi.getAuditLogs(),
      ]);
      setFeedbackList(fbRes.data?.data || []);
      setAuditLogs(auditRes.data?.data || []);
    } catch (err) {
      console.error("Error loading governance records:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const handleStatusChange = async (id, newStatus) => {
    try {
      await portalApi.updateFeedbackStatus(id, newStatus);
      setFeedbackList((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, status: newStatus } : item,
        ),
      );
    } catch (err) {
      console.error("Failed to update feedback status:", err);
    }
  };

  const filteredFeedback = feedbackList.filter(
    (f) =>
      !search.trim() ||
      f.reference_code?.toLowerCase().includes(search.toLowerCase()) ||
      f.subject?.toLowerCase().includes(search.toLowerCase()) ||
      f.message?.toLowerCase().includes(search.toLowerCase()),
  );

  const filteredAudit = auditLogs.filter(
    (l) =>
      !search.trim() ||
      l.action?.toLowerCase().includes(search.toLowerCase()) ||
      l.actor_name?.toLowerCase().includes(search.toLowerCase()) ||
      l.target_title?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative z-10">
          <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
            Transparency & Oversight
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            {view === "FEEDBACK"
              ? "Citizen Feedback & Inquiries"
              : "System Audit Logs"}
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">
            {view === "FEEDBACK"
              ? "Review citizen submissions and update resolution status."
              : "Chronological record of administrative logins, content reviews, and settings changes."}
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setView("FEEDBACK")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
              view === "FEEDBACK"
                ? "bg-[#24211E] text-white shadow-sm"
                : "bg-white/90 border border-stone-200/80 text-stone-600 hover:bg-stone-100"
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5 text-rose-400" />
            Citizen Feedback ({feedbackList.length})
          </button>
          <button
            type="button"
            onClick={() => setView("AUDIT")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
              view === "AUDIT"
                ? "bg-[#24211E] text-white shadow-sm"
                : "bg-white/90 border border-stone-200/80 text-stone-600 hover:bg-stone-100"
            }`}
          >
            <History className="w-3.5 h-3.5 text-amber-400" />
            System Audit Logs ({auditLogs.length})
          </button>
        </div>
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                view === "FEEDBACK"
                  ? "Search reference code or subject..."
                  : "Search actor, action, or target..."
              }
              className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs">Loading records...</span>
          </div>
        ) : view === "FEEDBACK" ? (
          <div className="divide-y divide-gray-100">
            {filteredFeedback.length === 0 ? (
              <p className="py-12 text-center text-xs text-gray-400">
                No citizen feedback inquiries found.
              </p>
            ) : (
              filteredFeedback.map((item) => (
                <div
                  key={item.id}
                  className="p-5 hover:bg-gray-50/70 transition flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-md bg-[#0F1117] text-red-400 font-mono text-[11px] font-bold border border-zinc-700">
                        {item.reference_code}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-md bg-gray-100 text-gray-700 text-[10px] font-bold uppercase">
                        {item.category?.replace("_", " ")}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {item.office_name || "General Administration"} •{" "}
                        {new Date(item.created_at).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#141414]">
                      {item.subject}
                    </h3>
                    <p className="text-xs text-gray-600 leading-relaxed">
                      {item.message}
                    </p>
                    <p className="text-[11px] text-gray-500 font-medium">
                      Citizen Contact:{" "}
                      {item.citizen_contact || "Anonymous Citizen"}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <select
                      value={item.status}
                      onChange={(e) =>
                        handleStatusChange(item.id, e.target.value)
                      }
                      className="px-3 py-2 rounded-xl text-xs font-bold border border-gray-300 bg-white text-[#141414] focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
                    >
                      <option value="NEW">NEW</option>
                      <option value="UNDER_REVIEW">UNDER REVIEW</option>
                      <option value="RESPONDED">RESPONDED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                  <th className="py-3.5 px-5">Timestamp</th>
                  <th className="py-3.5 px-4">Administrator</th>
                  <th className="py-3.5 px-4">Role</th>
                  <th className="py-3.5 px-4">Action</th>
                  <th className="py-3.5 px-5">Target Record</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredAudit.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/70">
                    <td className="py-3.5 px-5 text-gray-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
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
                      {log.action}
                    </td>
                    <td className="py-3.5 px-5 text-gray-600">
                      {log.target_title ||
                        `${log.target_type || ""} #${log.target_id || ""}`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
