// client/src/features/services/ServiceApplicationModal.jsx
import React, { useState } from "react";
import {
  X,
  Upload,
  FileCheck2,
  AlertCircle,
  Loader2,
  Clock,
  ShieldCheck,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import portalService from "../../services/portalService";
import { saveRecentTicket } from "../../utils/recentTickets";

export default function ServiceApplicationModal({
  service,
  woredas = [],
  defaultWoredaId = "",
  onClose,
  onSuccess,
}) {
  const [form, setForm] = useState({
    applicantName: "",
    applicantPhone: "",
    applicantEmail: "",
    woredaId: defaultWoredaId || "",
    nationalOrKebeleId: "",
    faydaFin: "",
    applicantNotes: "",
  });
  const [files, setFiles] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!service) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    if (!form.applicantName.trim() || !form.applicantPhone.trim()) {
      setError("Full name and active phone number are required.");
      return;
    }
    if (form.faydaFin.trim()) {
      const cleaned = form.faydaFin.replace(/[\s-]+/g, "");
      if (!/^[0-9]{12,16}$/.test(cleaned)) {
        setError("Fayda National ID (FIN) must be 12 to 16 digits if provided.");
        return;
      }
    }

    try {
      setSubmitting(true);
      const fd = new FormData();
      fd.append("serviceContentId", String(service.id));
      fd.append("applicantName", form.applicantName.trim());
      fd.append("applicantPhone", form.applicantPhone.trim());
      if (form.applicantEmail.trim()) fd.append("applicantEmail", form.applicantEmail.trim());
      if (form.woredaId) fd.append("woredaId", String(form.woredaId));
      if (form.nationalOrKebeleId.trim()) {
        fd.append("nationalOrKebeleId", form.nationalOrKebeleId.trim());
      }
      if (form.faydaFin.trim()) {
        fd.append("faydaFin", form.faydaFin.replace(/[\s-]+/g, ""));
      }
      if (form.applicantNotes.trim()) {
        fd.append("applicantNotes", form.applicantNotes.trim());
      }
      files.slice(0, 3).forEach((file) => fd.append("attachments", file));

      const res = await portalService.submitServiceRequest(fd);
      const d = res?.data || res;

      saveRecentTicket({
        referenceCode: d.referenceCode,
        recordType: "SERVICE_REQUEST",
        title: d.serviceTitle || service.title || service.name,
        department: service.department || service.office_name || "Hadiya Zone Administration",
      });

      onSuccess({
        referenceCode: d.referenceCode,
        appointmentCode: null,
        qrVerificationHash: d.qrVerificationHash,
        serviceTitle: d.serviceTitle || service.title || service.name,
        applicantName: form.applicantName.trim(),
        officeName: service.department || service.office_name || "Assigned Sector Office",
        appointmentDate: null,
        timeSlot: null,
        status: d.status || "SUBMITTED",
      });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Could not submit service request. Check inputs and file types (PDF/JPG/PNG/WebP).",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 overflow-y-auto"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.96 }}
          onClick={(e) => e.stopPropagation()}
          className="my-6 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-stone-200 bg-white shadow-2xl"
        >
          <div className="flex items-start justify-between gap-4 border-b border-stone-200 bg-[#FAF8F5] px-6 py-4">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] font-bold text-[#971A28]">
                  {service.department || service.office_name || "Online Public E-Service"}
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-extrabold text-amber-900">
                  <Clock size={10} /> {service.sla_hours || 48}h SLA Target
                </span>
              </div>
              <h3 className="mt-1 text-lg font-extrabold text-stone-900">
                Submit Online Service Application
              </h3>
              <p className="text-xs text-stone-500 mt-0.5">{service.title || service.name}</p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-200/70 hover:text-stone-700 cursor-pointer"
              aria-label="Close application modal"
            >
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 p-6 text-xs">
            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 font-semibold text-red-700">
                <AlertCircle size={16} className="shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-stone-700">Applicant Full Name *</label>
                <input
                  type="text"
                  required
                  value={form.applicantName}
                  onChange={(e) => setForm({ ...form, applicantName: e.target.value })}
                  placeholder="e.g. Abebe Bekele"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-stone-700">Active Phone Number *</label>
                <input
                  type="tel"
                  required
                  value={form.applicantPhone}
                  onChange={(e) => setForm({ ...form, applicantPhone: e.target.value })}
                  placeholder="+251 91 234 5678"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-bold text-stone-700">Email (Optional)</label>
                <input
                  type="email"
                  value={form.applicantEmail}
                  onChange={(e) => setForm({ ...form, applicantEmail: e.target.value })}
                  placeholder="applicant@example.com"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-stone-700">Kebele / Resident ID</label>
                <input
                  type="text"
                  value={form.nationalOrKebeleId}
                  onChange={(e) => setForm({ ...form, nationalOrKebeleId: e.target.value })}
                  placeholder="e.g. HZ-KEB-2026-041"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="mb-1 flex items-center gap-1 font-bold text-stone-700">
                  <ShieldCheck size={12} className="text-emerald-700" />
                  <span>Fayda National ID (FIN — Optional)</span>
                </label>
                <input
                  type="text"
                  value={form.faydaFin}
                  onChange={(e) => setForm({ ...form, faydaFin: e.target.value })}
                  placeholder="12-digit Fayda FIN"
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 font-mono text-sm focus:border-[#971A28] focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-bold text-stone-700">Applicant Woreda / City</label>
                <select
                  value={form.woredaId}
                  onChange={(e) => setForm({ ...form, woredaId: e.target.value })}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                >
                  <option value="">Hosaena / Zone HQ</option>
                  {woredas.map((w) => (
                    <option key={w.id} value={String(w.id)}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-bold text-stone-700">
                Supporting Documents (Up to 3 files: PDF, JPG, PNG, WebP)
              </label>
              <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed border-stone-300 bg-[#FAF8F5] px-4 py-4 text-center hover:border-[#971A28] transition">
                <Upload size={18} className="text-[#971A28] mb-1" />
                <span className="font-semibold text-stone-700">
                  {files.length > 0
                    ? `${files.length} file(s) attached: ${files.map((f) => f.name).join(", ")}`
                    : "Click to select Kebele/Fayda scan, license copy, or signed form (Max 8 MB each)"}
                </span>
                <input
                  type="file"
                  multiple
                  accept=".pdf,.jpg,.jpeg,.png,.webp"
                  onChange={(e) => setFiles(Array.from(e.target.files || []).slice(0, 3))}
                  className="sr-only"
                />
              </label>
            </div>

            <div>
              <label className="mb-1 block font-bold text-stone-700">Application Details &amp; Notes</label>
              <textarea
                rows={3}
                value={form.applicantNotes}
                onChange={(e) => setForm({ ...form, applicantNotes: e.target.value })}
                placeholder="Provide business license number, parcel/plot ID, or specific request notes..."
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
              />
            </div>

            <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-600 leading-relaxed">
              <p className="font-bold text-stone-800 mb-1">
                In-Person Verification &amp; Pickup Visits
              </p>
              <p>
                If this service requires document verification, biometric review, or in-person pickup, the responsible Hadiya Zone officer will assign your office visit date and slot in the system and notify you via SMS and Track Status.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-stone-100 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-stone-100 px-4 py-2.5 font-bold text-stone-700 hover:bg-stone-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#971A28] px-5 py-2.5 font-bold text-white shadow-sm hover:bg-[#7E1420] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? <Loader2 size={15} className="animate-spin" /> : <FileCheck2 size={15} />}
                <span>Submit Online Application</span>
              </button>
            </div>
          </form>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
