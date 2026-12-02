// client/src/pages/public/ContactPage.jsx
import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Search,
  Copy,
  Check,
  ExternalLink,
  ShieldCheck,
  QrCode,
  Building2,
  EyeOff,
  UserCheck,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import QrConfirmationSlip from "../../components/common/QrConfirmationSlip";
import { PageTransition } from "../../components/common/MotionPrimitives";
import { portalService } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";
import { usePortalData } from "../../context/PortalDataContext";
import { saveRecentTicket } from "../../utils/recentTickets";

const ContactPage = () => {
  const { t } = useLanguage();
  const { data } = usePortalData();
  const [searchParams] = useSearchParams();
  const initialDeptId = searchParams.get("dept") || "";

  const offices = Array.isArray(data?.offices) ? data.offices : [];
  const woredas = Array.isArray(data?.woredas) ? data.woredas : [];
  const settings = data?.settings || {};

  const [isAnonymous, setIsAnonymous] = useState(false);
  const [form, setForm] = useState({
    targetDepartmentId: initialDeptId,
    department: "General Zone Administration",
    woredaId: "",
    category: "General Inquiry",
    subject: "",
    message: "",
    citizenName: "",
    citizenPhone: "",
    citizenEmail: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState({
    type: "",
    text: "",
    refCode: "",
    submittedMeta: null,
  });
  const [copiedField, setCopiedField] = useState("");
  const [qrSlip, setQrSlip] = useState(null);

  useEffect(() => {
    if (!initialDeptId || offices.length === 0) return;
    const match = offices.find((o) => String(o.id) === String(initialDeptId));
    if (match) {
      setForm((prev) => ({
        ...prev,
        targetDepartmentId: String(match.id),
        department: match.office_name || match.name,
      }));
    }
  }, [initialDeptId, offices]);

  const handleDepartmentChange = (e) => {
    const val = e.target.value;
    if (!val) {
      setForm((prev) => ({
        ...prev,
        targetDepartmentId: "",
        department: "General Zone Administration",
      }));
      return;
    }
    const matched = offices.find((o) => String(o.id) === String(val));
    setForm((prev) => ({
      ...prev,
      targetDepartmentId: String(val),
      department: matched?.office_name || matched?.name || "General Zone Administration",
    }));
  };

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const copyValue = (key, value) => {
    navigator.clipboard?.writeText(value);
    setCopiedField(key);
    setTimeout(() => setCopiedField(""), 2000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      setStatus({
        type: "error",
        text: "Please enter both a subject and your full message.",
        refCode: "",
        submittedMeta: null,
      });
      return;
    }

    if (
      !isAnonymous &&
      form.citizenEmail.trim() &&
      !/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(form.citizenEmail.trim())
    ) {
      setStatus({
        type: "error",
        text: "Please enter a valid email address or leave it blank.",
        refCode: "",
        submittedMeta: null,
      });
      return;
    }

    try {
      setSubmitting(true);
      setStatus({ type: "", text: "", refCode: "", submittedMeta: null });

      const payload = {
        department: form.department,
        ...(form.targetDepartmentId
          ? { targetDepartmentId: Number(form.targetDepartmentId) }
          : {}),
        ...(form.woredaId ? { woredaId: Number(form.woredaId) } : {}),
        category: form.category,
        subject: form.subject.trim(),
        message: form.message.trim(),
        isAnonymous,
        ...(!isAnonymous
          ? {
              citizenName: form.citizenName.trim() || undefined,
              citizenPhone: form.citizenPhone.trim() || undefined,
              citizenEmail: form.citizenEmail.trim() || undefined,
            }
          : {}),
      };

      const res = await portalService.submitFeedback(payload);
      const refCode =
        res?.referenceCode || res?.data?.referenceCode || res?.trackingCode || "";
      const meta = {
        referenceCode: refCode,
        serviceTitle: `${form.category}: ${form.subject.trim()}`,
        officeName: res?.data?.departmentName || form.department,
        applicantName: isAnonymous
          ? "Anonymous Citizen"
          : form.citizenName.trim() || "Citizen Inquiry",
        status: "NEW",
      };

      if (refCode) {
        saveRecentTicket({
          referenceCode: refCode,
          recordType: "FEEDBACK",
          title: form.subject.trim(),
          department: meta.officeName,
        });
      }

      setStatus({
        type: "success",
        text: refCode
          ? `Your ticket (${refCode}) has been logged under our 72-hour official response SLA.`
          : "Thank you. Your inquiry has been submitted to Hadiya Zone Administration.",
        refCode,
        submittedMeta: refCode ? meta : null,
      });

      setForm((prev) => ({
        ...prev,
        subject: "",
        message: "",
        citizenName: "",
        citizenPhone: "",
        citizenEmail: "",
      }));
    } catch (err) {
      setStatus({
        type: "error",
        text:
          err?.response?.data?.message ||
          "Failed to submit feedback. Please try again later.",
        refCode: "",
        submittedMeta: null,
      });
    } finally {
      setSubmitting(false);
    }
  };

  const contactAddress =
    settings?.contact_address ||
    "Main Administration Plaza, Hosaena, Hadiya Zone, Central Ethiopia Regional State";
  const contactPhone = settings?.contact_phone || "+251 46 555 2000";
  const secondaryPhone = settings?.secondary_phone || "+251 46 555 2101";
  const contactEmail = settings?.contact_email || "info@hadiyazone.gov.et";

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={t("contactPageTitle", "Contact & Citizen Feedback")}
          subtitle={t(
            "contactPageSub",
            "Reach Hadiya Zone Administration headquarters in Hosaena or submit an inquiry, suggestion, or service complaint.",
          )}
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left Column: Authentic Headquarters Directory, Hours, Map & Ticket Tracker */}
            <div className="space-y-6 lg:col-span-5">
              <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-sm space-y-6">
                <div>
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#971A28]">
                    Hosaena Zonal Headquarters
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold text-[#141517]">
                    Official Contact &amp; Walk-In Desk
                  </h2>
                </div>

                <div className="space-y-5 text-sm">
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#CF8E16]">
                      <MapPin size={18} />
                    </div>
                    <div>
                      <div className="font-bold text-[#141517]">
                        Headquarters &amp; Grievance Desk
                      </div>
                      <p className="mt-0.5 text-stone-600 leading-relaxed">
                        {contactAddress}
                      </p>
                      <p className="mt-1 text-xs text-stone-500">
                        Citizen Public Relations Desk: Ground Floor, Block A, Room 04
                      </p>
                      <a
                        href="https://www.google.com/maps/search/?api=1&query=7.5497,37.8537"
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-[#971A28] hover:underline"
                      >
                        <span>Open Hosaena Plaza in Maps (7.5497° N, 37.8537° E)</span>
                        <ExternalLink size={12} />
                      </a>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#CF8E16]">
                      <Phone size={18} />
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-[#141517]">Official Telephone Lines</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-stone-700">
                        <a
                          href={`tel:${contactPhone.replace(/\s+/g, "")}`}
                          className="font-semibold hover:text-[#971A28]"
                        >
                          {contactPhone}
                        </a>
                        <button
                          type="button"
                          onClick={() => copyValue("phone", contactPhone)}
                          className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-200 cursor-pointer"
                        >
                          {copiedField === "phone" ? (
                            <>
                              <Check size={11} className="text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      {secondaryPhone && (
                        <p className="mt-1 text-xs text-stone-500">
                          Citizen Hotline / Switchboard:{" "}
                          <a
                            href={`tel:${secondaryPhone.replace(/\s+/g, "")}`}
                            className="font-semibold text-stone-700 hover:text-[#971A28]"
                          >
                            {secondaryPhone}
                          </a>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#CF8E16]">
                      <Mail size={18} />
                    </div>
                    <div className="flex-1">
                      <div className="font-bold text-[#141517]">Official Correspondence Email</div>
                      <div className="mt-1 flex flex-wrap items-center gap-2">
                        <a
                          href={`mailto:${contactEmail}`}
                          className="font-semibold text-stone-700 hover:text-[#971A28]"
                        >
                          {contactEmail}
                        </a>
                        <button
                          type="button"
                          onClick={() => copyValue("email", contactEmail)}
                          className="inline-flex items-center gap-1 rounded-md bg-stone-100 px-2 py-0.5 text-[11px] font-semibold text-stone-600 hover:bg-stone-200 cursor-pointer"
                        >
                          {copiedField === "email" ? (
                            <>
                              <Check size={11} className="text-emerald-600" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy size={11} />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                      <Clock size={18} />
                    </div>
                    <div>
                      <div className="font-bold text-[#141517]">Public Office Hours</div>
                      <p className="mt-0.5 text-xs text-stone-600 leading-relaxed">
                        Monday – Friday: 8:30 AM – 12:30 PM &amp; 1:30 PM – 5:30 PM (EAT)
                      </p>
                      <p className="text-[11px] text-stone-500">
                        Closed on Saturdays, Sundays &amp; Ethiopian Public Holidays
                      </p>
                    </div>
                  </div>
                </div>

                <div className="border-t border-stone-100 pt-4 flex flex-wrap gap-2">
                  <Link
                    to="/offices"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-[#141517] hover:border-[#971A28] hover:text-[#971A28] transition"
                  >
                    <Building2 size={13} />
                    <span>Government Offices Directory</span>
                  </Link>
                  <Link
                    to="/woredas"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 px-3 py-2 text-xs font-bold text-[#141517] hover:border-[#971A28] hover:text-[#971A28] transition"
                  >
                    <MapPin size={13} />
                    <span>13 Woredas Contacts</span>
                  </Link>
                </div>
              </div>

              {/* Ticket Tracker & Forgotten Code Help */}
              <div className="rounded-3xl border border-amber-200 bg-[#FFFBEB] p-6 shadow-xs space-y-3">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-amber-900">
                  <Search size={15} />
                  <span>Track or Recover a Submitted Ticket</span>
                </div>
                <p className="text-xs leading-relaxed text-stone-700">
                  Check live status and official administration replies using your tracking code (
                  <span className="font-mono font-bold">HZ-FDB-...</span>,{" "}
                  <span className="font-mono font-bold">HZ-SRV-...</span>,{" "}
                  <span className="font-mono font-bold">HZ-JOB-...</span>,{" "}
                  <span className="font-mono font-bold">HZ-BID-...</span>, or{" "}
                  <span className="font-mono font-bold">HZ-APT-...</span>). Forgot your reference code? You can recover it online with your phone/email &amp; name.
                </p>
                <Link
                  to="/track"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#181B20] px-4 py-2.5 text-xs font-bold text-[#E5A124] hover:bg-black transition"
                >
                  <span>Open Ticket Tracker &amp; Code Recovery</span>
                  <ArrowRight size={13} />
                </Link>
              </div>
            </div>

            {/* Right Column: Structured Citizen Inquiry & Feedback Form */}
            <div className="rounded-3xl border border-stone-200 bg-white p-7 shadow-sm lg:col-span-7">
              <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-xl font-extrabold text-[#141517]">
                    Submit Citizen Inquiry or Feedback
                  </h2>
                  <p className="mt-1 text-xs text-stone-500">
                    Routed directly to the selected department desk with a 72-hour Service Level Agreement.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-800">
                  <ShieldCheck size={13} />
                  <span>72h Official SLA</span>
                </span>
              </div>

              {status.text && (
                <div
                  className={`mb-6 rounded-2xl border p-4 text-sm space-y-3 ${
                    status.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                      : "border-red-200 bg-red-50 text-red-700"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {status.type === "success" ? (
                      <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-emerald-700" />
                    ) : (
                      <AlertCircle size={18} className="mt-0.5 shrink-0" />
                    )}
                    <div className="flex-1">
                      <p className="font-semibold">{status.text}</p>
                      {status.refCode && (
                        <p className="mt-1 text-xs text-emerald-800">
                          Please save or print your reference code{" "}
                          <span className="font-mono font-black">{status.refCode}</span> to read official replies later.
                        </p>
                      )}
                    </div>
                  </div>

                  {status.refCode && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => copyValue("refCode", status.refCode)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
                      >
                        {copiedField === "refCode" ? <Check size={13} /> : <Copy size={13} />}
                        <span>{copiedField === "refCode" ? "Code Copied" : `Copy ${status.refCode}`}</span>
                      </button>
                      {status.submittedMeta && (
                        <button
                          type="button"
                          onClick={() => setQrSlip(status.submittedMeta)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-bold text-[#141517] hover:bg-stone-50 cursor-pointer"
                        >
                          <QrCode size={13} className="text-[#971A28]" />
                          <span>Open QR Ticket Slip</span>
                        </button>
                      )}
                      <Link
                        to={`/track/${status.refCode}`}
                        className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-800"
                      >
                        <span>Track Ticket</span>
                        <ArrowRight size={12} />
                      </Link>
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Identity Mode Switcher */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-2">
                  <button
                    type="button"
                    onClick={() => setIsAnonymous(false)}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      !isAnonymous
                        ? "bg-white text-[#141517] shadow-xs border border-stone-200"
                        : "text-stone-600 hover:text-[#141517]"
                    }`}
                  >
                    <UserCheck size={14} className="text-[#971A28]" />
                    <span>With Contact Info (Recoverable)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsAnonymous(true)}
                    className={`flex items-center justify-center gap-2 rounded-xl px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      isAnonymous
                        ? "bg-[#181B20] text-[#E5A124] shadow-xs"
                        : "text-stone-600 hover:text-[#141517]"
                    }`}
                  >
                    <EyeOff size={14} />
                    <span>Submit Anonymously</span>
                  </button>
                </div>

                {isAnonymous && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                    <strong>Privacy Notice:</strong> Because no personal name, phone, or email is stored in Anonymous mode, you will <strong>not</strong> be able to recover your reference code online if lost. Save or print the QR Ticket Slip immediately after submitting.
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-1">
                    <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                      Target Department
                    </label>
                    <select
                      name="targetDepartmentId"
                      value={form.targetDepartmentId}
                      onChange={handleDepartmentChange}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                    >
                      <option value="">General Zone Administration</option>
                      {offices.map((off) => (
                        <option key={off.id} value={String(off.id)}>
                          {off.office_name || off.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                      Feedback Category
                    </label>
                    <select
                      name="category"
                      value={form.category}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                    >
                      <option>General Inquiry</option>
                      <option>Service Suggestion</option>
                      <option>Service Complaint</option>
                      <option>Document Request</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                      Your Woreda / City (Optional)
                    </label>
                    <select
                      name="woredaId"
                      value={form.woredaId}
                      onChange={handleChange}
                      className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                    >
                      <option value="">Zone-Wide / Not Specified</option>
                      {woredas.map((w) => (
                        <option key={w.id} value={String(w.id)}>
                          {w.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {!isAnonymous && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4">
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#141517]">
                        Your Full Name
                      </label>
                      <input
                        type="text"
                        name="citizenName"
                        value={form.citizenName}
                        onChange={handleChange}
                        placeholder="e.g., Ato Dawit Erango"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm focus:border-[#971A28] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#141517]">
                        Mobile Phone
                      </label>
                      <input
                        type="tel"
                        name="citizenPhone"
                        value={form.citizenPhone}
                        onChange={handleChange}
                        placeholder="+251 91 ..."
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm focus:border-[#971A28] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-bold text-[#141517]">
                        Email Address
                      </label>
                      <input
                        type="email"
                        name="citizenEmail"
                        value={form.citizenEmail}
                        onChange={handleChange}
                        placeholder="name@example.com"
                        className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm focus:border-[#971A28] focus:outline-none"
                      />
                    </div>
                    <p className="sm:col-span-3 text-[11px] text-stone-500">
                      Providing at least 2 details (e.g., Phone + Full Name or Email) allows you to recover your ticket reference code online if you ever forget it.
                    </p>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-bold text-[#141517]">
                    Subject <span className="text-[#971A28]">*</span>
                  </label>
                  <input
                    type="text"
                    name="subject"
                    value={form.subject}
                    onChange={handleChange}
                    placeholder="Brief summary of your inquiry or feedback"
                    required
                    maxLength={255}
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-bold text-[#141517]">
                      Message <span className="text-[#971A28]">*</span>
                    </label>
                    <span className="text-[11px] text-stone-400">
                      {form.message.length}/5000
                    </span>
                  </div>
                  <textarea
                    name="message"
                    rows={5}
                    value={form.message}
                    onChange={handleChange}
                    placeholder="Write your full message, location/kebele context, or service details here..."
                    required
                    maxLength={5000}
                    className="w-full rounded-xl border border-stone-200 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#18191C] px-6 py-3 text-sm font-bold text-[#E5A124] transition hover:bg-black disabled:opacity-60 cursor-pointer"
                >
                  <span>
                    {submitting
                      ? t("submittingBtn", "Submitting...")
                      : t("submitFeedbackBtn", "Submit Feedback")}
                  </span>
                  <ArrowRight size={15} />
                </button>
              </form>
            </div>
          </div>
        </section>

        {qrSlip && (
          <QrConfirmationSlip slip={qrSlip} onClose={() => setQrSlip(null)} />
        )}
      </div>
    </PageTransition>
  );
};

export default ContactPage;
