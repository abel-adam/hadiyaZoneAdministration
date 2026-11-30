import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  FileCheck2,
  Calendar,
  Search,
  Loader2,
  Download,
  Eye,
  X,
  CheckCircle2,
  AlertCircle,
  Clock,
  Building2,
  List,
  CalendarDays,
  Send,
  MessageSquare,
} from "lucide-react";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ScheduleCalendar from "../../components/common/ScheduleCalendar";
import { getTodayLocalDateStr } from "../../utils/dateSchedule";
import { exportToCsv } from "../../utils/exportReport";
import { hasPerm } from "../../utils/adminPermissions";

const REQUEST_STATUSES = [
  "SUBMITTED",
  "UNDER_VERIFICATION",
  "ACTION_REQUIRED",
  "APPROVED",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "REJECTED",
];

const APPOINTMENT_STATUSES = [
  "BOOKED",
  "CHECKED_IN",
  "COMPLETED",
  "CANCELLED",
  "NO_SHOW",
];

const STATUS_BADGE = {
  SUBMITTED: "bg-sky-100 text-sky-800",
  UNDER_VERIFICATION: "bg-amber-100 text-amber-800",
  ACTION_REQUIRED: "bg-rose-100 text-rose-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  READY_FOR_PICKUP: "bg-emerald-100 text-emerald-800",
  COMPLETED: "bg-emerald-200 text-emerald-900",
  REJECTED: "bg-rose-100 text-rose-800",
  BOOKED: "bg-sky-100 text-sky-800",
  CHECKED_IN: "bg-amber-100 text-amber-800",
  CANCELLED: "bg-stone-100 text-stone-600",
  NO_SHOW: "bg-rose-100 text-rose-800",
};

export default function ServiceRequestsPage({ initialTab = "REQUESTS" }) {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const isDepartmentScoped = user?.role === "DEPARTMENT_OFFICER";
  const canHandleRequests = hasPerm(user, "manage_service_requests");
  const canManageAppointments = hasPerm(user, "manage_appointments");
  const canTriageTickets = hasPerm(user, "triage_tickets");
  const isTriageOnly = !canHandleRequests && canTriageTickets;

  const [activeTab, setActiveTab] = useState(
    initialTab === "APPOINTMENTS" && canManageAppointments ? "APPOINTMENTS" : "REQUESTS"
  );
  const [aptViewMode, setAptViewMode] = useState("TABLE"); // "TABLE" | "CALENDAR"
  const [selectedCalDate, setSelectedCalDate] = useState(getTodayLocalDateStr);

  const [requests, setRequests] = useState([]);
  const [reqMeta, setReqMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [appointments, setAppointments] = useState([]);
  const [aptMeta, setAptMeta] = useState({ total: 0, page: 1, totalPages: 1 });
  const [offices, setOffices] = useState([]);

  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("");
  const [reqPage, setReqPage] = useState(1);
  const [aptPage, setAptPage] = useState(1);
  const [feedback, setFeedback] = useState(null);

  // Selected application modal state
  const [selectedReq, setSelectedReq] = useState(null);
  const [nextStatus, setNextStatus] = useState("UNDER_VERIFICATION");
  const [officerRemarks, setOfficerRemarks] = useState("");
  const [reassignDeptId, setReassignDeptId] = useState("");
  const [reassigning, setReassigning] = useState(false);
  const [savingDecision, setSavingDecision] = useState(false);
  const [modalError, setModalError] = useState("");
  const [downloadingId, setDownloadingId] = useState(null);

  // Selected appointment inspection & response modal state
  const [selectedApt, setSelectedApt] = useState(null);
  const [aptNextStatus, setAptNextStatus] = useState("BOOKED");
  const [aptOfficerNotes, setAptOfficerNotes] = useState("");
  const [aptReplyText, setAptReplyText] = useState("");
  const [aptReplyPublic, setAptReplyPublic] = useState(true);
  const [savingAptStatus, setSavingAptStatus] = useState(false);
  const [sendingAptReply, setSendingAptReply] = useState(false);
  const [aptModalError, setAptModalError] = useState("");

  useEffect(() => {
    setActiveTab(
      initialTab === "APPOINTMENTS" && canManageAppointments ? "APPOINTMENTS" : "REQUESTS"
    );
  }, [initialTab, canManageAppointments]);

  useEffect(() => {
    if (isSuperAdmin || canTriageTickets) {
      portalApi
        .getOffices()
        .then((res) => setOffices(res.data?.data || []))
        .catch(() => {});
    }
  }, [isSuperAdmin, canTriageTickets]);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const commonParams = {
        status: statusFilter !== "ALL" ? statusFilter : undefined,
        search: search.trim() || undefined,
        departmentId: deptFilter || undefined,
      };
      const [reqRes, aptRes] = await Promise.allSettled([
        portalApi.getAdminServiceRequests({
          ...commonParams,
          page: reqPage,
          limit: 20,
        }),
        canManageAppointments
          ? portalApi.getAdminAppointments({
              ...commonParams,
              page: aptViewMode === "CALENDAR" ? 1 : aptPage,
              limit: aptViewMode === "CALENDAR" ? 200 : 20,
            })
          : Promise.resolve({ data: { data: [], meta: { total: 0, page: 1, totalPages: 1 } } }),
      ]);
      if (reqRes.status === "fulfilled") {
        setRequests(reqRes.value.data?.data || []);
        setReqMeta(reqRes.value.data?.meta || { total: 0, page: 1, totalPages: 1 });
      }
      if (aptRes.status === "fulfilled") {
        setAppointments(aptRes.value.data?.data || []);
        setAptMeta(aptRes.value.data?.meta || { total: 0, page: 1, totalPages: 1 });
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load citizen service queues.",
      });
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search, deptFilter, reqPage, aptPage, aptViewMode, canManageAppointments]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openProcessModal = (reqItem) => {
    setSelectedReq(reqItem);
    setNextStatus(reqItem.status || "UNDER_VERIFICATION");
    setOfficerRemarks(reqItem.officer_remarks || "");
    setReassignDeptId(reqItem.department_id ? String(reqItem.department_id) : "");
    setModalError("");
  };

  const handleSaveRequestDecision = async (e) => {
    e.preventDefault();
    if (!selectedReq) return;
    setSavingDecision(true);
    setModalError("");
    try {
      await portalApi.updateServiceRequestStatus(selectedReq.id, {
        status: nextStatus,
        officerRemarks: officerRemarks.trim(),
      });
      setSelectedReq(null);
      setFeedback({
        type: "success",
        text: `Updated ${selectedReq.reference_code} to ${nextStatus.replace(/_/g, " ")}.`,
      });
      await loadData();
    } catch (err) {
      setModalError(
        err.response?.data?.message || "Failed to update service request status."
      );
    } finally {
      setSavingDecision(false);
    }
  };

  const handleReassignDepartment = async () => {
    if (!selectedReq || !reassignDeptId) return;
    if (Number(reassignDeptId) === Number(selectedReq.department_id)) return;
    setReassigning(true);
    setModalError("");
    try {
      const res = await portalApi.reassignServiceRequestDepartment(
        selectedReq.id,
        Number(reassignDeptId)
      );
      setFeedback({
        type: "success",
        text: res.data?.message || `Reassigned ${selectedReq.reference_code} cleanly.`,
      });
      setSelectedReq(null);
      await loadData();
    } catch (err) {
      setModalError(err.response?.data?.message || "Could not reassign department.");
    } finally {
      setReassigning(false);
    }
  };

  const handleInlineReassign = async (reqItem, targetDeptId) => {
    if (!targetDeptId || Number(targetDeptId) === Number(reqItem.department_id)) return;
    setReassigning(true);
    setFeedback(null);
    try {
      const res = await portalApi.reassignServiceRequestDepartment(
        reqItem.id,
        Number(targetDeptId)
      );
      setFeedback({
        type: "success",
        text: res.data?.message || `Reassigned ${reqItem.reference_code} cleanly.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not reassign department.",
      });
    } finally {
      setReassigning(false);
    }
  };

  const handleDownloadAttachment = async (requestId, attachment) => {
    setDownloadingId(attachment.id);
    try {
      const res = await portalApi.downloadServiceAttachment(requestId, attachment.id);
      const blob = new Blob([res.data], {
        type: attachment.mime_type || "application/octet-stream",
      });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = attachment.original_file_name || `attachment-${attachment.id}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err) {
      setModalError(
        err.response?.data?.message || "Could not download attachment file."
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleUpdateAppointment = async (apt, statusVal, notesVal) => {
    try {
      await portalApi.updateAppointmentStatus(apt.id, {
        status: statusVal,
        ...(notesVal !== undefined ? { notes: notesVal } : {}),
      });
      setFeedback({
        type: "success",
        text: `Appointment ${apt.confirmation_code} marked as ${statusVal.replace(/_/g, " ")}.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to update appointment.",
      });
    }
  };

  const openAppointmentModal = (apt) => {
    setSelectedApt(apt);
    setAptNextStatus(apt.status || "BOOKED");
    setAptOfficerNotes(apt.notes || "");
    setAptReplyText("");
    setAptReplyPublic(true);
    setAptModalError("");
  };

  const refreshSelectedAppointment = async (aptId) => {
    const res = await portalApi.getAdminAppointments({
      status: statusFilter !== "ALL" ? statusFilter : undefined,
      search: search.trim() || undefined,
      departmentId: deptFilter || undefined,
      page: aptViewMode === "CALENDAR" ? 1 : aptPage,
      limit: aptViewMode === "CALENDAR" ? 200 : 20,
    });
    const list = res.data?.data || [];
    setAppointments(list);
    setAptMeta(res.data?.meta || { total: 0, page: 1, totalPages: 1 });
    const fresh = list.find((item) => Number(item.id) === Number(aptId));
    if (fresh) {
      setSelectedApt(fresh);
      setAptNextStatus(fresh.status || "BOOKED");
      setAptOfficerNotes(fresh.notes || "");
    } else {
      setSelectedApt(null);
    }
  };

  const handleSaveAppointmentStatus = async (e) => {
    e.preventDefault();
    if (!selectedApt) return;
    setSavingAptStatus(true);
    setAptModalError("");
    try {
      await portalApi.updateAppointmentStatus(selectedApt.id, {
        status: aptNextStatus,
        notes: aptOfficerNotes.trim(),
      });
      setFeedback({
        type: "success",
        text: `Appointment ${selectedApt.confirmation_code} updated to ${aptNextStatus.replace(/_/g, " ")}.`,
      });
      await refreshSelectedAppointment(selectedApt.id);
    } catch (err) {
      setAptModalError(
        err.response?.data?.message || "Failed to update appointment status."
      );
    } finally {
      setSavingAptStatus(false);
    }
  };

  const handlePostAppointmentReply = async () => {
    if (!selectedApt) return;
    const cleanText = aptReplyText.trim();
    if (!cleanText) return;
    setSendingAptReply(true);
    setAptModalError("");
    try {
      await portalApi.postAppointmentResponse(selectedApt.id, {
        responseText: cleanText,
        isPublic: aptReplyPublic,
        nextStatus: aptNextStatus,
      });
      setAptReplyText("");
      setFeedback({
        type: "success",
        text: aptReplyPublic
          ? `Official public reply posted for ${selectedApt.confirmation_code} (visible on /track).`
          : `Internal private staff note saved on ${selectedApt.confirmation_code}.`,
      });
      await refreshSelectedAppointment(selectedApt.id);
    } catch (err) {
      setAptModalError(
        err.response?.data?.message || "Could not post appointment response."
      );
    } finally {
      setSendingAptReply(false);
    }
  };

  const handleExportCsv = () => {
    if (activeTab === "REQUESTS") {
      exportToCsv(
        "hadiya-eservice-requests.csv",
        [
          { label: "Tracking Code", key: "reference_code" },
          { label: "Applicant Name", key: "applicant_name" },
          { label: "Phone", key: "applicant_phone" },
          { label: "Woreda", key: "woreda_name" },
          { label: "Service Title", key: "service_title" },
          { label: "Department", key: "office_name" },
          { label: "Status", key: "status" },
          { label: "Submitted At", key: "submitted_at" },
        ],
        requests
      );
    } else {
      exportToCsv(
        "hadiya-office-appointments.csv",
        [
          { label: "Confirmation Code", key: "confirmation_code" },
          { label: "Citizen Name", key: "citizen_name" },
          { label: "Phone", key: "citizen_phone" },
          { label: "Email", key: "citizen_email" },
          { label: "Woreda", key: "woreda_name" },
          { label: "ID Number", key: "national_or_kebele_id" },
          { label: "Visit Date", value: (a) => String(a.appointment_date || "").slice(0, 10) },
          { label: "Time Slot", key: "time_slot" },
          { label: "Department", key: "office_name" },
          { label: "Purpose", value: (a) => a.purpose || a.service_title || "Office Visit" },
          { label: "Citizen Notes", key: "citizen_notes" },
          { label: "Officer Notes", key: "notes" },
          { label: "Status", key: "status" },
        ],
        appointments
      );
    }
  };

  const calendarEvents = useMemo(
    () =>
      appointments.map((a) => ({
        kind: "APPOINTMENT",
        code: a.confirmation_code,
        title: a.citizen_name,
        dateStr: String(a.appointment_date || "").slice(0, 10),
        subLabel: a.time_slot,
        status: a.status,
        raw: a,
      })),
    [appointments]
  );

  const selectedDayAppointments = useMemo(
    () =>
      appointments.filter(
        (a) => String(a.appointment_date || "").slice(0, 10) === selectedCalDate
      ),
    [appointments, selectedCalDate]
  );

  return (
    <div className="space-y-5 pb-10">
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative z-10">
          <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
            {isDepartmentScoped
              ? "Department Case Worker Desk"
              : isTriageOnly
                ? "E-Service Ticket Routing & SLA Oversight"
                : "Citizen E-Services & Appointments"}
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            {activeTab === "REQUESTS"
              ? `${isTriageOnly ? "E-Service Ticket Triage" : "Citizen Service Requests"} (${reqMeta.total || requests.length})`
              : `Hosaena Office Appointments (${aptMeta.total || appointments.length})`}
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">
            {isTriageOnly
              ? "Monitor cross-department e-service queues and transfer misrouted tickets. Citizen ID scans and approvals remain restricted to Department Officers."
              : "Verify private citizen attachments, progress e-service workflows, and check in scheduled visitors."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab("REQUESTS");
              setStatusFilter("ALL");
              setReqPage(1);
            }}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
              activeTab === "REQUESTS"
                ? "bg-[#24211E] text-white shadow-sm"
                : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
            }`}
          >
            <FileCheck2 className="w-3.5 h-3.5 text-rose-400" />
            <span>Requests ({reqMeta.total || requests.length})</span>
          </button>
          {canManageAppointments && (
            <button
              type="button"
              onClick={() => {
                setActiveTab("APPOINTMENTS");
                setStatusFilter("ALL");
                setAptPage(1);
              }}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
                activeTab === "APPOINTMENTS"
                  ? "bg-[#24211E] text-white shadow-sm"
                  : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
              }`}
            >
              <Calendar className="w-3.5 h-3.5 text-amber-400" />
              <span>Appointments ({aptMeta.total || appointments.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={activeTab === "REQUESTS" ? requests.length === 0 : appointments.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 text-emerald-700" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setReqPage(1);
                  setAptPage(1);
                }}
                placeholder="Search code (HZ-SRV / HZ-APT), citizen name, or phone..."
                className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isSuperAdmin && offices.length > 0 && (
                <select
                  value={deptFilter}
                  onChange={(e) => {
                    setDeptFilter(e.target.value);
                    setReqPage(1);
                    setAptPage(1);
                  }}
                  className="rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700"
                >
                  <option value="">All Departments</option>
                  {offices.map((o) => (
                    <option key={o.id} value={String(o.id)}>
                      {o.office_name}
                    </option>
                  ))}
                </select>
              )}

              {activeTab === "APPOINTMENTS" && (
                <div className="inline-flex rounded-xl border border-gray-200 bg-gray-50 p-0.5">
                  <button
                    type="button"
                    onClick={() => setAptViewMode("TABLE")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                      aptViewMode === "TABLE" ? "bg-[#181B20] text-[#E5A124]" : "text-gray-600"
                    }`}
                  >
                    <List size={13} />
                    <span>Table</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAptViewMode("CALENDAR")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                      aptViewMode === "CALENDAR" ? "bg-[#181B20] text-[#E5A124]" : "text-gray-600"
                    }`}
                  >
                    <CalendarDays size={13} />
                    <span>Calendar</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {["ALL", ...(activeTab === "REQUESTS" ? REQUEST_STATUSES : APPOINTMENT_STATUSES)].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setStatusFilter(st);
                    setReqPage(1);
                    setAptPage(1);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                    statusFilter === st
                      ? "bg-[#0F1117] text-white border-l-2 border-red-600"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {st.replace(/_/g, " ")}
                </button>
              )
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs">Loading department queue...</span>
          </div>
        ) : activeTab === "REQUESTS" ? (
          requests.length === 0 ? (
            <div className="py-16 text-center px-4 text-xs text-stone-500">
              No citizen e-service applications matched your filters.
            </div>
          ) : (
            <div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                      <th className="py-3.5 px-5">Tracking Code</th>
                      <th className="py-3.5 px-4">Applicant</th>
                      <th className="py-3.5 px-4">Service &amp; Desk</th>
                      <th className="py-3.5 px-4">Files</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-5 text-right">
                        {isTriageOnly ? "Route Department" : "Process"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {requests.map((reqItem) => (
                      <tr key={reqItem.id} className="hover:bg-gray-50/80 transition">
                        <td className="py-4 px-5">
                          <span className="font-mono font-extrabold text-[#971A28] bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200">
                            {reqItem.reference_code}
                          </span>
                          <div className="text-[10px] text-stone-400 mt-1">
                            {new Date(reqItem.submitted_at).toLocaleDateString()}
                          </div>
                        </td>
                        <td className="py-4 px-4">
                          <p className="font-bold text-[#141414]">
                            {reqItem.applicant_name}
                          </p>
                          <p className="text-[11px] text-stone-500">
                            {reqItem.applicant_phone}
                            {reqItem.woreda_name ? ` • ${reqItem.woreda_name}` : ""}
                          </p>
                        </td>
                        <td className="py-4 px-4 max-w-xs">
                          <p className="font-bold text-[#141414] truncate">
                            {reqItem.service_title}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {reqItem.office_name}
                          </p>
                        </td>
                        <td className="py-4 px-4 text-stone-600 font-semibold">
                          {isTriageOnly
                            ? "Protected (Dept Only)"
                            : `${Array.isArray(reqItem.attachments) ? reqItem.attachments.length : 0} attached`}
                        </td>
                        <td className="py-4 px-4">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                              STATUS_BADGE[reqItem.status] || "bg-stone-100 text-stone-700"
                            }`}
                          >
                            {reqItem.status?.replace(/_/g, " ")}
                          </span>
                        </td>
                        <td className="py-4 px-5 text-right">
                          {canHandleRequests ? (
                            <button
                              type="button"
                              onClick={() => openProcessModal(reqItem)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#24211E] hover:bg-black text-white font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-amber-400" />
                              <span>Inspect</span>
                            </button>
                          ) : (
                            <select
                              value={reqItem.department_id ? String(reqItem.department_id) : ""}
                              disabled={reassigning}
                              onChange={(e) => handleInlineReassign(reqItem, e.target.value)}
                              aria-label={`Transfer ${reqItem.reference_code} department`}
                              className="rounded-xl border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[11px] font-bold text-stone-800 cursor-pointer max-w-[175px]"
                            >
                              {offices.map((o) => (
                                <option key={o.id} value={String(o.id)}>
                                  {o.office_name}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {reqMeta.totalPages > 1 && (
                <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-5 py-3 text-xs font-semibold text-gray-600">
                  <span>
                    Page {reqMeta.page} of {reqMeta.totalPages} ({reqMeta.total} requests)
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={reqPage <= 1}
                      onClick={() => setReqPage((p) => Math.max(1, p - 1))}
                      className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      disabled={reqPage >= reqMeta.totalPages}
                      onClick={() => setReqPage((p) => Math.min(reqMeta.totalPages, p + 1))}
                      className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </div>
          )
        ) : aptViewMode === "CALENDAR" ? (
          <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7">
              <ScheduleCalendar
                mode="schedule"
                title="Office Appointment Monthly Schedule"
                selectedDate={selectedCalDate}
                onSelectDate={setSelectedCalDate}
                events={calendarEvents}
              />
            </div>
            <div className="lg:col-span-5 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-stone-200 pb-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#971A28]">
                    Visitor Queue for Date
                  </span>
                  <h3 className="text-sm font-extrabold text-stone-900">
                    {selectedCalDate}
                  </h3>
                </div>
                <span className="rounded-full bg-white border border-stone-200 px-2.5 py-0.5 text-xs font-bold text-stone-700">
                  {selectedDayAppointments.length}
                </span>
              </div>
              {selectedDayAppointments.length === 0 ? (
                <p className="py-8 text-center text-xs text-stone-400">
                  No office visits scheduled on {selectedCalDate}.
                </p>
              ) : (
                <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
                  {selectedDayAppointments.map((apt) => (
                    <div
                      key={apt.id}
                      className="rounded-xl border border-stone-200 bg-white p-3 text-xs space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-amber-900 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                          {apt.confirmation_code}
                        </span>
                        <span className="text-[11px] font-bold text-emerald-700">
                          {apt.time_slot}
                        </span>
                      </div>
                      <div>
                        <p className="font-bold text-stone-900">{apt.citizen_name}</p>
                        <p className="text-[11px] text-stone-500">
                          {apt.citizen_phone} • {apt.office_name}
                          {apt.woreda_name ? ` • ${apt.woreda_name}` : ""}
                        </p>
                        <p className="text-[11px] text-stone-700 font-medium mt-0.5">
                          {apt.purpose || apt.service_title || "Office Visit"}
                        </p>
                        {apt.citizen_notes && (
                          <p className="text-[11px] text-stone-500 mt-0.5 line-clamp-2">
                            Note: {apt.citizen_notes}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={apt.status}
                          onChange={(e) => handleUpdateAppointment(apt, e.target.value)}
                          className="flex-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-stone-300 bg-stone-50 text-stone-800 cursor-pointer"
                        >
                          {APPOINTMENT_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st.replace(/_/g, " ")}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => openAppointmentModal(apt)}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#24211E] hover:bg-black px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer shrink-0"
                        >
                          <MessageSquare className="w-3 h-3 text-amber-400" />
                          <span>Respond ({Array.isArray(apt.responses) ? apt.responses.length : 0})</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : appointments.length === 0 ? (
          <div className="py-16 text-center px-4 text-xs text-stone-500">
            No scheduled office appointments matched your filters.
          </div>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                    <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                      <th className="py-3.5 px-5">Pass Code</th>
                      <th className="py-3.5 px-4">Citizen &amp; Location</th>
                      <th className="py-3.5 px-4">Date &amp; Slot</th>
                      <th className="py-3.5 px-4">Desk, Purpose &amp; Details</th>
                      <th className="py-3.5 px-4">Status &amp; Replies</th>
                      <th className="py-3.5 px-5 text-right">Inspect &amp; Respond</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 text-xs">
                    {appointments.map((apt) => {
                      const repliesCount = Array.isArray(apt.responses) ? apt.responses.length : 0;
                      const publicRepliesCount = Array.isArray(apt.responses)
                        ? apt.responses.filter((r) => r.is_public).length
                        : 0;
                      return (
                        <tr key={apt.id} className="hover:bg-gray-50/80 transition align-top">
                          <td className="py-4 px-5 whitespace-nowrap">
                            <span className="font-mono font-extrabold text-amber-900 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200">
                              {apt.confirmation_code}
                            </span>
                            {apt.service_request_code && (
                              <div className="text-[10px] font-mono text-stone-400 mt-1">
                                Ref: {apt.service_request_code}
                              </div>
                            )}
                          </td>
                          <td className="py-4 px-4">
                            <p className="font-bold text-[#141414]">
                              {apt.citizen_name}
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {apt.citizen_phone}
                              {apt.citizen_email ? ` • ${apt.citizen_email}` : ""}
                            </p>
                            {(apt.woreda_name || apt.national_or_kebele_id) && (
                              <p className="text-[10px] text-stone-400 mt-0.5">
                                {apt.woreda_name || "Zone HQ"}
                                {apt.national_or_kebele_id ? ` • ID: ${apt.national_or_kebele_id}` : ""}
                              </p>
                            )}
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap">
                            <p className="font-bold text-[#141414]">
                              {String(apt.appointment_date).slice(0, 10)}
                            </p>
                            <p className="text-[11px] text-emerald-700 font-semibold flex items-center gap-1">
                              <Clock className="w-3 h-3" /> {apt.time_slot}
                            </p>
                          </td>
                          <td className="py-4 px-4 max-w-sm">
                            <p className="font-semibold text-[#141414]">
                              {apt.purpose || apt.service_title || "Office Visit"}
                            </p>
                            {apt.service_title && apt.purpose && apt.purpose !== apt.service_title && (
                              <p className="text-[11px] text-stone-600 mt-0.5">
                                Service: {apt.service_title}
                              </p>
                            )}
                            <p className="text-[11px] text-stone-500 flex items-center gap-1 mt-0.5">
                              <Building2 className="w-3 h-3 shrink-0" />
                              {apt.office_name}
                            </p>
                            {apt.citizen_notes && (
                              <p className="text-[11px] text-stone-600 mt-1 bg-stone-50 border border-stone-200/80 rounded-lg px-2 py-1 line-clamp-2">
                                {apt.citizen_notes}
                              </p>
                            )}
                          </td>
                          <td className="py-4 px-4 whitespace-nowrap space-y-1.5">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                                STATUS_BADGE[apt.status] || "bg-stone-100 text-stone-700"
                              }`}
                            >
                              {apt.status?.replace(/_/g, " ")}
                            </span>
                            <div>
                              {repliesCount > 0 ? (
                                <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {publicRepliesCount} public / {repliesCount} total
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 border border-amber-200 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                  Needs response
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-4 px-5 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openAppointmentModal(apt)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#24211E] hover:bg-black text-white font-bold cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-amber-400" />
                              <span>Inspect &amp; Respond</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
              </table>
            </div>

            {aptMeta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-5 py-3 text-xs font-semibold text-gray-600">
                <span>
                  Page {aptMeta.page} of {aptMeta.totalPages} ({aptMeta.total} appointments)
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={aptPage <= 1}
                    onClick={() => setAptPage((p) => Math.max(1, p - 1))}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    disabled={aptPage >= aptMeta.totalPages}
                    onClick={() => setAptPage((p) => Math.min(aptMeta.totalPages, p + 1))}
                    className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Inspect & Update Service Request Modal */}
      {selectedReq && (
        <div
          onClick={() => setSelectedReq(null)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-stone-200 overflow-hidden my-6"
          >
            <div className="bg-[#181B20] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <span className="font-mono text-xs font-bold text-amber-400">
                  {selectedReq.reference_code}
                </span>
                <h3 className="text-base font-extrabold">
                  {selectedReq.service_title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReq(null)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveRequestDecision}
              className="p-6 max-h-[80vh] overflow-y-auto space-y-4 text-xs"
            >
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4">
                <div>
                  <span className="text-stone-400 font-semibold block">Applicant</span>
                  <span className="font-bold text-stone-900">{selectedReq.applicant_name}</span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">Phone / Email</span>
                  <span className="font-bold text-stone-900">
                    {selectedReq.applicant_phone}
                    {selectedReq.applicant_email ? ` • ${selectedReq.applicant_email}` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">ID / Woreda</span>
                  <span className="font-bold text-stone-900">
                    {selectedReq.national_or_kebele_id || "Not provided"}
                    {selectedReq.woreda_name ? ` • ${selectedReq.woreda_name}` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">QR Hash</span>
                  <span className="font-mono text-stone-700">
                    {selectedReq.qr_verification_hash}
                  </span>
                </div>
              </div>

              {isSuperAdmin && offices.length > 0 && (
                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 space-y-2">
                  <label className="block font-bold text-amber-900">
                    Reassign Handling Department (Misrouted Ticket Control)
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <select
                      value={reassignDeptId}
                      onChange={(e) => setReassignDeptId(e.target.value)}
                      className="flex-1 rounded-xl border border-amber-300 bg-white px-3 py-2 font-semibold text-stone-800"
                    >
                      {offices.map((o) => (
                        <option key={o.id} value={String(o.id)}>
                          {o.office_name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={
                        reassigning ||
                        !reassignDeptId ||
                        Number(reassignDeptId) === Number(selectedReq.department_id)
                      }
                      onClick={handleReassignDepartment}
                      className="rounded-xl bg-[#181B20] px-4 py-2 font-bold text-[#E5A124] hover:bg-black disabled:opacity-40 cursor-pointer shrink-0"
                    >
                      {reassigning ? "Transferring..." : "Transfer Ticket"}
                    </button>
                  </div>
                </div>
              )}

              {selectedReq.applicant_notes && (
                <div className="rounded-2xl border border-stone-200 p-4 bg-white">
                  <span className="font-bold text-stone-700 block mb-1">
                    Citizen Notes
                  </span>
                  <p className="text-stone-600 leading-relaxed whitespace-pre-line">
                    {selectedReq.applicant_notes}
                  </p>
                </div>
              )}

              {/* Private Attachments */}
              <div className="space-y-2">
                <p className="font-bold uppercase tracking-wider text-stone-600">
                  Private Verification Attachments (
                  {Array.isArray(selectedReq.attachments) ? selectedReq.attachments.length : 0})
                </p>
                {!Array.isArray(selectedReq.attachments) ||
                selectedReq.attachments.length === 0 ? (
                  <p className="text-stone-400 italic">No supporting documents uploaded.</p>
                ) : (
                  <div className="space-y-2">
                    {selectedReq.attachments.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50 px-3.5 py-2.5"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-stone-900 truncate">
                            {att.original_file_name}
                          </p>
                          <p className="text-[10px] text-stone-500">
                            {Math.max(1, Math.round((att.file_size || 1024) / 1024))} KB •{" "}
                            {att.mime_type}
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={downloadingId === att.id}
                          onClick={() => handleDownloadAttachment(selectedReq.id, att)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#971A28] px-3 py-1.5 font-bold text-white hover:bg-[#7E1420] cursor-pointer"
                        >
                          {downloadingId === att.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Download className="w-3.5 h-3.5" />
                          )}
                          <span>Download Secure File</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 border-t border-stone-200 pt-4">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Workflow Status Decision *
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 bg-white font-bold"
                  >
                    {REQUEST_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Officer Verification Remarks (Visible on Citizen Tracker)
                  </label>
                  <textarea
                    rows={3}
                    value={officerRemarks}
                    onChange={(e) => setOfficerRemarks(e.target.value)}
                    placeholder="Provide clear instructions (e.g. pickup desk window or missing document note)..."
                    className="w-full p-3 rounded-xl border border-stone-300"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setSelectedReq(null)}
                  className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 font-bold cursor-pointer"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={savingDecision}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                >
                  {savingDecision ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  )}
                  <span>Save Workflow Update</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Inspect & Respond to Appointment Modal */}
      {selectedApt && (
        <div
          onClick={() => setSelectedApt(null)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-stone-200 overflow-hidden my-6"
          >
            <div className="bg-[#181B20] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-amber-400">
                    {selectedApt.confirmation_code}
                  </span>
                  {selectedApt.service_request_code && (
                    <span className="font-mono text-[11px] text-stone-300">
                      • Linked E-Service: {selectedApt.service_request_code}
                    </span>
                  )}
                </div>
                <h3 className="text-base font-extrabold mt-0.5">
                  {selectedApt.purpose || selectedApt.service_title || "Office Visit Appointment"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedApt(null)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[82vh] overflow-y-auto space-y-5 text-xs">
              {aptModalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{aptModalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-[#FAF8F5] border border-stone-200 p-4">
                <div>
                  <span className="text-stone-400 font-semibold block">Citizen Visitor</span>
                  <span className="font-bold text-stone-900">{selectedApt.citizen_name}</span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">Phone / Email</span>
                  <span className="font-bold text-stone-900">
                    {selectedApt.citizen_phone}
                    {selectedApt.citizen_email ? ` • ${selectedApt.citizen_email}` : ""}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">Woreda / ID Number</span>
                  <span className="font-bold text-stone-900">
                    {selectedApt.woreda_name || "Zone Headquarters"}
                    {selectedApt.national_or_kebele_id
                      ? ` • ${selectedApt.national_or_kebele_id}`
                      : ""}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">Scheduled Date &amp; Slot</span>
                  <span className="font-bold text-emerald-800">
                    {String(selectedApt.appointment_date).slice(0, 10)} • {selectedApt.time_slot}
                  </span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">Responsible Desk</span>
                  <span className="font-bold text-stone-900">{selectedApt.office_name}</span>
                </div>
                <div>
                  <span className="text-stone-400 font-semibold block">Related Service / Handler</span>
                  <span className="font-bold text-stone-900">
                    {selectedApt.service_title || "General Office Visit"}
                    {selectedApt.handled_by_name ? ` • Handled by ${selectedApt.handled_by_name}` : ""}
                  </span>
                </div>
              </div>

              {selectedApt.citizen_notes && (
                <div className="rounded-2xl border border-stone-200 p-4 bg-white">
                  <span className="font-bold text-stone-700 block mb-1">
                    Citizen Visit Details &amp; Questions
                  </span>
                  <p className="text-stone-700 leading-relaxed whitespace-pre-line">
                    {selectedApt.citizen_notes}
                  </p>
                </div>
              )}

              {/* Appointment Response Thread (Matches Citizen Feedback Flow) */}
              <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-600">
                    Official Appointment Responses ({Array.isArray(selectedApt.responses) ? selectedApt.responses.length : 0})
                  </p>
                  {selectedApt.responded_at && (
                    <span className="text-[10px] text-stone-500">
                      First responded {new Date(selectedApt.responded_at).toLocaleString()}
                    </span>
                  )}
                </div>

                {Array.isArray(selectedApt.responses) && selectedApt.responses.length > 0 ? (
                  <div className="space-y-2">
                    {selectedApt.responses.map((r) => (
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
                            {new Date(r.created_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-stone-700 whitespace-pre-line">{r.response_text}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-[11px] text-stone-500 italic">
                    No written response has been sent yet. Write instructions (e.g., office room/counter, required originals, or reschedule guidance) below so the citizen sees it on /track.
                  </p>
                )}

                <div className="space-y-2 pt-2 border-t border-stone-200/80">
                  <textarea
                    rows={3}
                    value={aptReplyText}
                    onChange={(e) => setAptReplyText(e.target.value)}
                    placeholder={
                      aptReplyPublic
                        ? "Write an official public reply for the citizen (room number, officer desk, documents to bring, or instructions shown on /track)..."
                        : "Write an internal private staff note..."
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs focus:border-[#971A28] focus:outline-none"
                  />
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={aptReplyPublic ? "PUBLIC" : "PRIVATE"}
                        onChange={(e) => setAptReplyPublic(e.target.value === "PUBLIC")}
                        aria-label="Appointment reply visibility"
                        className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-[11px] font-bold text-stone-700 cursor-pointer"
                      >
                        <option value="PUBLIC">Public Reply (/track)</option>
                        <option value="PRIVATE">Internal Note (Private)</option>
                      </select>
                      <select
                        value={aptNextStatus}
                        onChange={(e) => setAptNextStatus(e.target.value)}
                        aria-label="Status on reply"
                        className="rounded-xl border border-stone-300 bg-white px-2.5 py-2 text-[11px] font-bold text-stone-700 cursor-pointer"
                      >
                        {APPOINTMENT_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            Status: {st.replace(/_/g, " ")}
                          </option>
                        ))}
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={sendingAptReply || !aptReplyText.trim()}
                      onClick={handlePostAppointmentReply}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#971A28] hover:bg-[#7E1420] disabled:opacity-50 px-4 py-2 text-xs font-bold text-white cursor-pointer shrink-0"
                    >
                      {sendingAptReply ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Post Reply</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Direct Status & Summary Remark Form */}
              <form
                onSubmit={handleSaveAppointmentStatus}
                className="space-y-3 border-t border-stone-200 pt-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">
                      Visit Lifecycle Status
                    </label>
                    <select
                      value={aptNextStatus}
                      onChange={(e) => setAptNextStatus(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white font-bold"
                    >
                      {APPOINTMENT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st.replace(/_/g, " ")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-stone-700 mb-1">
                      Summary Officer Notice (Shown on /track)
                    </label>
                    <input
                      type="text"
                      value={aptOfficerNotes}
                      onChange={(e) => setAptOfficerNotes(e.target.value)}
                      placeholder="e.g. Ground Floor Room 04 — bring original license"
                      className="w-full px-3.5 py-2 rounded-xl border border-stone-300"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setSelectedApt(null)}
                    className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 font-bold cursor-pointer"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={savingAptStatus}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold cursor-pointer"
                  >
                    {savingAptStatus ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    <span>Save Status Update</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
