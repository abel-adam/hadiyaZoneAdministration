import React from "react";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  Download,
  Loader2,
  Send,
  X,
} from "lucide-react";
import DualDateBadge from "../../components/common/DualDateBadge";
import ScheduleCalendar from "../../components/common/ScheduleCalendar";
import { formatEcDate, formatEcDateTime } from "../../utils/ethiopianCalendar";

export function ServiceRequestDetailModal({
  selectedReq,
  setSelectedReq,
  handleSaveRequestDecision,
  modalError,
  isSuperAdmin,
  offices,
  reassignDeptId,
  setReassignDeptId,
  reassigning,
  handleReassignDepartment,
  downloadingId,
  handleDownloadAttachment,
  nextStatus,
  setNextStatus,
  serviceTransitions,
  requestStatuses,
  officerRemarks,
  setOfficerRemarks,
  canManageAppointments,
  openAssignVisitModal,
  savingDecision,
}) {
  if (!selectedReq) return null;

  return (
    <div
      onClick={() => setSelectedReq(null)}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-stone-200 overflow-hidden my-6"
      >
        <div className="border-b border-stone-200 bg-white px-6 py-4 flex items-center justify-between">
          <div>
            <span className="font-mono text-xs font-bold text-[#971A28]">
              {selectedReq.reference_code}
            </span>
            <h3 className="text-base font-bold text-stone-900">
              {selectedReq.service_title}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSelectedReq(null)}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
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
              <span className="text-stone-400 font-semibold block">ID / Fayda FIN / Woreda</span>
              <span className="font-bold text-stone-900">
                {selectedReq.national_or_kebele_id || "No Kebele ID"}
                {selectedReq.woreda_name ? ` • ${selectedReq.woreda_name}` : ""}
              </span>
              {selectedReq.fayda_fin && (
                <span className="block font-mono text-[11px] text-emerald-800 mt-0.5">
                  Fayda FIN: {selectedReq.fayda_fin} ({selectedReq.fayda_verification_status || "PENDING"})
                </span>
              )}
            </div>
            <div>
              <span className="text-stone-400 font-semibold block">QR Hash &amp; SLA Window</span>
              <span className="font-mono text-stone-700 block">
                {selectedReq.qr_verification_hash}
              </span>
              {selectedReq.sla_due_at && (
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <DualDateBadge date={selectedReq.sla_due_at} label="SLA Due" compact />
                  {selectedReq.is_overdue && (
                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-extrabold text-rose-800">
                      OVERDUE
                    </span>
                  )}
                </div>
              )}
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
                {(serviceTransitions[selectedReq.status] || requestStatuses).map((st) => (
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

          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-stone-100">
            <div>
              {canManageAppointments && selectedReq.status !== "REJECTED" && !selectedReq.appointment_code && (
                <button
                  type="button"
                  onClick={() => openAssignVisitModal(selectedReq)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#971A28] bg-rose-50 text-[#971A28] hover:bg-[#971A28] hover:text-white font-bold transition cursor-pointer"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Assign Office Visit</span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2.5">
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
          </div>
        </form>
      </div>
    </div>
  );
}

export function AppointmentDetailModal({
  selectedApt,
  setSelectedApt,
  aptModalError,
  aptReplyText,
  setAptReplyText,
  aptReplyPublic,
  setAptReplyPublic,
  aptNextStatus,
  setAptNextStatus,
  appointmentStatuses,
  sendingAptReply,
  handlePostAppointmentReply,
  handleSaveAppointmentStatus,
  aptOfficerNotes,
  setAptOfficerNotes,
  savingAptStatus,
}) {
  if (!selectedApt) return null;

  return (
    <div
      onClick={() => setSelectedApt(null)}
      className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-stone-200 overflow-hidden my-6"
      >
        <div className="border-b border-stone-200 bg-white px-6 py-4 flex items-center justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#971A28]">
                {selectedApt.confirmation_code}
              </span>
              {selectedApt.service_request_code && (
                <span className="font-mono text-[11px] text-stone-500">
                  • Linked E-Service: {selectedApt.service_request_code}
                </span>
              )}
            </div>
            <h3 className="text-base font-bold text-stone-900 mt-0.5">
              {selectedApt.purpose || selectedApt.service_title || "Office Visit Appointment"}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSelectedApt(null)}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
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
                {formatEcDate(selectedApt.appointment_date)} • {selectedApt.time_slot}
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

          {selectedApt.notes && (
            <div className="rounded-2xl border border-amber-200 p-4 bg-amber-50/50">
              <span className="font-bold text-amber-900 block mb-1">
                Officer Desk &amp; Counter Instructions
              </span>
              <p className="text-stone-700 leading-relaxed whitespace-pre-line">
                {selectedApt.notes}
              </p>
            </div>
          )}

          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-stone-600">
                Official Appointment Responses ({Array.isArray(selectedApt.responses) ? selectedApt.responses.length : 0})
              </p>
              {selectedApt.responded_at && (
                <span className="text-[10px] text-stone-500">
                  First responded {formatEcDateTime(selectedApt.responded_at)}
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
                        {formatEcDateTime(r.created_at)}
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
                    {appointmentStatuses.map((st) => (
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
                  {appointmentStatuses.map((st) => (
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
  );
}

export function AssignVisitModal({
  assignVisitOpen,
  setAssignVisitOpen,
  handleAssignVisit,
  assignError,
  isDepartmentScoped,
  assignForm,
  setAssignForm,
  offices,
  loadingAssignSlots,
  assignBlockedReason,
  assignSlots,
  assigningVisit,
}) {
  if (!assignVisitOpen) return null;

  return (
    <div
      onClick={() => setAssignVisitOpen(false)}
      className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden my-6"
      >
        <div className="border-b border-stone-200 bg-white px-6 py-4 flex items-center justify-between">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#971A28]">
              {assignForm.serviceRefCode
                ? `Linked Case • ${assignForm.serviceRefCode}`
                : "Official Office Visit Assignment"}
            </span>
            <h3 className="text-base font-bold text-stone-900 mt-0.5">
              Assign Citizen Visit Date &amp; Time Slot
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setAssignVisitOpen(false)}
            className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleAssignVisit}
          className="p-6 max-h-[82vh] overflow-y-auto space-y-4 text-xs"
        >
          {assignError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{assignError}</span>
            </div>
          )}

          {!isDepartmentScoped && !assignForm.serviceRequestId && offices.length > 0 && (
            <div>
              <label className="block font-bold text-stone-700 mb-1">
                Handling Sector Department *
              </label>
              <select
                required
                value={assignForm.departmentId}
                onChange={(e) =>
                  setAssignForm((prev) => ({ ...prev, departmentId: e.target.value }))
                }
                className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white font-semibold"
              >
                <option value="">Select Department</option>
                {offices.map((o) => (
                  <option key={o.id} value={String(o.id)}>
                    {o.office_name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {assignForm.serviceRequestId ? (
            <div className="rounded-2xl bg-[#FAF8F5] border border-stone-200 p-3.5 space-y-1">
              <p className="font-bold text-stone-900">{assignForm.citizenName}</p>
              <p className="text-stone-600">
                {assignForm.citizenPhone}
                {assignForm.citizenEmail ? ` • ${assignForm.citizenEmail}` : ""}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Citizen Full Name *
                </label>
                <input
                  type="text"
                  required
                  value={assignForm.citizenName}
                  onChange={(e) =>
                    setAssignForm((prev) => ({ ...prev, citizenName: e.target.value }))
                  }
                  placeholder="Full name"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div>
                <label className="block font-bold text-stone-700 mb-1">
                  Phone Number *
                </label>
                <input
                  type="tel"
                  required
                  value={assignForm.citizenPhone}
                  onChange={(e) =>
                    setAssignForm((prev) => ({ ...prev, citizenPhone: e.target.value }))
                  }
                  placeholder="+251 9..."
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-bold text-stone-700 mb-1">
                  Email Address (Optional)
                </label>
                <input
                  type="email"
                  value={assignForm.citizenEmail}
                  onChange={(e) =>
                    setAssignForm((prev) => ({ ...prev, citizenEmail: e.target.value }))
                  }
                  placeholder="citizen@example.com"
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block font-bold text-stone-700 mb-1">
              Visit Purpose / Subject *
            </label>
            <input
              type="text"
              required
              value={assignForm.purpose}
              onChange={(e) =>
                setAssignForm((prev) => ({ ...prev, purpose: e.target.value }))
              }
              placeholder="e.g. Original Document Verification & Permit Pickup"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300"
            />
          </div>

          <div className="rounded-2xl border border-amber-200 bg-[#FFFBEB] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-stone-700">
                Visit Date (GC &amp; EC) *
              </span>
              <DualDateBadge date={assignForm.appointmentDate} compact />
            </div>
            <ScheduleCalendar
              mode="picker"
              selectedDate={assignForm.appointmentDate}
              disablePast
              disableWeekends
              onSelectDate={(dateStr) =>
                setAssignForm((prev) => ({ ...prev, appointmentDate: dateStr }))
              }
            />

            <div>
              <label className="block font-bold text-stone-700 mb-1">
                Office Time Slot *
              </label>
              {loadingAssignSlots ? (
                <div className="flex items-center gap-2 py-2 text-stone-500">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Checking slot capacity...</span>
                </div>
              ) : assignBlockedReason ? (
                <div className="rounded-xl border border-amber-300 bg-amber-100 px-3 py-2 font-semibold text-amber-900">
                  {assignBlockedReason}
                </div>
              ) : (
                <select
                  value={assignForm.timeSlot}
                  onChange={(e) =>
                    setAssignForm((prev) => ({ ...prev, timeSlot: e.target.value }))
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-stone-300 bg-white font-semibold"
                >
                  {(assignSlots.length > 0
                    ? assignSlots
                    : [
                        { slot: "08:30-10:00", remaining: 4, available: true },
                        { slot: "10:30-12:00", remaining: 4, available: true },
                        { slot: "13:30-15:00", remaining: 4, available: true },
                        { slot: "15:30-17:00", remaining: 4, available: true },
                      ]
                  ).map((s) => (
                    <option key={s.slot} value={s.slot} disabled={!s.available}>
                      {s.slot} ({s.remaining} slots open)
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          <div>
            <label className="block font-bold text-stone-700 mb-1">
              Counter / Room Instructions for Citizen (Optional)
            </label>
            <textarea
              rows={2}
              value={assignForm.notes}
              onChange={(e) =>
                setAssignForm((prev) => ({ ...prev, notes: e.target.value }))
              }
              placeholder="e.g. Ground Floor Window 3 — Bring original Kebele ID and application receipt"
              className="w-full px-3.5 py-2 rounded-xl border border-stone-300"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setAssignVisitOpen(false)}
              className="px-4 py-2 rounded-xl bg-stone-100 text-stone-700 font-bold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigningVisit || Boolean(assignBlockedReason)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#971A28] hover:bg-[#7E1420] text-white font-extrabold disabled:opacity-50 cursor-pointer"
            >
              {assigningVisit ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Calendar className="w-3.5 h-3.5" />
              )}
              <span>Assign Visit &amp; Notify Citizen</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
