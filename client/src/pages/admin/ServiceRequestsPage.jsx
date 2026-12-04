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
  Clock,
  Building2,
  List,
  CalendarDays,
  MessageSquare,
  AlertTriangle,
  Printer,
  Settings,
  Plus,
  Trash2,
} from "lucide-react";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ScheduleCalendar from "../../components/common/ScheduleCalendar";
import DualDateBadge from "../../components/common/DualDateBadge";
import EthiopianDateInput from "../../components/common/EthiopianDateInput";
import { formatEcDate } from "../../utils/ethiopianCalendar";
import { getTodayLocalDateStr, getNextBusinessDateStr } from "../../utils/dateSchedule";
import { exportToCsv, printExecutiveLetterheadSummary } from "../../utils/exportReport";
import { hasPerm } from "../../utils/adminPermissions";
import {
  ServiceRequestDetailModal,
  AppointmentDetailModal,
  AssignVisitModal,
} from "../../features/admin/ServiceRequestModals";

const REQUEST_STATUSES = [
  "SUBMITTED",
  "UNDER_VERIFICATION",
  "ACTION_REQUIRED",
  "APPROVED",
  "READY_FOR_PICKUP",
  "COMPLETED",
  "REJECTED",
];

const SERVICE_TRANSITIONS = {
  SUBMITTED: ["SUBMITTED", "UNDER_VERIFICATION", "ACTION_REQUIRED", "APPROVED", "REJECTED"],
  UNDER_VERIFICATION: ["UNDER_VERIFICATION", "ACTION_REQUIRED", "APPROVED", "READY_FOR_PICKUP", "REJECTED"],
  ACTION_REQUIRED: ["ACTION_REQUIRED", "UNDER_VERIFICATION", "APPROVED", "REJECTED"],
  APPROVED: ["APPROVED", "READY_FOR_PICKUP", "COMPLETED", "REJECTED"],
  READY_FOR_PICKUP: ["READY_FOR_PICKUP", "COMPLETED"],
  COMPLETED: ["COMPLETED"],
  REJECTED: ["REJECTED"],
};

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

  // Officer Official Visit Assignment modal state (replaces citizen self-scheduling)
  const [assignVisitOpen, setAssignVisitOpen] = useState(false);
  const [assignForm, setAssignForm] = useState({
    serviceRequestId: null,
    serviceRefCode: "",
    departmentId: "",
    citizenName: "",
    citizenPhone: "",
    citizenEmail: "",
    appointmentDate: getNextBusinessDateStr(true),
    timeSlot: "08:30-10:00",
    purpose: "",
    notes: "",
  });
  const [assignSlots, setAssignSlots] = useState([]);
  const [assignBlockedReason, setAssignBlockedReason] = useState("");
  const [loadingAssignSlots, setLoadingAssignSlots] = useState(false);
  const [assigningVisit, setAssigningVisit] = useState(false);
  const [assignError, setAssignError] = useState("");

  // Slot Capacity & Holiday Schedule Configuration
  const [scheduleDeptId, setScheduleDeptId] = useState("");
  const [scheduleConfig, setScheduleConfig] = useState({ slots: [], holidays: [] });
  const [slotDrafts, setSlotDrafts] = useState({});
  const [loadingSchedule, setLoadingSchedule] = useState(false);
  const [savingSlotKey, setSavingSlotKey] = useState("");
  const [holidayForm, setHolidayForm] = useState({ holidayDate: "", reason: "" });
  const [savingHoliday, setSavingHoliday] = useState(false);
  const [deletingHolidayId, setDeletingHolidayId] = useState(null);

  useEffect(() => {
    setActiveTab(
      initialTab === "APPOINTMENTS" && canManageAppointments ? "APPOINTMENTS" : "REQUESTS"
    );
  }, [initialTab, canManageAppointments]);

  useEffect(() => {
    if (isSuperAdmin || canTriageTickets || canManageAppointments) {
      portalApi
        .getOffices()
        .then((res) => setOffices(res.data?.data || []))
        .catch(() => {});
    }
  }, [isSuperAdmin, canTriageTickets, canManageAppointments]);

  useEffect(() => {
    const targetDeptId =
      assignForm.departmentId || user?.departmentId || user?.department_id || "";
    if (!assignVisitOpen || !targetDeptId || !assignForm.appointmentDate) {
      setAssignSlots([]);
      return;
    }
    let active = true;
    setLoadingAssignSlots(true);
    setAssignBlockedReason("");
    portalApi
      .getAdminAppointmentSlots(targetDeptId, assignForm.appointmentDate)
      .then((res) => {
        if (!active) return;
        const d = res.data?.data || {};
        const list = Array.isArray(d.slots) ? d.slots : [];
        setAssignSlots(list);
        setAssignBlockedReason(d.blockedReason || "");
        if (
          list.length > 0 &&
          !list.some((s) => s.slot === assignForm.timeSlot && s.available)
        ) {
          const firstAvail = list.find((s) => s.available);
          if (firstAvail) {
            setAssignForm((prev) => ({ ...prev, timeSlot: firstAvail.slot }));
          }
        }
      })
      .catch(() => {
        if (active) {
          setAssignSlots([]);
          setAssignBlockedReason("");
        }
      })
      .finally(() => {
        if (active) setLoadingAssignSlots(false);
      });
    return () => {
      active = false;
    };
  }, [assignVisitOpen, assignForm.departmentId, assignForm.appointmentDate, user]);

  const effectiveScheduleDeptId = isDepartmentScoped
    ? user?.departmentId || user?.department_id || ""
    : scheduleDeptId || deptFilter || offices[0]?.id || "";

  const syncSlotDrafts = (slotsArr) => {
    const next = {};
    (slotsArr || []).forEach((s) => {
      next[s.timeSlot] = String(s.capacity ?? 4);
    });
    setSlotDrafts(next);
  };

  const loadScheduleSettings = useCallback(async () => {
    if (!canManageAppointments || !effectiveScheduleDeptId) return;
    setLoadingSchedule(true);
    try {
      const res = await portalApi.getOfficeScheduleSettings(effectiveScheduleDeptId);
      const data = res.data?.data || { slots: [], holidays: [] };
      setScheduleConfig(data);
      syncSlotDrafts(data.slots);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load office schedule settings.",
      });
    } finally {
      setLoadingSchedule(false);
    }
  }, [canManageAppointments, effectiveScheduleDeptId]);

  useEffect(() => {
    if (activeTab === "APPOINTMENTS" && aptViewMode === "SCHEDULE") {
      loadScheduleSettings();
    }
  }, [activeTab, aptViewMode, loadScheduleSettings]);

  const handleSaveSlotConfig = async (slotItem, nextCapacity, nextActive) => {
    if (!effectiveScheduleDeptId) return;
    const capNum = Number(nextCapacity);
    if (!Number.isInteger(capNum) || capNum < 0 || capNum > 50) {
      setFeedback({
        type: "error",
        text: "Slot capacity must be a whole number between 0 and 50.",
      });
      return;
    }
    setSavingSlotKey(slotItem.timeSlot);
    setFeedback(null);
    try {
      const res = await portalApi.upsertOfficeSlotConfig({
        departmentId: effectiveScheduleDeptId,
        timeSlot: slotItem.timeSlot,
        capacity: capNum,
        isActive: Boolean(nextActive),
      });
      const data = res.data?.data || { slots: [], holidays: [] };
      setScheduleConfig(data);
      syncSlotDrafts(data.slots);
      setFeedback({
        type: "success",
        text: `Updated slot window ${slotItem.timeSlot} cleanly.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not update slot capacity.",
      });
    } finally {
      setSavingSlotKey("");
    }
  };

  const handleAddHolidayBlock = async (e) => {
    e.preventDefault();
    if (!holidayForm.holidayDate || !holidayForm.reason.trim()) return;
    setSavingHoliday(true);
    setFeedback(null);
    try {
      await portalApi.createOfficeHolidayBlock({
        departmentId: effectiveScheduleDeptId,
        holidayDate: holidayForm.holidayDate,
        reason: holidayForm.reason.trim(),
      });
      setHolidayForm({ holidayDate: "", reason: "" });
      setFeedback({ type: "success", text: "Office holiday closure added." });
      await loadScheduleSettings();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not add holiday closure.",
      });
    } finally {
      setSavingHoliday(false);
    }
  };

  const handleDeleteHolidayBlock = async (holidayId) => {
    setDeletingHolidayId(holidayId);
    setFeedback(null);
    try {
      await portalApi.deleteOfficeHolidayBlock(holidayId);
      setFeedback({ type: "success", text: "Holiday closure removed." });
      await loadScheduleSettings();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Could not remove holiday closure.",
      });
    } finally {
      setDeletingHolidayId(null);
    }
  };

  const openAssignVisitModal = (reqItem = null) => {
    const defaultDeptId =
      reqItem?.department_id ||
      user?.departmentId ||
      user?.department_id ||
      deptFilter ||
      offices[0]?.id ||
      "";
    setAssignError("");
    setAssignForm({
      serviceRequestId: reqItem?.id || null,
      serviceRefCode: reqItem?.reference_code || "",
      departmentId: defaultDeptId ? String(defaultDeptId) : "",
      citizenName: reqItem?.applicant_name || "",
      citizenPhone: reqItem?.applicant_phone || "",
      citizenEmail: reqItem?.applicant_email || "",
      appointmentDate: getNextBusinessDateStr(true),
      timeSlot: "08:30-10:00",
      purpose: reqItem
        ? `Office Verification / Pickup: ${reqItem.service_title}`
        : "",
      notes: "",
    });
    setAssignVisitOpen(true);
  };

  const handleAssignVisit = async (e) => {
    e.preventDefault();
    setAssignError("");
    if (assignBlockedReason) {
      setAssignError(assignBlockedReason);
      return;
    }
    const targetDeptId =
      assignForm.departmentId || user?.departmentId || user?.department_id || "";
    if (!targetDeptId && !assignForm.serviceRequestId) {
      setAssignError("Please select the handling sector department.");
      return;
    }
    if (!assignForm.serviceRequestId && (!assignForm.citizenName.trim() || !assignForm.citizenPhone.trim())) {
      setAssignError("Applicant name and active phone number are required.");
      return;
    }
    setAssigningVisit(true);
    try {
      const payload = {
        serviceRequestId: assignForm.serviceRequestId || undefined,
        departmentId: targetDeptId ? Number(targetDeptId) : undefined,
        citizenName: assignForm.serviceRequestId ? undefined : assignForm.citizenName.trim(),
        citizenPhone: assignForm.serviceRequestId ? undefined : assignForm.citizenPhone.trim(),
        citizenEmail:
          assignForm.serviceRequestId || !assignForm.citizenEmail.trim()
            ? undefined
            : assignForm.citizenEmail.trim(),
        appointmentDate: assignForm.appointmentDate,
        timeSlot: assignForm.timeSlot,
        purpose: assignForm.purpose.trim() || undefined,
        notes: assignForm.notes.trim() || undefined,
      };
      const res = await portalApi.assignAdminAppointment(payload);
      const d = res.data?.data || {};
      setAssignVisitOpen(false);
      setSelectedReq(null);
      setFeedback({
        type: "success",
        text: `Assigned official visit ${d.confirmationCode || ""} for ${d.appointmentDate || assignForm.appointmentDate} (${d.timeSlot || assignForm.timeSlot}). Citizen notified.`,
      });
      setActiveTab("APPOINTMENTS");
      await loadData();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setAssignError(
        err.response?.data?.message || "Could not assign office visit slot."
      );
    } finally {
      setAssigningVisit(false);
    }
  };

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
      window.dispatchEvent(new Event("hadiya:stats-updated"));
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
      window.dispatchEvent(new Event("hadiya:stats-updated"));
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
      window.dispatchEvent(new Event("hadiya:stats-updated"));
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
      window.dispatchEvent(new Event("hadiya:stats-updated"));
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
      window.dispatchEvent(new Event("hadiya:stats-updated"));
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
      window.dispatchEvent(new Event("hadiya:stats-updated"));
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
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          {activeTab === "REQUESTS"
            ? `${isTriageOnly ? "E-Service Ticket Triage" : "Citizen Service Requests"} (${reqMeta.total || requests.length})`
            : `Hosaena Office Appointments (${aptMeta.total || appointments.length})`}
        </h1>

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
          {canManageAppointments && (
            <button
              type="button"
              onClick={() => openAssignVisitModal(null)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#971A28] hover:bg-[#7E1420] px-4 py-2 text-xs font-bold text-white shadow-sm transition cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Assign Visit</span>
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
          <button
            type="button"
            onClick={() =>
              printExecutiveLetterheadSummary({
                title:
                  activeTab === "REQUESTS"
                    ? "Citizen E-Service Applications Summary"
                    : "Hosaena Office Visit Schedule Summary",
                subtitle: "Monthly Departmental Operations Register",
                columns:
                  activeTab === "REQUESTS"
                    ? [
                        { label: "Tracking Code", key: "reference_code" },
                        { label: "Applicant", key: "applicant_name" },
                        { label: "Service", key: "service_title" },
                        { label: "Department", key: "office_name" },
                        { label: "Status", key: "status" },
                        { label: "Submitted", value: (r) => String(r.submitted_at || "").slice(0, 10) },
                      ]
                    : [
                        { label: "Pass Code", key: "confirmation_code" },
                        { label: "Visitor", key: "citizen_name" },
                        { label: "Visit Date", value: (a) => String(a.appointment_date || "").slice(0, 10) },
                        { label: "Slot", key: "time_slot" },
                        { label: "Department", key: "office_name" },
                        { label: "Status", key: "status" },
                      ],
                rows: activeTab === "REQUESTS" ? requests : appointments,
              })
            }
            disabled={activeTab === "REQUESTS" ? requests.length === 0 : appointments.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-stone-800 hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#971A28]" />
            <span>Print Letterhead</span>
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
            {!(activeTab === "APPOINTMENTS" && aptViewMode === "SCHEDULE") ? (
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
            ) : (
              <div className="text-xs font-bold text-stone-700">
                Office Visit Slot &amp; Holiday Configuration
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              {!(activeTab === "APPOINTMENTS" && aptViewMode === "SCHEDULE") &&
                isSuperAdmin &&
                offices.length > 0 && (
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
                  <button
                    type="button"
                    onClick={() => setAptViewMode("SCHEDULE")}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                      aptViewMode === "SCHEDULE" ? "bg-[#181B20] text-[#E5A124]" : "text-gray-600"
                    }`}
                  >
                    <Settings size={13} />
                    <span>Slots &amp; Holidays</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {!(activeTab === "APPOINTMENTS" && aptViewMode === "SCHEDULE") && (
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
          )}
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
                      <th className="py-3.5 px-4">Files &amp; SLA</th>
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
                          <div className="mt-1.5">
                            <DualDateBadge date={reqItem.submitted_at} compact />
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
                          {reqItem.fayda_fin && (
                            <span className="inline-block mt-0.5 rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                              Fayda: {reqItem.fayda_fin}
                            </span>
                          )}
                        </td>
                        <td className="py-4 px-4 max-w-xs">
                          <p className="font-bold text-[#141414] truncate">
                            {reqItem.service_title}
                          </p>
                          <p className="text-[11px] text-stone-500 truncate">
                            {reqItem.office_name}
                          </p>
                        </td>
                        <td className="py-4 px-4 text-stone-600 font-semibold space-y-1">
                          <div>
                            {isTriageOnly
                              ? "Protected (Dept Only)"
                              : `${Array.isArray(reqItem.attachments) ? reqItem.attachments.length : 0} attached`}
                          </div>
                          {reqItem.is_overdue ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 border border-rose-300 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                              <AlertTriangle className="w-3 h-3" />
                              SLA OVERDUE (LVL {reqItem.escalation_level || 1})
                            </span>
                          ) : reqItem.sla_due_at ? (
                            <DualDateBadge date={reqItem.sla_due_at} label="SLA" compact />
                          ) : null}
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
        ) : aptViewMode === "SCHEDULE" ? (
          <div className="p-5 sm:p-6 space-y-6">
            {!isDepartmentScoped && offices.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] px-4 py-3 text-xs">
                <span className="font-bold text-stone-700">Configuring Department Schedule:</span>
                <select
                  value={String(effectiveScheduleDeptId)}
                  onChange={(e) => setScheduleDeptId(e.target.value)}
                  className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 font-semibold text-stone-800"
                >
                  {offices.map((o) => (
                    <option key={o.id} value={String(o.id)}>
                      {o.office_name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {loadingSchedule ? (
              <div className="py-12 flex items-center justify-center gap-2 text-xs text-stone-500">
                <Loader2 className="w-5 h-5 animate-spin text-[#971A28]" />
                <span>Loading office slot capacities and holiday blocks...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-6 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#971A28]">
                      Daily Desk Capacity
                    </span>
                    <h3 className="text-sm font-extrabold text-stone-900">
                      Appointment Time Windows
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Control how many visitors can be booked per window or temporarily pause a window.
                    </p>
                  </div>

                  <div className="space-y-2.5">
                    {(scheduleConfig.slots || []).map((slotItem) => {
                      const draftVal =
                        slotDrafts[slotItem.timeSlot] ?? String(slotItem.capacity);
                      const isDirty = Number(draftVal) !== Number(slotItem.capacity);
                      return (
                        <div
                          key={`${effectiveScheduleDeptId}-${slotItem.timeSlot}`}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white p-3 text-xs"
                        >
                          <div>
                            <span className="font-mono font-bold text-stone-900 block">
                              {slotItem.timeSlot}
                            </span>
                            <span className="text-[11px] text-stone-500">
                              {slotItem.isActive ? "Accepting Desk Bookings" : "Paused"}
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <label className="text-[11px] font-semibold text-stone-600">
                              Capacity:
                              <input
                                type="number"
                                min={0}
                                max={50}
                                value={draftVal}
                                onChange={(e) =>
                                  setSlotDrafts((prev) => ({
                                    ...prev,
                                    [slotItem.timeSlot]: e.target.value,
                                  }))
                                }
                                className="ml-1.5 w-16 rounded-lg border border-stone-300 px-2 py-1 text-xs font-bold text-stone-900"
                              />
                            </label>
                            {isDirty && (
                              <button
                                type="button"
                                disabled={savingSlotKey === slotItem.timeSlot}
                                onClick={() =>
                                  handleSaveSlotConfig(slotItem, draftVal, slotItem.isActive)
                                }
                                className="rounded-lg bg-[#24211E] hover:bg-black px-2.5 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                              >
                                Save
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={savingSlotKey === slotItem.timeSlot}
                              onClick={() =>
                                handleSaveSlotConfig(slotItem, draftVal, !slotItem.isActive)
                              }
                              className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer ${
                                slotItem.isActive
                                  ? "bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100"
                                  : "bg-stone-100 text-stone-700 border border-stone-300 hover:bg-stone-200"
                              }`}
                            >
                              {savingSlotKey === slotItem.timeSlot
                                ? "Saving..."
                                : slotItem.isActive
                                  ? "Active"
                                  : "Paused"}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-6 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-4">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#971A28]">
                      Scheduled Closures
                    </span>
                    <h3 className="text-sm font-extrabold text-stone-900">
                      Public Holidays &amp; Office Closure Blocks
                    </h3>
                    <p className="text-xs text-stone-500 mt-0.5">
                      Prevent office visit assignments on specific dates.
                    </p>
                  </div>

                  <form onSubmit={handleAddHolidayBlock} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs items-start">
                    <div className="sm:col-span-5">
                      <EthiopianDateInput
                        required
                        min={getTodayLocalDateStr()}
                        value={holidayForm.holidayDate}
                        onChange={(val) =>
                          setHolidayForm((prev) => ({ ...prev, holidayDate: val }))
                        }
                      />
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      placeholder="Closure reason (e.g. Zone Assembly)"
                      value={holidayForm.reason}
                      onChange={(e) =>
                        setHolidayForm((prev) => ({ ...prev, reason: e.target.value }))
                      }
                      className="sm:col-span-4 rounded-xl border border-stone-300 bg-white px-3 py-2"
                    />
                    <button
                      type="submit"
                      disabled={savingHoliday}
                      className="sm:col-span-3 inline-flex items-center justify-center gap-1 rounded-xl bg-[#971A28] hover:bg-[#7E1420] text-white font-bold px-3 py-2 cursor-pointer disabled:opacity-50"
                    >
                      <Plus size={13} />
                      <span>{savingHoliday ? "Saving..." : "Block Date"}</span>
                    </button>
                  </form>

                  <div className="space-y-2 max-h-64 overflow-y-auto">
                    {(scheduleConfig.holidays || []).length === 0 ? (
                      <p className="py-6 text-center text-xs text-stone-400">
                        No holiday or closure blocks configured.
                      </p>
                    ) : (
                      scheduleConfig.holidays.map((h) => (
                        <div
                          key={h.id}
                          className="flex items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <span className="font-bold text-[#971A28]">
                              {formatEcDate(h.holiday_date)}
                            </span>
                            {h.isZoneWide && (
                              <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                                Zone-Wide
                              </span>
                            )}
                            <p className="text-stone-700 font-medium mt-0.5">{h.reason}</p>
                          </div>
                          {(!isDepartmentScoped || !h.isZoneWide) && (
                            <button
                              type="button"
                              disabled={deletingHolidayId === h.id}
                              onClick={() => handleDeleteHolidayBlock(h.id)}
                              className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer disabled:opacity-50"
                              title="Remove closure"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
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
                              {formatEcDate(apt.appointment_date)}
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

      {/* Extracted Modals for Cleaner Component Modularity */}
      <ServiceRequestDetailModal
        selectedReq={selectedReq}
        setSelectedReq={setSelectedReq}
        handleSaveRequestDecision={handleSaveRequestDecision}
        modalError={modalError}
        isSuperAdmin={isSuperAdmin}
        offices={offices}
        reassignDeptId={reassignDeptId}
        setReassignDeptId={setReassignDeptId}
        reassigning={reassigning}
        handleReassignDepartment={handleReassignDepartment}
        downloadingId={downloadingId}
        handleDownloadAttachment={handleDownloadAttachment}
        nextStatus={nextStatus}
        setNextStatus={setNextStatus}
        serviceTransitions={SERVICE_TRANSITIONS}
        requestStatuses={REQUEST_STATUSES}
        officerRemarks={officerRemarks}
        setOfficerRemarks={setOfficerRemarks}
        canManageAppointments={canManageAppointments}
        openAssignVisitModal={openAssignVisitModal}
        savingDecision={savingDecision}
      />

      <AppointmentDetailModal
        selectedApt={selectedApt}
        setSelectedApt={setSelectedApt}
        aptModalError={aptModalError}
        aptReplyText={aptReplyText}
        setAptReplyText={setAptReplyText}
        aptReplyPublic={aptReplyPublic}
        setAptReplyPublic={setAptReplyPublic}
        aptNextStatus={aptNextStatus}
        setAptNextStatus={setAptNextStatus}
        appointmentStatuses={APPOINTMENT_STATUSES}
        sendingAptReply={sendingAptReply}
        handlePostAppointmentReply={handlePostAppointmentReply}
        handleSaveAppointmentStatus={handleSaveAppointmentStatus}
        aptOfficerNotes={aptOfficerNotes}
        setAptOfficerNotes={setAptOfficerNotes}
        savingAptStatus={savingAptStatus}
      />

      <AssignVisitModal
        assignVisitOpen={assignVisitOpen}
        setAssignVisitOpen={setAssignVisitOpen}
        handleAssignVisit={handleAssignVisit}
        assignError={assignError}
        isDepartmentScoped={isDepartmentScoped}
        assignForm={assignForm}
        setAssignForm={setAssignForm}
        offices={offices}
        loadingAssignSlots={loadingAssignSlots}
        assignBlockedReason={assignBlockedReason}
        assignSlots={assignSlots}
        assigningVisit={assigningVisit}
      />
    </div>
  );
}
