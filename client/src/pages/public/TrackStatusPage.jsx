// client/src/pages/public/TrackStatusPage.jsx
import React, { useEffect, useState, useCallback } from "react";
import { useParams, useSearchParams, Link } from "react-router-dom";
import {
  Search,
  CheckCircle2,
  AlertCircle,
  FileCheck2,
  Calendar,
  MessageSquare,
  Briefcase,
  Gavel,
  QrCode,
  Building2,
  Loader2,
  MapPin,
  HelpCircle,
  KeyRound,
  History,
  Trash2,
  ArrowRight,
  ShieldCheck,
  Phone,
  XCircle,
  Lock,
  Unlock,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import { PageTransition } from "../../components/common/MotionPrimitives";
import QrConfirmationSlip from "../../components/common/QrConfirmationSlip";
import DualDateBadge from "../../components/common/DualDateBadge";
import { portalService } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";
import { formatEcDate, formatEcDateTime } from "../../utils/ethiopianCalendar";
import { getRecentTickets, clearRecentTickets } from "../../utils/recentTickets";

const SERVICE_STEPS = [
  { key: "SUBMITTED", label: "Submitted" },
  { key: "UNDER_VERIFICATION", label: "Under Verification" },
  { key: "APPROVED", label: "Approved" },
  { key: "READY_FOR_PICKUP", label: "Ready for Pickup" },
  { key: "COMPLETED", label: "Completed" },
];

const JOB_STEPS = [
  { key: "SUBMITTED", label: "Received" },
  { key: "UNDER_SCREENING", label: "Screening" },
  { key: "SHORTLISTED", label: "Shortlisted" },
  { key: "INTERVIEW_SCHEDULED", label: "Interview" },
  { key: "HIRED", label: "Selected / Offer" },
];

const BID_STEPS = [
  { key: "SUBMITTED", label: "Sealed Bid Filed" },
  { key: "UNDER_EVALUATION", label: "Committee Review" },
  { key: "TECHNICAL_QUALIFIED", label: "Tech Qualified" },
  { key: "SHORTLISTED", label: "Shortlisted" },
  { key: "AWARDED", label: "Awarded" },
];

const APPOINTMENT_STEPS = [
  { key: "BOOKED", label: "Booked & Scheduled" },
  { key: "CHECKED_IN", label: "Checked In at Desk" },
  { key: "COMPLETED", label: "Visit Completed" },
];

const STATUS_STYLE = {
  SUBMITTED: "bg-sky-100 text-sky-800 border-sky-200",
  UNDER_VERIFICATION: "bg-amber-100 text-amber-800 border-amber-200",
  UNDER_SCREENING: "bg-amber-100 text-amber-800 border-amber-200",
  UNDER_EVALUATION: "bg-amber-100 text-amber-800 border-amber-200",
  TECHNICAL_QUALIFIED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  SHORTLISTED: "bg-indigo-100 text-indigo-800 border-indigo-200",
  INTERVIEW_SCHEDULED: "bg-purple-100 text-purple-800 border-purple-200",
  OFFER_EXTENDED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  HIRED: "bg-emerald-200 text-emerald-900 border-emerald-300",
  AWARDED: "bg-emerald-200 text-emerald-900 border-emerald-300",
  NOT_SELECTED: "bg-rose-100 text-rose-800 border-rose-200",
  DISQUALIFIED: "bg-rose-100 text-rose-800 border-rose-200",
  ACTION_REQUIRED: "bg-rose-100 text-rose-800 border-rose-200",
  APPROVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  READY_FOR_PICKUP: "bg-emerald-100 text-emerald-800 border-emerald-200",
  COMPLETED: "bg-emerald-100 text-emerald-900 border-emerald-300",
  REJECTED: "bg-rose-100 text-rose-800 border-rose-200",
  BOOKED: "bg-sky-100 text-sky-800 border-sky-200",
  CHECKED_IN: "bg-amber-100 text-amber-800 border-amber-200",
  CANCELLED: "bg-stone-100 text-stone-700 border-stone-200",
  NO_SHOW: "bg-rose-100 text-rose-800 border-rose-200",
  NEW: "bg-sky-100 text-sky-800 border-sky-200",
  UNDER_REVIEW: "bg-amber-100 text-amber-800 border-amber-200",
  RESPONDED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  CLOSED: "bg-stone-100 text-stone-700 border-stone-200",
};

const TICKET_TYPES = [
  { value: "ALL", label: "All My Submissions" },
  { value: "SERVICE_REQUEST", label: "E-Service Requests (HZ-SRV)" },
  { value: "JOB_APPLICATION", label: "Job Applications (HZ-JOB)" },
  { value: "BID_SUBMISSION", label: "Procurement Bids (HZ-BID)" },
  { value: "APPOINTMENT", label: "Office Appointments (HZ-APT)" },
  { value: "FEEDBACK", label: "Feedback & Inquiries (HZ-FDB)" },
];

export default function TrackStatusPage() {
  const { code: routeCode } = useParams();
  const [searchParams] = useSearchParams();
  const initialCode = routeCode || searchParams.get("ticket") || searchParams.get("code") || "";

  const { t, apiLang } = useLanguage();
  const [inputCode, setInputCode] = useState(initialCode);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [qrOpen, setQrOpen] = useState(false);

  // Second-factor PII unlock state
  const [verifyInput, setVerifyInput] = useState("");
  const [verifiedCredential, setVerifiedCredential] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState("");

  // Reference Code Recovery ("Forgot Reference Code?") State
  const [recoveryOpen, setRecoveryOpen] = useState(false);
  const [recoveryForm, setRecoveryForm] = useState({
    ticketType: "ALL",
    phone: "",
    email: "",
    verificationValue: "",
  });
  const [recovering, setRecovering] = useState(false);
  const [recoveryError, setRecoveryError] = useState("");
  const [recoveredList, setRecoveredList] = useState(null);
  const [recentTickets, setRecentTickets] = useState(() => getRecentTickets());

  // Self-service appointment cancellation
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelVerify, setCancelVerify] = useState("");
  const [cancelReason, setCancelReason] = useState("");
  const [cancellingApt, setCancellingApt] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [cancelNotice, setCancelNotice] = useState("");

  const performLookup = useCallback(async (raw, verifyFactor = "") => {
    const clean = String(raw || "").trim().toUpperCase();
    if (!clean) {
      setError(
        "Please enter a valid tracking code (HZ-SRV-..., HZ-JOB-..., HZ-BID-..., HZ-APT-..., or HZ-FDB-...).",
      );
      setResult(null);
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);
    setCancelOpen(false);
    setCancelError("");
    setCancelNotice("");
    setUnlockError("");
    if (!verifyFactor) {
      setVerifyInput("");
      setVerifiedCredential("");
    }

    try {
      const res = verifyFactor
        ? await portalService.verifiedTrackLookup({
            referenceCode: clean,
            verification: verifyFactor,
          })
        : await portalService.trackTicket(clean);
      setResult(res?.data || res);
      if (verifyFactor) setVerifiedCredential(verifyFactor);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          `No record matched "${clean}". Check your tracking prefix or use "Forgot Reference Code?" below.`,
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const handleUnlockRecord = async (e) => {
    e.preventDefault();
    if (!result?.referenceCode) return;
    const cleanVerify = verifyInput.trim();
    if (cleanVerify.length < 3) {
      setUnlockError("Enter your phone number, email, Fayda FIN, Kebele ID, or bidder TIN.");
      return;
    }
    setUnlocking(true);
    setUnlockError("");
    try {
      const res = await portalService.verifiedTrackLookup({
        referenceCode: result.referenceCode,
        verification: cleanVerify,
      });
      setResult(res?.data || res);
      setVerifiedCredential(cleanVerify);
      setCancelVerify(cleanVerify);
    } catch (err) {
      setUnlockError(
        err?.response?.data?.message ||
          "Verification factor did not match our encrypted record for this ticket.",
      );
    } finally {
      setUnlocking(false);
    }
  };

  const handleCancelAppointment = async (e) => {
    e.preventDefault();
    if (!result?.referenceCode) return;
    setCancelError("");
    setCancelNotice("");
    if (cancelVerify.trim().length < 3) {
      setCancelError("Please enter the phone number, email, or Kebele ID used when booking.");
      return;
    }
    setCancellingApt(true);
    try {
      const res = await portalService.cancelAppointment(result.referenceCode, {
        verification: cancelVerify.trim(),
        reason: cancelReason.trim(),
      });
      setCancelOpen(false);
      setCancelVerify("");
      setCancelReason("");
      await performLookup(result.referenceCode);
      setCancelNotice(
        res?.message || "Your appointment was cancelled and the slot is now released.",
      );
    } catch (err) {
      setCancelError(
        err?.response?.data?.message || "Unable to cancel this appointment right now.",
      );
    } finally {
      setCancellingApt(false);
    }
  };

  useEffect(() => {
    if (initialCode) {
      setInputCode(initialCode);
      performLookup(initialCode);
    }
  }, [initialCode, performLookup]);

  const handleSubmit = (e) => {
    e.preventDefault();
    performLookup(inputCode);
  };

  const handleRecoverSubmit = async (e) => {
    e.preventDefault();
    setRecoveryError("");
    setRecoveredList(null);
    setRecovering(true);
    try {
      const res = await portalService.recoverTickets({
        ticketType: recoveryForm.ticketType,
        phone: recoveryForm.phone.trim(),
        email: recoveryForm.email.trim(),
        verificationValue: recoveryForm.verificationValue.trim(),
      });
      const list = Array.isArray(res?.data) ? res.data : [];
      setRecoveredList(list);
    } catch (err) {
      setRecoveryError(
        err?.response?.data?.message ||
          "Could not recover matching tickets. Please check your verification details.",
      );
    } finally {
      setRecovering(false);
    }
  };

  const handleSelectRecoveredCode = (code) => {
    setInputCode(code);
    setRecoveryOpen(false);
    performLookup(code);
  };

  const handleClearRecent = () => {
    clearRecentTickets();
    setRecentTickets([]);
  };

  const activeStepIdx = result
    ? result.recordType === "VACANCY_APPLICATION"
      ? result.status === "OFFER_EXTENDED"
        ? 4
        : JOB_STEPS.findIndex((s) => s.key === result.status)
      : result.recordType === "BID_SUBMISSION"
        ? BID_STEPS.findIndex((s) => s.key === result.status)
        : result.recordType === "APPOINTMENT"
          ? APPOINTMENT_STEPS.findIndex((s) => s.key === result.status)
          : SERVICE_STEPS.findIndex((s) => s.key === result.status)
    : -1;

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={t("trackHeroTitle", "Citizen Ticket & Service Tracker")}
          subtitle={t(
            "trackHeroSub",
            "Enter your tracking reference code (HZ-SRV-..., HZ-JOB-..., HZ-BID-..., HZ-FDB-..., or HZ-APT-...) to view live status, or recover a forgotten code.",
          )}
          backgroundImage="/images/hosaena-hero-plaza.webp"
        />

        <section className="mx-auto max-w-[1000px] px-4 py-10 sm:px-6 space-y-6">
          {/* Search Form Card */}
          <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8">
            <form
              onSubmit={handleSubmit}
              className="flex flex-col gap-3 sm:flex-row sm:items-center"
            >
              <div className="relative flex-1">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
                />
                <input
                  type="text"
                  value={inputCode}
                  onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                  placeholder={t(
                    "trackInputPlaceholder",
                    "Enter reference code (e.g. HZ-SRV-..., HZ-JOB-..., HZ-BID-..., HZ-FDB-...)",
                  )}
                  className="w-full rounded-2xl border border-stone-300 bg-[#FAF8F5] py-3.5 pl-11 pr-4 font-mono text-sm font-bold text-[#141517] focus:border-[#971A28] focus:bg-white focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-2xl bg-[#971A28] px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#7E1420] disabled:opacity-60 cursor-pointer"
              >
                {loading && <Loader2 size={16} className="animate-spin" />}
                <span>{t("trackSearchBtn", "Check Status")}</span>
              </button>
            </form>

            {/* Quick Action Bar: Forgot Reference Code + Recent Browser Tickets */}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setRecoveryOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#971A28] hover:underline cursor-pointer"
              >
                <HelpCircle size={15} />
                <span>
                  {recoveryOpen
                    ? "Hide Reference Code Recovery"
                    : "Forgot your reference code? Recover it here"}
                </span>
              </button>

              {recentTickets.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-stone-500">
                    <History size={12} /> Recent on this device:
                  </span>
                  {recentTickets.slice(0, 3).map((item) => (
                    <button
                      key={item.referenceCode}
                      type="button"
                      onClick={() => handleSelectRecoveredCode(item.referenceCode)}
                      className="rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1 font-mono text-[11px] font-bold text-[#141517] hover:border-[#971A28] hover:text-[#971A28] cursor-pointer"
                    >
                      {item.referenceCode}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleClearRecent}
                    title="Clear saved tickets from this browser"
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] text-stone-400 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 size={11} />
                  </button>
                </div>
              )}
            </div>

            <div className="mt-5 grid grid-cols-1 gap-3 border-t border-stone-100 pt-5 text-xs sm:grid-cols-2 lg:grid-cols-5">
              <div className="flex items-start gap-2 rounded-2xl bg-stone-50 p-3">
                <FileCheck2 size={15} className="mt-0.5 shrink-0 text-[#971A28]" />
                <div>
                  <span className="font-mono font-bold text-[#141517]">HZ-SRV-...</span>
                  <p className="mt-0.5 text-[11px] text-stone-500">E-Services</p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-2xl bg-stone-50 p-3">
                <Briefcase size={15} className="mt-0.5 shrink-0 text-indigo-700" />
                <div>
                  <span className="font-mono font-bold text-[#141517]">HZ-JOB-...</span>
                  <p className="mt-0.5 text-[11px] text-stone-500">Job Vacancies</p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-2xl bg-stone-50 p-3">
                <Gavel size={15} className="mt-0.5 shrink-0 text-[#B45309]" />
                <div>
                  <span className="font-mono font-bold text-[#141517]">HZ-BID-...</span>
                  <p className="mt-0.5 text-[11px] text-stone-500">Procurement Bids</p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-2xl bg-stone-50 p-3">
                <Calendar size={15} className="mt-0.5 shrink-0 text-amber-700" />
                <div>
                  <span className="font-mono font-bold text-[#141517]">HZ-APT-...</span>
                  <p className="mt-0.5 text-[11px] text-stone-500">Office Visits (Assigned)</p>
                </div>
              </div>
              <div className="flex items-start gap-2 rounded-2xl bg-stone-50 p-3">
                <MessageSquare size={15} className="mt-0.5 shrink-0 text-emerald-700" />
                <div>
                  <span className="font-mono font-bold text-[#141517]">HZ-FDB-...</span>
                  <p className="mt-0.5 text-[11px] text-stone-500">Citizen Feedback</p>
                </div>
              </div>
            </div>
          </div>

          {/* Self-Service Reference Code Recovery Panel */}
          {recoveryOpen && (
            <div className="rounded-3xl border border-amber-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-stone-100 pb-4">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#971A28]">
                    <KeyRound size={13} />
                    <span>Reference Code Recovery</span>
                  </span>
                  <h2 className="mt-1 text-xl font-black text-[#141517]">
                    Forgot Your Reference Code?
                  </h2>
                  <p className="mt-1 text-xs text-stone-600 max-w-2xl">
                    Verify <strong>two matching details</strong> from your original submission (such as your Phone or Email + your Full Name, Company/TIN, or Kebele/Fayda ID) to securely retrieve your tracking codes.
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-[11px] font-bold text-emerald-800">
                  <ShieldCheck size={13} />
                  <span>2-Factor Privacy Check</span>
                </span>
              </div>

              <form onSubmit={handleRecoverSubmit} className="space-y-4">
                {recoveryError && (
                  <div className="flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
                    <AlertCircle size={16} className="shrink-0" />
                    <span>{recoveryError}</span>
                  </div>
                )}

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Submission Type
                    </label>
                    <select
                      value={recoveryForm.ticketType}
                      onChange={(e) =>
                        setRecoveryForm({ ...recoveryForm, ticketType: e.target.value })
                      }
                      className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                    >
                      {TICKET_TYPES.map((tt) => (
                        <option key={tt.value} value={tt.value}>
                          {tt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      2nd Factor: Full Name / Company / TIN / ID{" "}
                      <span className="text-[#971A28]">*</span>
                    </label>
                    <input
                      type="text"
                      value={recoveryForm.verificationValue}
                      onChange={(e) =>
                        setRecoveryForm({
                          ...recoveryForm,
                          verificationValue: e.target.value,
                        })
                      }
                      placeholder="Your name, company TIN, or Fayda/Kebele ID"
                      className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Mobile Phone Used (9-Digit Ethiopian Number){" "}
                      <span className="text-[#971A28]">*</span>
                    </label>
                    <input
                      type="tel"
                      value={recoveryForm.phone}
                      onChange={(e) =>
                        setRecoveryForm({ ...recoveryForm, phone: e.target.value })
                      }
                      placeholder="e.g., 0911223344 or 911223344"
                      className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">
                      Or Email Address Used{" "}
                      <span className="text-stone-400 font-normal">(if no phone)</span>
                    </label>
                    <input
                      type="email"
                      value={recoveryForm.email}
                      onChange={(e) =>
                        setRecoveryForm({ ...recoveryForm, email: e.target.value })
                      }
                      placeholder="name@example.com"
                      className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-[11px] text-stone-500">
                    Tip: Enter Phone + Name, Email + Name, or both Phone + Email.
                  </p>
                  <button
                    type="submit"
                    disabled={recovering}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#181B20] px-5 py-2.5 text-xs font-bold text-[#E5A124] hover:bg-black disabled:opacity-60 cursor-pointer"
                  >
                    {recovering && <Loader2 size={14} className="animate-spin" />}
                    <span>Find My Reference Codes</span>
                  </button>
                </div>
              </form>

              {recoveredList !== null && (
                <div className="border-t border-stone-100 pt-4 space-y-3">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-stone-500">
                    Recovered Records ({recoveredList.length})
                  </h3>
                  {recoveredList.length === 0 ? (
                    <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-600 space-y-1.5">
                      <p className="font-bold text-[#141517]">
                        No matching records found with those details.
                      </p>
                      <p>
                        • Double-check that your phone/email and name/TIN match what you submitted.<br />
                        • If you submitted <strong>Anonymous Feedback</strong> without providing a phone, email, or name, it cannot be looked up online for privacy reasons — check &quot;Recent on this device&quot; above or visit the Citizen Service Desk in Hosaena.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {recoveredList.map((item) => (
                        <div
                          key={item.referenceCode}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-xs font-black text-[#971A28]">
                                {item.referenceCode}
                              </span>
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${
                                  STATUS_STYLE[item.status] ||
                                  "bg-stone-100 text-stone-700 border-stone-200"
                                }`}
                              >
                                {String(item.status || "").replace(/_/g, " ")}
                              </span>
                            </div>
                            <p className="text-sm font-bold text-[#141517]">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-stone-500">
                              {item.department} • Submitted{" "}
                              {formatEcDate(item.submittedAt, apiLang)}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleSelectRecoveredCode(item.referenceCode)}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white hover:bg-[#7E1420] cursor-pointer"
                          >
                            <span>View Live Status</span>
                            <ArrowRight size={13} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* What if it was Anonymous or Contact Info Changed? */}
              <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-600 space-y-1.5">
                <p className="font-bold text-[#141517]">
                  Submitted Anonymously or Changed Your Phone/Email?
                </p>
                <p className="leading-relaxed">
                  1. <strong>Same Browser History:</strong> Check the &quot;Recent on this device&quot; shortcuts above if you submitted from this same phone or computer.<br />
                  2. <strong>Walk-In Citizen Helpdesk:</strong> Visit Main Administration Plaza (Ground Floor, Room 04, Hosaena) or call{" "}
                  <span className="font-semibold text-[#141517]">+251 46 555 2000</span> with your approximate submission date, department, and subject/ID so an officer can verify and assist you.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-center gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
              <AlertCircle size={18} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Lookup Result Panel */}
          {result && (
            <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm sm:p-8 space-y-6">
              <div className="flex flex-col gap-4 border-b border-stone-100 pb-5 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-extrabold tracking-wider text-[#971A28] bg-rose-50 px-2.5 py-1 rounded-full border border-rose-200">
                      {result.referenceCode}
                    </span>
                    <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                      {result.recordType?.replace(/_/g, " ")}
                    </span>
                  </div>
                  <h2 className="mt-2 text-2xl font-black text-[#141517]">
                    {result.title}
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-stone-600">
                    <span className="inline-flex items-center gap-1.5 font-medium text-[#141517]">
                      <Building2 size={14} className="text-[#971A28]" />
                      {result.department || "Hadiya Zone Administration"}
                    </span>
                    {result.officeAddress && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={14} className="text-[#971A28]" />
                        {result.officeAddress}
                      </span>
                    )}
                    {result.officePhone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone size={14} className="text-[#971A28]" />
                        {result.officePhone}
                      </span>
                    )}
                    {result.woreda && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={14} className="text-stone-400" />
                        {result.woreda}
                      </span>
                    )}
                    {result.submittedAt && (
                      <DualDateBadge date={result.submittedAt} label="Submitted" compact />
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <span
                    className={`rounded-full border px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider ${
                      STATUS_STYLE[result.status] ||
                      "bg-stone-100 text-stone-800 border-stone-200"
                    }`}
                  >
                    {String(result.status || "SUBMITTED").replace(/_/g, " ")}
                  </span>

                  {(result.recordType === "SERVICE_REQUEST" ||
                    result.recordType === "VACANCY_APPLICATION" ||
                    result.recordType === "BID_SUBMISSION" ||
                    result.recordType === "APPOINTMENT") && (
                    <>
                      <Link
                        to={`/verify/${encodeURIComponent(result.referenceCode)}`}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100"
                      >
                        <ShieldCheck size={13} />
                        <span>Verify Seal</span>
                      </Link>
                      <button
                        type="button"
                        onClick={() => setQrOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-bold text-[#141517] hover:bg-stone-50 cursor-pointer"
                      >
                        <QrCode size={14} className="text-[#971A28]" />
                        <span>QR Pass</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Privacy Protection: Second-Factor Verification Banner */}
              {result.requiresVerification &&
                result.recordType === "FEEDBACK" &&
                result.hasVerificationContact === false && (
                  <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs text-stone-700 flex items-start gap-2.5">
                    <Lock size={16} className="mt-0.5 shrink-0 text-stone-500" />
                    <div>
                      <p className="font-bold text-stone-900">
                        Anonymous Feedback Privacy Mode
                      </p>
                      <p className="mt-0.5">
                        Because this submission was filed anonymously without a contact factor, only its current status and assigned office are displayed publicly.
                      </p>
                    </div>
                  </div>
                )}

              {result.requiresVerification &&
                !(
                  result.recordType === "FEEDBACK" &&
                  result.hasVerificationContact === false
                ) && (
                <form
                  onSubmit={handleUnlockRecord}
                  className="rounded-2xl border border-amber-200 bg-amber-50/75 p-4 sm:p-5 space-y-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="flex items-start gap-2.5">
                      <Lock size={17} className="mt-0.5 shrink-0 text-amber-800" />
                      <div>
                        <p className="font-extrabold text-amber-950">
                          Citizen Privacy Lock Active — Verify Identity to View Full Details
                        </p>
                        <p className="text-amber-900 mt-0.5">
                          For citizen privacy, personal names, exact appointment times, committee remarks, and responses are masked until verified with a matching credential.
                        </p>
                      </div>
                    </div>
                  </div>
                  {unlockError && (
                    <div className="rounded-xl border border-rose-200 bg-white px-3 py-2 text-rose-700 font-semibold">
                      {unlockError}
                    </div>
                  )}
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={verifyInput}
                      onChange={(e) => setVerifyInput(e.target.value)}
                      placeholder="Enter submitted Phone, Email, Fayda FIN, Kebele ID, or TIN..."
                      className="flex-1 rounded-xl border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-[#141517] focus:border-[#971A28] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={unlocking}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 font-bold text-white hover:bg-[#7E1420] disabled:opacity-60 cursor-pointer"
                    >
                      {unlocking ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Unlock size={13} />
                      )}
                      <span>Unlock Private Details</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Service Request Workflow Stepper */}
              {result.recordType === "SERVICE_REQUEST" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {SERVICE_STEPS.map((step, idx) => {
                      const done = activeStepIdx >= idx;
                      const current = activeStepIdx === idx;
                      return (
                        <div
                          key={step.key}
                          className={`rounded-2xl border p-3 text-center transition ${
                            current
                              ? "border-[#971A28] bg-rose-50 text-[#971A28]"
                              : done
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-stone-200 bg-stone-50 text-stone-400"
                          }`}
                        >
                          <CheckCircle2
                            size={16}
                            className={`mx-auto mb-1 ${
                              done || current ? "opacity-100" : "opacity-30"
                            }`}
                          />
                          <span className="block text-[11px] font-bold">
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {result.slaDueAt && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <DualDateBadge
                        date={result.slaDueAt}
                        label={`SLA Target (${result.slaHoursTarget || 72}h)`}
                        compact
                      />
                    </div>
                  )}

                  {(result.status === "ACTION_REQUIRED" ||
                    result.status === "REJECTED") && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                      <strong>Officer Notice:</strong>{" "}
                      {result.officerRemarks ||
                        "Additional verification or supporting documentation is needed by the department desk."}
                    </div>
                  )}

                  {result.officerRemarks &&
                    result.status !== "ACTION_REQUIRED" &&
                    result.status !== "REJECTED" && (
                      <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700">
                        <span className="font-bold text-[#141517] block mb-1">
                          Latest Officer Remarks
                        </span>
                        {result.officerRemarks}
                      </div>
                    )}
                </div>
              )}

              {/* Vacancy Application Recruitment Workflow */}
              {result.recordType === "VACANCY_APPLICATION" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {JOB_STEPS.map((step, idx) => {
                      const done = activeStepIdx >= idx;
                      const current = activeStepIdx === idx;
                      return (
                        <div
                          key={step.key}
                          className={`rounded-2xl border p-3 text-center transition ${
                            current
                              ? "border-[#971A28] bg-rose-50 text-[#971A28]"
                              : done
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-stone-200 bg-stone-50 text-stone-400"
                          }`}
                        >
                          <CheckCircle2
                            size={16}
                            className={`mx-auto mb-1 ${
                              done || current ? "opacity-100" : "opacity-30"
                            }`}
                          />
                          <span className="block text-[11px] font-bold">
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {result.interview && (
                    <div className="rounded-2xl border border-purple-200 bg-purple-50 p-4 text-xs text-purple-950 space-y-1">
                      <span className="font-bold uppercase tracking-wider text-purple-800 block">
                        Panel Interview Invitation
                      </span>
                      <p className="text-sm font-extrabold">
                        {formatEcDateTime(result.interview.date, apiLang)}
                      </p>
                      {result.interview.location && (
                        <p className="text-purple-800">
                          <strong>Venue:</strong> {result.interview.location}
                        </p>
                      )}
                    </div>
                  )}

                  {result.officerRemarks && (
                    <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700">
                      <span className="font-bold text-[#141517] block mb-1">
                        Recruitment Committee Notes
                      </span>
                      {result.officerRemarks}
                    </div>
                  )}
                </div>
              )}

              {/* Procurement Bid Evaluation Workflow */}
              {result.recordType === "BID_SUBMISSION" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
                    {BID_STEPS.map((step, idx) => {
                      const done = activeStepIdx >= idx;
                      const current = activeStepIdx === idx;
                      return (
                        <div
                          key={step.key}
                          className={`rounded-2xl border p-3 text-center transition ${
                            current
                              ? "border-[#971A28] bg-rose-50 text-[#971A28]"
                              : done
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-stone-200 bg-stone-50 text-stone-400"
                          }`}
                        >
                          <CheckCircle2
                            size={16}
                            className={`mx-auto mb-1 ${
                              done || current ? "opacity-100" : "opacity-30"
                            }`}
                          />
                          <span className="block text-[11px] font-bold">
                            {step.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs">
                    <div>
                      <span className="text-stone-400 font-bold uppercase block">
                        Bidder Company
                      </span>
                      <span className="font-bold text-[#141517]">
                        {result.companyName}
                      </span>
                    </div>
                    <div>
                      <span className="text-stone-400 font-bold uppercase block">
                        Submitted Offer
                      </span>
                      <span className="font-bold text-emerald-900">
                        {result.proposedAmount}
                      </span>
                    </div>
                  </div>

                  {result.officerRemarks && (
                    <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700">
                      <span className="font-bold text-[#141517] block mb-1">
                        Procurement Committee Remarks
                      </span>
                      {result.officerRemarks}
                    </div>
                  )}
                </div>
              )}

              {/* Appointment Box (Standalone or Linked) */}
              {result.appointment && (
                <div className="space-y-4">
                  {result.recordType === "APPOINTMENT" && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      {APPOINTMENT_STEPS.map((step, idx) => {
                        const done = activeStepIdx >= idx;
                        const current = activeStepIdx === idx;
                        return (
                          <div
                            key={step.key}
                            className={`rounded-2xl border p-3 text-center transition ${
                              current
                                ? "border-[#971A28] bg-rose-50 text-[#971A28]"
                                : done
                                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                  : "border-stone-200 bg-stone-50 text-stone-400"
                            }`}
                          >
                            <CheckCircle2
                              size={16}
                              className={`mx-auto mb-1 ${
                                done || current ? "opacity-100" : "opacity-30"
                              }`}
                            />
                            <span className="block text-[11px] font-bold">
                              {step.label}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  <div className="rounded-2xl border border-amber-200 bg-[#FFFBEB] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
                    <div className="space-y-1.5">
                      <span className="font-bold uppercase tracking-wider text-amber-800">
                        Scheduled Office Verification Visit
                      </span>
                      {result.appointment.date ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <DualDateBadge
                            date={result.appointment.date}
                            label="Visit"
                            compact
                          />
                          <span className="text-sm font-extrabold text-[#141517]">
                            • {result.appointment.timeSlot}
                          </span>
                        </div>
                      ) : (
                        <p className="text-xs font-semibold text-amber-900">
                          Date &amp; time slot protected until identity verification above.
                        </p>
                      )}
                      <p className="text-stone-600">
                        Confirmation Pass:{" "}
                        <span className="font-mono font-bold text-[#141517]">
                          {result.appointment.confirmationCode || "Protected until identity verification"}
                        </span>{" "}
                        ({String(result.appointment.status || "").replace(/_/g, " ")})
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setQrOpen(true)}
                        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#181B20] px-4 py-2 text-xs font-bold text-amber-300 hover:bg-black cursor-pointer"
                      >
                        <QrCode size={14} />
                        <span>Open Printable Pass</span>
                      </button>
                      {result.recordType === "APPOINTMENT" &&
                        result.status === "BOOKED" && (
                          <button
                            type="button"
                            onClick={() => {
                              setCancelOpen((v) => !v);
                              setCancelError("");
                            }}
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:border-rose-300 hover:text-rose-700 cursor-pointer"
                          >
                            <XCircle size={14} />
                            <span>{cancelOpen ? "Close" : "Cancel Visit"}</span>
                          </button>
                        )}
                    </div>
                  </div>

                  {cancelNotice && (
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-medium text-emerald-800">
                      {cancelNotice}
                    </div>
                  )}

                  {cancelOpen &&
                    result.recordType === "APPOINTMENT" &&
                    result.status === "BOOKED" && (
                      <form
                        onSubmit={handleCancelAppointment}
                        className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 space-y-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-rose-900">
                            Verify Identity to Cancel Appointment &amp; Free Slot
                          </span>
                        </div>
                        {cancelError && (
                          <p className="rounded-lg bg-white border border-rose-200 px-3 py-2 text-rose-700 font-medium">
                            {cancelError}
                          </p>
                        )}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <input
                            type="text"
                            required
                            value={cancelVerify}
                            onChange={(e) => setCancelVerify(e.target.value)}
                            placeholder="Phone, email, or Kebele/Fayda ID used at booking *"
                            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#971A28] focus:outline-none"
                          />
                          <input
                            type="text"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="Reason for cancellation (optional)"
                            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#971A28] focus:outline-none"
                          />
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setCancelOpen(false)}
                            className="rounded-xl border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-50 cursor-pointer"
                          >
                            Keep Booking
                          </button>
                          <button
                            type="submit"
                            disabled={cancellingApt}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-1.5 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-50 cursor-pointer"
                          >
                            {cancellingApt && <Loader2 size={13} className="animate-spin" />}
                            <span>Confirm Cancellation</span>
                          </button>
                        </div>
                      </form>
                    )}

                  {result.recordType === "APPOINTMENT" && (
                    <>
                      {(result.status === "CANCELLED" || result.status === "NO_SHOW") && (
                        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
                          <strong>Appointment Notice:</strong>{" "}
                          {result.officerRemarks ||
                            "This appointment was marked as cancelled or missed. Please review any officer instructions below or book a new time window."}
                        </div>
                      )}

                      {result.citizenNotes && (
                        <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700">
                          <span className="font-bold text-[#141517] block mb-1">
                            Your Submitted Visit Details
                          </span>
                          <p className="whitespace-pre-line">{result.citizenNotes}</p>
                        </div>
                      )}

                      {result.officerRemarks &&
                        result.status !== "CANCELLED" &&
                        result.status !== "NO_SHOW" &&
                        (!result.responses ||
                          !result.responses.some(
                            (r) => r.response_text === result.officerRemarks
                          )) && (
                          <div className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700">
                            <span className="font-bold text-[#141517] block mb-1">
                              Officer Preparation Notice
                            </span>
                            {result.officerRemarks}
                          </div>
                        )}

                      <div className="space-y-3 pt-2 border-t border-stone-100">
                        <h3 className="text-sm font-extrabold text-[#141517]">
                          Official Administration Responses ({result.responses?.length || 0})
                        </h3>

                        {!result.responses || result.responses.length === 0 ? (
                          <div className="rounded-2xl border border-stone-200 bg-stone-50 p-5 text-xs text-stone-600">
                            Your appointment is registered with{" "}
                            <strong>{result.department}</strong>. Any room assignment,
                            required originals, or officer instructions will appear here once
                            reviewed.
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {result.responses.map((resp) => (
                              <div
                                key={resp.id}
                                className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <span className="font-bold text-emerald-900">
                                    Official Office Response (
                                    {resp.responder_role?.replace(/_/g, " ") || "Department Case Officer"})
                                  </span>
                                  <span className="text-stone-500">
                                    {formatEcDateTime(resp.created_at, apiLang)}
                                  </span>
                                </div>
                                <p className="text-sm leading-relaxed text-[#141517] whitespace-pre-line">
                                  {resp.response_text}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* Feedback Response Thread & SLA Info */}
              {result.recordType === "FEEDBACK" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600">
                    <span>
                      <strong>Category:</strong> {result.category || "General"}
                    </span>
                    {result.slaDueAt && (
                      <DualDateBadge
                        date={result.slaDueAt}
                        label="72h Response SLA Target"
                        compact
                      />
                    )}
                  </div>

                  <div className="space-y-3 pt-2 border-t border-stone-100">
                    <h3 className="text-sm font-extrabold text-[#141517]">
                      Official Administration Responses ({result.responses?.length || 0})
                    </h3>

                    {!result.responses || result.responses.length === 0 ? (
                      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-5 text-xs text-stone-600">
                        Your inquiry has been logged and assigned to{" "}
                        <strong>{result.department}</strong>. An official written
                        response will appear here once reviewed.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {result.responses.map((resp) => (
                          <div
                            key={resp.id}
                            className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                              <span className="font-bold text-emerald-900">
                                Official Office Response (
                                {resp.responder_role?.replace(/_/g, " ") || "Department Case Officer"})
                              </span>
                              <span className="text-stone-500">
                                {formatEcDateTime(resp.created_at, apiLang)}
                              </span>
                            </div>
                            <p className="text-sm leading-relaxed text-[#141517] whitespace-pre-line">
                              {resp.response_text}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Printable QR Pass Modal */}
        {qrOpen && result && (
          <QrConfirmationSlip
            slip={{
              referenceCode: result.referenceCode,
              appointmentCode: result.appointment?.confirmationCode,
              qrVerificationHash: result.qrVerificationHash,
              serviceTitle: result.title,
              applicantName: result.companyName || result.applicantName,
              officeName: result.department,
              appointmentDate: result.appointment?.date,
              timeSlot: result.appointment?.timeSlot,
              status: result.status,
            }}
            onClose={() => setQrOpen(false)}
          />
        )}
      </div>
    </PageTransition>
  );
}
