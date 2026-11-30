// client/src/pages/public/ProcurementPage.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Gavel,
  Search,
  Building2,
  MapPin,
  CalendarClock,
  Download,
  ArrowRight,
  ShieldCheck,
  Award,
  FileText,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  ChevronLeft,
  ChevronRight,
  Banknote,
  FileCheck2,
  Share2,
  Check,
} from "lucide-react";
import PageHero from "../../components/common/PageHero";
import {
  PageTransition,
  StaggerContainer,
  StaggerItem,
} from "../../components/common/MotionPrimitives";
import QrConfirmationSlip from "../../components/common/QrConfirmationSlip";
import { portalService, getUploadsUrl } from "../../services/portalService";
import { useLanguage } from "../../context/LanguageContext";
import { saveRecentTicket } from "../../utils/recentTickets";

const AWARD_FILTERS = [
  { id: "ALL", label: "All Tenders" },
  { id: "OPEN", label: "Open for Bidding" },
  { id: "EVALUATING", label: "Under Evaluation" },
  { id: "AWARDED", label: "Awarded" },
];

const VENDOR_CATEGORIES = [
  { value: "WORKS_CONSTRUCTION", label: "Civil Works & Construction" },
  { value: "GOODS_SUPPLY", label: "Goods, Equipment & Supply" },
  { value: "CONSULTANCY", label: "Consultancy & Engineering Services" },
  { value: "SERVICES", label: "Non-Consultancy Services" },
];

const STATUS_BADGE = {
  OPEN: "bg-emerald-50 text-emerald-800 border-emerald-200",
  EVALUATING: "bg-amber-50 text-amber-800 border-amber-200",
  AWARDED: "bg-indigo-50 text-indigo-800 border-indigo-200",
  CANCELLED: "bg-rose-50 text-rose-800 border-rose-200",
};

function getTenderCountdown(closingAt) {
  if (!closingAt) return { label: "Open", closed: false };
  const diff = new Date(closingAt).getTime() - Date.now();
  if (Number.isNaN(diff)) return { label: "Open", closed: false };
  if (diff <= 0) return { label: "Bidding Closed", closed: true };
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  if (days > 0) return { label: `Closes in ${days}d ${hours}h`, closed: false };
  return { label: `Closes in ${Math.max(1, hours)}h`, closed: false };
}

const INITIAL_BID_FORM = {
  companyName: "",
  tinNumber: "",
  tradeLicenseNo: "",
  vendorCategory: "WORKS_CONSTRUCTION",
  contactPerson: "",
  contactEmail: "",
  contactPhone: "",
  woredaId: "",
  proposedAmount: "",
  bidSecurityRef: "",
  deliveryTimeline: "",
  technicalSummary: "",
  acceptedDeclaration: false,
};

export default function ProcurementPage() {
  const { apiLang, t } = useLanguage();
  const [searchParams] = useSearchParams();
  const deepLinkBid = searchParams.get("bid") || "";

  const [tenders, setTenders] = useState([]);
  const [offices, setOffices] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters
  const [searchQuery, setSearchQuery] = useState("");
  const [awardFilter, setAwardFilter] = useState("ALL");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [includeClosed, setIncludeClosed] = useState(false);

  // Detail & Online Bid Wizard State
  const [selectedTender, setSelectedTender] = useState(null);
  const [bidTender, setBidTender] = useState(null);
  const [bidStep, setBidStep] = useState(1);
  const [form, setForm] = useState(INITIAL_BID_FORM);
  const [technicalFile, setTechnicalFile] = useState(null);
  const [financialFile, setFinancialFile] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState("");
  const [receiptSlip, setReceiptSlip] = useState(null);
  const [copiedSlug, setCopiedSlug] = useState("");

  const techInputRef = useRef(null);
  const finInputRef = useRef(null);

  const loadTenders = async (lang, closedFlag) => {
    setLoading(true);
    setError("");
    try {
      const [tenderRes, offRes, worRes] = await Promise.allSettled([
        portalService.getTenders({
          lang,
          includeClosed: closedFlag ? "true" : "false",
        }),
        portalService.getOffices(),
        portalService.getWoredas(),
      ]);
      const list =
        tenderRes.status === "fulfilled" && Array.isArray(tenderRes.value)
          ? tenderRes.value
          : [];
      setTenders(list);
      if (offRes.status === "fulfilled" && Array.isArray(offRes.value)) {
        setOffices(offRes.value);
      }
      if (worRes.status === "fulfilled" && Array.isArray(worRes.value)) {
        setWoredas(worRes.value);
      }
      if (tenderRes.status === "rejected") {
        setError("Unable to load official procurement tenders right now.");
      }

      if (deepLinkBid && list.length > 0) {
        const match = list.find(
          (item) =>
            String(item.slug) === deepLinkBid ||
            String(item.bid_reference) === deepLinkBid ||
            String(item.id) === deepLinkBid,
        );
        if (match) setSelectedTender(match);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTenders(apiLang, includeClosed);
  }, [apiLang, includeClosed]);

  const filteredTenders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tenders.filter((item) => {
      const statusVal = item.award_status || "OPEN";
      if (awardFilter !== "ALL" && statusVal !== awardFilter) return false;
      if (deptFilter !== "ALL" && String(item.department_id) !== deptFilter) {
        return false;
      }
      if (!q) return true;
      return (
        String(item.title || "").toLowerCase().includes(q) ||
        String(item.bid_reference || "").toLowerCase().includes(q) ||
        String(item.procurement_method || "").toLowerCase().includes(q) ||
        String(item.department_name || "").toLowerCase().includes(q) ||
        String(item.summary || "").toLowerCase().includes(q)
      );
    });
  }, [tenders, searchQuery, awardFilter, deptFilter]);

  const openTendersCount = useMemo(
    () => tenders.filter((tItem) => !tItem.is_closed && (tItem.award_status || "OPEN") === "OPEN").length,
    [tenders],
  );

  const totalProposalsCount = useMemo(
    () => tenders.reduce((acc, tItem) => acc + Number(tItem.bid_count || 0), 0),
    [tenders],
  );

  const startOnlineBid = (tender) => {
    setSelectedTender(null);
    setBidTender(tender);
    setBidStep(1);
    setForm(INITIAL_BID_FORM);
    setTechnicalFile(null);
    setFinancialFile(null);
    setModalError("");
    if (techInputRef.current) techInputRef.current.value = "";
    if (finInputRef.current) finInputRef.current.value = "";
  };

  const handleCopyTenderLink = (tender) => {
    const url = `${window.location.origin}/procurement?bid=${encodeURIComponent(
      tender.slug || tender.bid_reference || tender.id,
    )}`;
    navigator.clipboard?.writeText(url);
    setCopiedSlug(String(tender.id));
    setTimeout(() => setCopiedSlug(""), 2200);
  };

  const validateStepAndAdvance = (next) => {
    setModalError("");
    if (bidStep === 1 && next > 1) {
      if (
        !form.companyName.trim() ||
        !form.tinNumber.trim() ||
        !form.tradeLicenseNo.trim() ||
        !form.contactPerson.trim() ||
        !form.contactEmail.trim() ||
        !form.contactPhone.trim()
      ) {
        setModalError(
          "Company name, TIN number, trade license, contact person, email, and phone are required.",
        );
        return;
      }
      if (!/^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$/.test(form.contactEmail.trim())) {
        setModalError("Please enter a valid company contact email address.");
        return;
      }
    }
    if (bidStep === 2 && next > 2) {
      if (!form.proposedAmount.trim() || form.technicalSummary.trim().length < 20) {
        setModalError(
          "Please enter your proposed bid amount and a technical methodology summary (at least 20 characters).",
        );
        return;
      }
    }
    setBidStep(next);
  };

  const handleBidSubmit = async (e) => {
    e.preventDefault();
    if (!bidTender) return;
    setModalError("");

    if (!technicalFile) {
      setModalError("Please upload your Technical Proposal & Compliance Bundle (PDF or DOCX).");
      return;
    }
    if (!form.acceptedDeclaration) {
      setModalError("Please confirm the procurement integrity declaration before submitting.");
      return;
    }

    const fd = new FormData();
    fd.append("tenderId", String(bidTender.id));
    fd.append("companyName", form.companyName.trim());
    fd.append("tinNumber", form.tinNumber.trim());
    fd.append("tradeLicenseNo", form.tradeLicenseNo.trim());
    fd.append("vendorCategory", form.vendorCategory);
    fd.append("contactPerson", form.contactPerson.trim());
    fd.append("contactEmail", form.contactEmail.trim());
    fd.append("contactPhone", form.contactPhone.trim());
    if (form.woredaId) fd.append("woredaId", form.woredaId);
    fd.append("proposedAmount", form.proposedAmount.trim());
    if (form.bidSecurityRef.trim()) fd.append("bidSecurityRef", form.bidSecurityRef.trim());
    if (form.deliveryTimeline.trim()) fd.append("deliveryTimeline", form.deliveryTimeline.trim());
    fd.append("technicalSummary", form.technicalSummary.trim());
    fd.append("technicalProposal", technicalFile);
    if (financialFile) fd.append("financialDocs", financialFile);

    setSubmitting(true);
    try {
      const res = await portalService.submitBidProposal(fd);
      const data = res?.data || {};
      const serviceLabel = `${data.tenderTitle || bidTender.title} (${data.bidReference || bidTender.bid_reference || "TENDER"})`;
      const officeLabel = data.departmentName || bidTender.department_name || "Hadiya Zone Procurement";
      saveRecentTicket({
        referenceCode: data.referenceCode,
        recordType: "BID_SUBMISSION",
        title: serviceLabel,
        department: officeLabel,
      });
      setBidTender(null);
      setReceiptSlip({
        referenceCode: data.referenceCode,
        qrVerificationHash: data.qrVerificationHash,
        serviceTitle: serviceLabel,
        officeName: officeLabel,
        applicantName: data.companyName || form.companyName.trim(),
        status: "SUBMITTED",
      });
      loadTenders(apiLang, includeClosed);
    } catch (err) {
      setModalError(
        err?.response?.data?.message ||
          "Unable to register your online bid submission. Please verify your uploaded files and try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageTransition>
      <div className="min-h-screen bg-[#FAFAFA] text-[#141517]">
        <PageHero
          title={t("procurementHeroTitle", "E-Procurement & Public Tenders")}
          subtitle={t(
            "procurementHeroSub",
            "Browse official Hadiya Zone procurement bids, download tender documents, submit sealed proposals 100% online, and track bid evaluation with QR receipts.",
          )}
          backgroundImage="/images/hosaena-hero-plaza.jpg"
        />

        <section className="mx-auto max-w-[1240px] px-4 py-10 sm:px-6 space-y-8">
          {/* Telemetry Bar */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-[#971A28]">
                <Gavel size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Open Tenders
                </p>
                <p className="text-2xl font-black text-[#141517]">
                  {openTendersCount}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">
                <FileCheck2 size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Sealed Bids Filed
                </p>
                <p className="text-2xl font-black text-[#141517]">
                  {totalProposalsCount}
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs flex items-center gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <ShieldCheck size={22} />
              </div>
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Submission Mode
                </p>
                <p className="text-sm font-extrabold text-[#141517]">
                  100% Online Sealed Vault
                </p>
              </div>
            </div>

            <Link
              to="/track"
              className="group rounded-2xl border border-[#181B20] bg-[#181B20] p-5 text-white shadow-xs flex items-center justify-between gap-3 transition hover:bg-[#23272F]"
            >
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#E5A124]">
                  Already Submitted a Bid?
                </p>
                <p className="mt-0.5 text-sm font-extrabold">
                  Track Status (HZ-BID-...)
                </p>
              </div>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/10 text-[#E5A124] transition group-hover:translate-x-0.5">
                <ArrowRight size={17} />
              </span>
            </Link>
          </div>

          {/* Search & Multi-Facet Filter Bar */}
          <div className="rounded-3xl border border-stone-200 bg-white p-5 shadow-sm space-y-4">
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
              <div className="relative lg:col-span-6">
                <Search
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-stone-400"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search tender title, HZ-NCB reference, method, or procuring office..."
                  className="w-full rounded-2xl border border-stone-200 bg-[#FAF8F5] py-3 pl-11 pr-4 text-sm text-[#141517] focus:border-[#971A28] focus:bg-white focus:outline-none"
                />
              </div>

              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="Filter by procuring office"
                className="lg:col-span-4 rounded-2xl border border-stone-200 bg-[#FAF8F5] px-4 py-3 text-sm font-medium text-[#141517] focus:border-[#971A28] focus:bg-white focus:outline-none"
              >
                <option value="ALL">All Procuring Offices</option>
                {offices.map((o) => (
                  <option key={o.id} value={String(o.id)}>
                    {o.office_name}
                  </option>
                ))}
              </select>

              <label className="lg:col-span-2 flex items-center justify-center gap-2 rounded-2xl border border-stone-200 bg-stone-50 px-3 py-3 text-xs font-bold text-stone-700 cursor-pointer hover:bg-stone-100">
                <input
                  type="checkbox"
                  checked={includeClosed}
                  onChange={(e) => setIncludeClosed(e.target.checked)}
                  className="h-4 w-4 accent-[#971A28]"
                />
                <span>Show Closed</span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                {AWARD_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setAwardFilter(f.id);
                      if (f.id === "AWARDED" && !includeClosed) {
                        setIncludeClosed(true);
                      }
                    }}
                    className={`rounded-full px-4 py-1.5 text-xs font-bold transition cursor-pointer ${
                      awardFilter === f.id
                        ? "bg-[#181B20] text-[#E5A124]"
                        : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <span className="text-xs font-semibold text-stone-500">
                Showing {filteredTenders.length} tender notice
                {filteredTenders.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-700">
              <AlertCircle size={18} />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-72 animate-pulse rounded-3xl bg-stone-200" />
              ))}
            </div>
          ) : filteredTenders.length === 0 ? (
            <div className="rounded-3xl border border-stone-200 bg-white p-12 text-center space-y-3">
              <Gavel size={34} className="mx-auto text-stone-300" />
              <h3 className="text-lg font-bold text-[#141517]">
                No matching procurement tenders found
              </h3>
              <p className="text-sm text-stone-500 max-w-md mx-auto">
                Clear your search filters or turn on "Show Closed" to inspect past awarded tenders and evaluations.
              </p>
            </div>
          ) : (
            <StaggerContainer
              key={`${awardFilter}-${deptFilter}-${apiLang}`}
              className="grid grid-cols-1 gap-6 lg:grid-cols-2"
            >
              {filteredTenders.map((tender) => {
                const countdown = getTenderCountdown(tender.bid_closing_at || tender.expires_at);
                const statusVal = tender.award_status || "OPEN";
                const canBidOnline = statusVal === "OPEN" && !tender.is_closed && !countdown.closed;

                return (
                  <StaggerItem
                    key={tender.id}
                    className={`group flex flex-col justify-between rounded-3xl border bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
                      tender.is_featured
                        ? "border-amber-300 ring-1 ring-amber-200/70"
                        : "border-stone-200"
                    }`}
                  >
                    <div className="space-y-4">
                      {/* Header Badges */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-[#181B20] px-3 py-1 font-mono text-[11px] font-bold text-[#E5A124]">
                            {tender.bid_reference || `TENDER-${tender.id}`}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold uppercase ${
                              STATUS_BADGE[statusVal] ||
                              "bg-stone-100 text-stone-700 border-stone-200"
                            }`}
                          >
                            {statusVal}
                          </span>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-extrabold ${
                            canBidOnline
                              ? "bg-rose-50 text-[#971A28] border border-rose-200"
                              : "bg-stone-100 text-stone-600 border border-stone-200"
                          }`}
                        >
                          <CalendarClock size={12} />
                          <span>{countdown.label}</span>
                        </span>
                      </div>

                      {/* Title & Dept */}
                      <div>
                        <h3 className="text-xl font-black text-[#141517] leading-snug group-hover:text-[#971A28] transition">
                          {tender.title}
                        </h3>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-stone-600">
                          <span className="inline-flex items-center gap-1.5 font-semibold">
                            <Building2 size={14} className="text-[#971A28]" />
                            {tender.department_name || "Hadiya Zone Procurement Committee"}
                          </span>
                          {tender.woreda_name && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin size={14} className="text-[#CF8E16]" />
                              {tender.woreda_name}
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-stone-600 line-clamp-3">
                        {tender.summary || tender.body}
                      </p>

                      {/* Key Tender Metadata Grid */}
                      <div className="grid grid-cols-1 gap-2 rounded-2xl border border-stone-100 bg-[#FAF8F5] p-3.5 text-xs sm:grid-cols-2">
                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Procurement Method
                          </span>
                          <span className="font-semibold text-[#141517]">
                            {tender.procurement_method || "National Competitive Bidding"}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px] font-bold uppercase tracking-wider text-stone-400">
                            Estimated Contract Value
                          </span>
                          <span className="inline-flex items-center gap-1 font-bold text-emerald-900">
                            <Banknote size={13} className="text-emerald-700" />
                            {tender.estimated_budget || "Per Tender Schedule"}
                          </span>
                        </div>
                        {tender.bid_closing_at && (
                          <div className="sm:col-span-2 border-t border-stone-200/70 pt-2 mt-0.5 flex flex-wrap items-center justify-between gap-2">
                            <span className="text-stone-500">
                              <strong>Closing Deadline:</strong>{" "}
                              {new Date(tender.bid_closing_at).toLocaleString()}
                            </span>
                            <span className="font-semibold text-stone-600">
                              {tender.bid_count || 0} Bid{Number(tender.bid_count || 0) === 1 ? "" : "s"} Filed
                            </span>
                          </div>
                        )}
                      </div>

                      {tender.awardee_name && (
                        <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-bold text-emerald-900">
                          <Award size={15} className="shrink-0 text-emerald-700" />
                          <span>Awarded Contractor / Supplier: {tender.awardee_name}</span>
                        </div>
                      )}
                    </div>

                    {/* Footer Actions */}
                    <div className="mt-6 flex flex-wrap items-center justify-between gap-2.5 border-t border-stone-100 pt-4">
                      <div className="flex flex-wrap items-center gap-2">
                        {tender.attachment_url && (
                          <a
                            href={getUploadsUrl(tender.attachment_url)}
                            target="_blank"
                            rel="noreferrer"
                            download
                            className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-[#141517] hover:bg-stone-50 transition"
                          >
                            <Download size={13} className="text-[#971A28]" />
                            <span>Tender PDF</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => handleCopyTenderLink(tender)}
                          className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-100 cursor-pointer"
                          title="Copy tender link"
                        >
                          {copiedSlug === String(tender.id) ? (
                            <>
                              <Check size={13} className="text-emerald-600" />
                              <span className="text-emerald-700">Copied</span>
                            </>
                          ) : (
                            <>
                              <Share2 size={13} />
                              <span>Share</span>
                            </>
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTender(tender)}
                          className="rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-xs font-bold text-[#141517] transition hover:bg-stone-50 cursor-pointer"
                        >
                          View Scope
                        </button>
                        {canBidOnline ? (
                          <button
                            type="button"
                            onClick={() => startOnlineBid(tender)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#7E1420] cursor-pointer"
                          >
                            <span>Submit Bid Online</span>
                            <ArrowRight size={14} />
                          </button>
                        ) : (
                          <span className="rounded-xl bg-stone-200 px-3.5 py-2 text-xs font-bold text-stone-600">
                            {statusVal === "AWARDED" ? "Awarded" : "Closed"}
                          </span>
                        )}
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          )}
        </section>

        {/* Full Tender Scope Detail Modal */}
        {selectedTender && (
          <div
            onClick={() => setSelectedTender(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 bg-[#181B20] px-6 py-5 text-white">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#E5A124] px-2.5 py-0.5 font-mono text-[11px] font-black text-[#141517]">
                      {selectedTender.bid_reference || `TENDER-${selectedTender.id}`}
                    </span>
                    <span className="text-xs font-bold text-stone-300">
                      {selectedTender.award_status || "OPEN"}
                    </span>
                  </div>
                  <h2 className="mt-2 text-xl font-black text-white sm:text-2xl">
                    {selectedTender.title}
                  </h2>
                  <p className="mt-1 text-xs text-stone-300">
                    {selectedTender.department_name || "Hadiya Zone Administration"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTender(null)}
                  className="rounded-xl p-1.5 text-stone-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  aria-label="Close tender details"
                >
                  <X size={20} />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm text-stone-700">
                <div className="grid grid-cols-1 gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 sm:grid-cols-3 text-xs">
                  <div>
                    <span className="block font-bold uppercase text-stone-400">
                      Estimated Budget
                    </span>
                    <span className="font-bold text-emerald-900">
                      {selectedTender.estimated_budget || "Per Schedule"}
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold uppercase text-stone-400">
                      Method
                    </span>
                    <span className="font-bold text-[#141517]">
                      {selectedTender.procurement_method || "NCB"}
                    </span>
                  </div>
                  <div>
                    <span className="block font-bold uppercase text-stone-400">
                      Bid Closing Date
                    </span>
                    <span className="font-bold text-[#971A28]">
                      {selectedTender.bid_closing_at
                        ? new Date(selectedTender.bid_closing_at).toLocaleString()
                        : "See Tender Document"}
                    </span>
                  </div>
                </div>

                {selectedTender.summary && (
                  <div className="border-l-4 border-[#971A28] pl-4 py-1">
                    <p className="font-semibold text-[#141517] leading-relaxed">
                      {selectedTender.summary}
                    </p>
                  </div>
                )}

                <div className="space-y-3 leading-relaxed whitespace-pre-line">
                  {selectedTender.body}
                </div>

                {selectedTender.attachment_url && (
                  <a
                    href={getUploadsUrl(selectedTender.attachment_url)}
                    target="_blank"
                    rel="noreferrer"
                    download
                    className="inline-flex items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-[#141517] hover:bg-stone-50"
                  >
                    <Download size={14} className="text-[#971A28]" />
                    <span>Download Official Bidding Document (PDF)</span>
                  </a>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-6 py-4">
                <button
                  type="button"
                  onClick={() => setSelectedTender(null)}
                  className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                >
                  Close
                </button>
                {(selectedTender.award_status || "OPEN") === "OPEN" &&
                  !selectedTender.is_closed && (
                    <button
                      type="button"
                      onClick={() => startOnlineBid(selectedTender)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#971A28] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#7E1420] cursor-pointer"
                    >
                      <span>Start Online Bid Submission</span>
                      <ArrowRight size={15} />
                    </button>
                  )}
              </div>
            </div>
          </div>
        )}

        {/* 3-Step Guided Online Bid Submission Modal */}
        {bidTender && (
          <div
            onClick={() => !submitting && setBidTender(null)}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-2xl"
            >
              <div className="bg-[#181B20] px-6 py-5 text-white">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#E5A124]">
                      Online Sealed Bid Submission •{" "}
                      {bidTender.bid_reference || `TENDER-${bidTender.id}`}
                    </span>
                    <h2 className="mt-1 text-lg font-extrabold text-white">
                      {bidTender.title}
                    </h2>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setBidTender(null)}
                    className="rounded-xl p-1.5 text-stone-400 hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <X size={20} />
                  </button>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 text-[11px] font-bold">
                  {[
                    { num: 1, label: "1. Vendor Profile" },
                    { num: 2, label: "2. Financial & Offer" },
                    { num: 3, label: "3. Upload & Seal" },
                  ].map((s) => (
                    <button
                      key={s.num}
                      type="button"
                      onClick={() => {
                        if (s.num < bidStep) setBidStep(s.num);
                      }}
                      className={`rounded-xl py-2 px-2 text-center transition ${
                        bidStep === s.num
                          ? "bg-[#971A28] text-white"
                          : bidStep > s.num
                            ? "bg-emerald-500/20 text-emerald-300 cursor-pointer"
                            : "bg-white/5 text-stone-400"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleBidSubmit} className="flex flex-1 flex-col overflow-hidden">
                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                  {modalError && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
                      <AlertCircle size={16} className="mt-0.5 shrink-0" />
                      <span>{modalError}</span>
                    </div>
                  )}

                  {bidStep === 1 && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Registered Company / Contractor Legal Name{" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.companyName}
                          onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                          placeholder="e.g., Hadiya Highland Civil Works PLC"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Tax Identification Number (TIN){" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.tinNumber}
                          onChange={(e) => setForm({ ...form, tinNumber: e.target.value })}
                          placeholder="e.g., 0048291045"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Renewed Trade License No.{" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.tradeLicenseNo}
                          onChange={(e) => setForm({ ...form, tradeLicenseNo: e.target.value })}
                          placeholder="e.g., HZ-TL-2026-8841"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Vendor Sector Category
                        </label>
                        <select
                          value={form.vendorCategory}
                          onChange={(e) => setForm({ ...form, vendorCategory: e.target.value })}
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        >
                          {VENDOR_CATEGORIES.map((c) => (
                            <option key={c.value} value={c.value}>
                              {c.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Authorized Representative{" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.contactPerson}
                          onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
                          placeholder="Full name of authorized signatory"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Official Company Email{" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="email"
                          required
                          value={form.contactEmail}
                          onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                          placeholder="tenders@company.com"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Contact Mobile Phone <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="tel"
                          required
                          value={form.contactPhone}
                          onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                          placeholder="+251 91 ..."
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Company Headquarters Woreda / City (Optional)
                        </label>
                        <select
                          value={form.woredaId}
                          onChange={(e) => setForm({ ...form, woredaId: e.target.value })}
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        >
                          <option value="">Outside Hadiya Zone / Addis Ababa / Regional</option>
                          {woredas.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  )}

                  {bidStep === 2 && (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Total Bid Offer Amount (incl. VAT){" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          value={form.proposedAmount}
                          onChange={(e) => setForm({ ...form, proposedAmount: e.target.value })}
                          placeholder="e.g., ETB 17,420,000.00"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Bid Security / CPO Reference No.
                        </label>
                        <input
                          type="text"
                          value={form.bidSecurityRef}
                          onChange={(e) => setForm({ ...form, bidSecurityRef: e.target.value })}
                          placeholder="e.g., CBE-CPO-0092184"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Proposed Delivery / Completion Timeline
                        </label>
                        <input
                          type="text"
                          value={form.deliveryTimeline}
                          onChange={(e) => setForm({ ...form, deliveryTimeline: e.target.value })}
                          placeholder="e.g., 120 Calendar Days from Contract Signing"
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <label className="block text-xs font-bold text-stone-700 mb-1">
                          Executive Technical &amp; Compliance Summary{" "}
                          <span className="text-[#971A28]">*</span>
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={form.technicalSummary}
                          onChange={(e) =>
                            setForm({ ...form, technicalSummary: e.target.value })
                          }
                          placeholder="Summarize your firm's relevant past performance, key equipment/staff, quality assurance plan, and compliance with tender specifications (min. 20 characters)..."
                          className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#971A28] focus:outline-none"
                        />
                      </div>
                    </div>
                  )}

                  {bidStep === 3 && (
                    <div className="space-y-4">
                      {/* Review Summary */}
                      <div className="rounded-2xl border border-stone-200 bg-stone-50 p-4 text-xs space-y-1.5">
                        <p className="font-extrabold uppercase tracking-wider text-stone-500">
                          Bid Submission Summary
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-stone-700">
                          <span><strong>Company:</strong> {form.companyName}</span>
                          <span><strong>TIN:</strong> {form.tinNumber}</span>
                          <span><strong>Bid Offer:</strong> {form.proposedAmount}</span>
                          <span><strong>Contact:</strong> {form.contactPhone}</span>
                        </div>
                      </div>

                      {/* Technical Proposal Upload */}
                      <div className="rounded-2xl border-2 border-dashed border-stone-300 bg-[#FAF8F5] p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-[#971A28]">
                              <FileText size={20} />
                            </span>
                            <div>
                              <p className="text-sm font-bold text-[#141517]">
                                Technical Proposal &amp; Eligibility Bundle{" "}
                                <span className="text-[#971A28]">*</span>
                              </p>
                              <p className="text-xs text-stone-500">
                                Signed PDF or DOCX up to 10 MB (include Trade License &amp; Tax Clearance)
                              </p>
                            </div>
                          </div>
                          <label className="inline-flex items-center gap-1.5 rounded-xl bg-[#181B20] px-4 py-2 text-xs font-bold text-[#E5A124] hover:bg-black cursor-pointer">
                            <Upload size={14} />
                            <span>{technicalFile ? "Replace File" : "Upload Proposal"}</span>
                            <input
                              ref={techInputRef}
                              type="file"
                              accept=".pdf,.docx"
                              className="hidden"
                              onChange={(e) => setTechnicalFile(e.target.files?.[0] || null)}
                            />
                          </label>
                        </div>
                        {technicalFile && (
                          <div className="mt-3 flex items-center justify-between rounded-xl bg-white px-3.5 py-2 text-xs border border-emerald-200">
                            <span className="font-semibold text-emerald-800 truncate">
                              {technicalFile.name} ({Math.max(1, Math.round(technicalFile.size / 1024))} KB)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setTechnicalFile(null);
                                if (techInputRef.current) techInputRef.current.value = "";
                              }}
                              className="text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Financial / BoQ Optional Upload */}
                      <div className="rounded-2xl border border-stone-200 bg-white p-5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                              <Banknote size={20} />
                            </span>
                            <div>
                              <p className="text-sm font-bold text-[#141517]">
                                Financial BoQ &amp; CPO Scan (Optional / Recommended)
                              </p>
                              <p className="text-xs text-stone-500">
                                PDF, XLSX, DOCX, or JPG/PNG scan up to 10 MB
                              </p>
                            </div>
                          </div>
                          <label className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-bold text-[#141517] hover:bg-stone-50 cursor-pointer">
                            <Upload size={14} />
                            <span>{financialFile ? "Replace File" : "Attach BoQ / CPO"}</span>
                            <input
                              ref={finInputRef}
                              type="file"
                              accept=".pdf,.xlsx,.docx,.jpg,.jpeg,.png,.webp"
                              className="hidden"
                              onChange={(e) => setFinancialFile(e.target.files?.[0] || null)}
                            />
                          </label>
                        </div>
                        {financialFile && (
                          <div className="mt-3 flex items-center justify-between rounded-xl bg-stone-50 px-3.5 py-2 text-xs border border-stone-200">
                            <span className="font-semibold text-stone-800 truncate">
                              {financialFile.name} ({Math.max(1, Math.round(financialFile.size / 1024))} KB)
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setFinancialFile(null);
                                if (finInputRef.current) finInputRef.current.value = "";
                              }}
                              className="text-stone-400 hover:text-rose-600 cursor-pointer"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}
                      </div>

                      <label className="flex items-start gap-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4 text-xs text-stone-700 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={form.acceptedDeclaration}
                          onChange={(e) =>
                            setForm({ ...form, acceptedDeclaration: e.target.checked })
                          }
                          className="mt-0.5 h-4 w-4 accent-[#971A28]"
                        />
                        <span>
                          We certify that this sealed online bid is submitted independently without collusion and that all license, TIN, and financial figures are authentic under Ethiopian Public Procurement regulations.
                        </span>
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-stone-200 bg-stone-50 px-6 py-4">
                  {bidStep > 1 ? (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => validateStepAndAdvance(bidStep - 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      <ChevronLeft size={15} />
                      <span>Back</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => setBidTender(null)}
                      className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      Cancel
                    </button>
                  )}

                  {bidStep < 3 ? (
                    <button
                      type="button"
                      onClick={() => validateStepAndAdvance(bidStep + 1)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#181B20] px-5 py-2.5 text-xs font-bold text-[#E5A124] hover:bg-black cursor-pointer"
                    >
                      <span>Continue</span>
                      <ChevronRight size={15} />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#971A28] px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-[#7E1420] disabled:opacity-60 cursor-pointer"
                    >
                      {submitting && <Loader2 size={15} className="animate-spin" />}
                      <span>{submitting ? "Sealing & Submitting..." : "Submit Sealed Online Bid"}</span>
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}

        {receiptSlip && (
          <QrConfirmationSlip slip={receiptSlip} onClose={() => setReceiptSlip(null)} />
        )}
      </div>
    </PageTransition>
  );
}
