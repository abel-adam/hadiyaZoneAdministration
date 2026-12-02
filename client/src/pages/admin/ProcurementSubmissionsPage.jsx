import React, { useState, useEffect, useCallback } from "react";
import {
  Gavel,
  Search,
  Loader2,
  Download,
  Printer,
  X,
  CheckCircle2,
  AlertCircle,
  Banknote,
  FileText,
  Lock,
  Unlock,
  MessageSquare,
} from "lucide-react";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { exportToCsv, printExecutiveLetterheadSummary } from "../../utils/exportReport";
import DualDateBadge from "../../components/common/DualDateBadge";

const BID_STATUSES = [
  "SUBMITTED",
  "UNDER_EVALUATION",
  "TECHNICAL_QUALIFIED",
  "SHORTLISTED",
  "AWARDED",
  "NOT_SELECTED",
  "DISQUALIFIED",
];

const BID_TRANSITIONS = {
  SUBMITTED: ["SUBMITTED", "UNDER_EVALUATION", "TECHNICAL_QUALIFIED", "DISQUALIFIED"],
  UNDER_EVALUATION: ["UNDER_EVALUATION", "TECHNICAL_QUALIFIED", "SHORTLISTED", "DISQUALIFIED", "NOT_SELECTED"],
  TECHNICAL_QUALIFIED: ["TECHNICAL_QUALIFIED", "SHORTLISTED", "AWARDED", "NOT_SELECTED", "DISQUALIFIED"],
  SHORTLISTED: ["SHORTLISTED", "AWARDED", "NOT_SELECTED", "DISQUALIFIED"],
  AWARDED: ["AWARDED"],
  NOT_SELECTED: ["NOT_SELECTED"],
  DISQUALIFIED: ["DISQUALIFIED"],
};

const STATUS_BADGE = {
  SUBMITTED: "bg-sky-100 text-sky-800",
  UNDER_EVALUATION: "bg-amber-100 text-amber-800",
  TECHNICAL_QUALIFIED: "bg-indigo-100 text-indigo-800",
  SHORTLISTED: "bg-purple-100 text-purple-800",
  AWARDED: "bg-emerald-200 text-emerald-900",
  NOT_SELECTED: "bg-stone-200 text-stone-700",
  DISQUALIFIED: "bg-rose-100 text-rose-800",
};

export default function ProcurementSubmissionsPage() {
  useAuth();

  const [submissions, setSubmissions] = useState([]);
  const [tendersList, setTendersList] = useState([]);
  const [clarifications, setClarifications] = useState([]);
  const [clarSearch, setClarSearch] = useState("");
  const [clarPage, setClarPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [tenderFilter, setTenderFilter] = useState("ALL");
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 15;
  const CLAR_PAGE_SIZE = 8;
  const [feedback, setFeedback] = useState(null);

  const [selectedBid, setSelectedBid] = useState(null);
  const [nextStatus, setNextStatus] = useState("UNDER_EVALUATION");
  const [evaluatorRemarks, setEvaluatorRemarks] = useState("");
  const [syncTenderAward, setSyncTenderAward] = useState(true);
  const [saving, setSaving] = useState(false);
  const [openingTenderId, setOpeningTenderId] = useState("");
  const [answerDrafts, setAnswerDrafts] = useState({});
  const [savingAnswerId, setSavingAnswerId] = useState("");
  const [modalError, setModalError] = useState("");
  const [downloadingKey, setDownloadingKey] = useState("");

  const loadSubmissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await portalApi.getAdminBidSubmissions({ limit: 200 });
      setSubmissions(res.data?.data || []);
      setTendersList(res.data?.tenders || []);
      setClarifications(res.data?.clarifications || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load online bid submissions.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSubmissions();
  }, [loadSubmissions]);

  const handleOpenTenderBids = async (tenderId) => {
    if (!tenderId) return;
    setOpeningTenderId(String(tenderId));
    setFeedback(null);
    try {
      const res = await portalApi.openTenderBids(tenderId);
      setFeedback({
        type: "success",
        text: res.data?.message || "Sealed financial bids unsealed cleanly.",
      });
      await loadSubmissions();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Cannot open sealed bids prior to closing time.",
      });
    } finally {
      setOpeningTenderId("");
    }
  };

  const handlePublishClarification = async (clarificationId) => {
    const answer = (answerDrafts[clarificationId] || "").trim();
    if (!answer) return;
    setSavingAnswerId(String(clarificationId));
    try {
      await portalApi.answerTenderClarification(clarificationId, {
        answerText: answer,
        isPublished: true,
      });
      setAnswerDrafts((prev) => ({ ...prev, [clarificationId]: "" }));
      setFeedback({ type: "success", text: "Official tender clarification published cleanly." });
      await loadSubmissions();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to publish clarification response.",
      });
    } finally {
      setSavingAnswerId("");
    }
  };

  const openEvaluationModal = (bid) => {
    setSelectedBid(bid);
    setNextStatus(bid.status || "UNDER_EVALUATION");
    setEvaluatorRemarks(bid.evaluator_remarks || "");
    setSyncTenderAward(true);
    setModalError("");
  };

  const handleSaveDecision = async (e) => {
    e.preventDefault();
    if (!selectedBid) return;
    setSaving(true);
    setModalError("");
    try {
      await portalApi.updateBidSubmissionStatus(selectedBid.id, {
        status: nextStatus,
        evaluatorRemarks: evaluatorRemarks.trim() || null,
        syncTenderAward,
      });
      setSelectedBid(null);
      setFeedback({
        type: "success",
        text: `Updated bid ${selectedBid.reference_code} (${selectedBid.company_name}) to ${nextStatus.replace(/_/g, " ")}.`,
      });
      await loadSubmissions();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to update bid evaluation.");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadFile = async (bid, kind) => {
    const key = `${bid.id}-${kind}`;
    setDownloadingKey(key);
    try {
      const res = await portalApi.downloadBidAttachment(bid.id, kind);
      const originalName =
        kind === "technical" ? bid.technical_original_name : bid.financial_original_name;
      const mimeType =
        kind === "technical" ? bid.technical_mime_type : bid.financial_mime_type;
      const blob = new Blob([res.data], {
        type: mimeType || "application/octet-stream",
      });
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = blobUrl;
      a.download = originalName || `${bid.reference_code}-${kind}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to download tender file.");
    } finally {
      setDownloadingKey("");
    }
  };

  const tenderMap = new Map();
  tendersList.forEach((t) => {
    tenderMap.set(String(t.id), {
      id: String(t.id),
      label: t.bid_reference ? `${t.bid_reference} — ${t.title}` : t.title,
      isSealed: Boolean(t.is_financial_sealed),
      closingAt: t.bid_closing_at,
    });
  });
  submissions
    .filter((b) => b.announcement_content_id)
    .forEach((b) => {
      const key = String(b.announcement_content_id);
      if (!tenderMap.has(key)) {
        tenderMap.set(key, {
          id: key,
          label: b.bid_reference ? `${b.bid_reference} — ${b.tender_title}` : b.tender_title,
          isSealed: Boolean(b.is_financial_sealed),
          closingAt: b.bid_closing_at,
        });
      }
    });
  const tenderOptions = Array.from(tenderMap.values());

  const selectedTenderObj = tenderOptions.find((t) => t.id === tenderFilter);

  const filteredClarifications = clarifications.filter((cl) => {
    if (!clarSearch.trim()) return true;
    const q = clarSearch.toLowerCase();
    return (
      cl.company_name?.toLowerCase().includes(q) ||
      cl.bid_reference?.toLowerCase().includes(q) ||
      cl.tender_title?.toLowerCase().includes(q) ||
      cl.question_text?.toLowerCase().includes(q) ||
      cl.answer_text?.toLowerCase().includes(q)
    );
  });
  const clarTotalPages = Math.max(1, Math.ceil(filteredClarifications.length / CLAR_PAGE_SIZE));
  const safeClarPage = Math.min(clarPage, clarTotalPages);
  const paginatedClarifications = filteredClarifications.slice(
    (safeClarPage - 1) * CLAR_PAGE_SIZE,
    safeClarPage * CLAR_PAGE_SIZE,
  );

  const filtered = submissions.filter((b) => {
    if (statusFilter !== "ALL" && b.status !== statusFilter) return false;
    if (tenderFilter !== "ALL" && String(b.announcement_content_id) !== tenderFilter) return false;
    const text = `${b.reference_code || ""} ${b.company_name || ""} ${b.tin_number || ""} ${b.tender_title || ""} ${b.bid_reference || ""}`.toLowerCase();
    return !search.trim() || text.includes(search.toLowerCase());
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedBids = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleExportRegister = () => {
    exportToCsv(
      "hadiya-procurement-bid-register.csv",
      [
        { label: "Bid Reference", key: "reference_code" },
        { label: "Tender Ref", key: "bid_reference" },
        { label: "Tender Title", key: "tender_title" },
        { label: "Department", key: "department_name" },
        { label: "Company Name", key: "company_name" },
        { label: "TIN Number", key: "tin_number" },
        { label: "Trade License No", key: "trade_license_no" },
        { label: "Trade License Expiry", key: "trade_license_expiry" },
        { label: "Tax Clearance Ref", key: "tax_clearance_ref" },
        { label: "Contact Person", key: "contact_person" },
        { label: "Phone", key: "contact_phone" },
        { label: "Proposed Amount", key: "proposed_amount" },
        { label: "CPO Reference", key: "bid_security_ref" },
        { label: "Committee Status", key: "status" },
        { label: "Submitted At", key: "submitted_at" },
      ],
      filtered
    );
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          Online Bid Submissions ({submissions.length})
        </h1>
        <span className="text-xs font-medium text-stone-500">
          {tenderOptions.length} Published Procurement Tender{tenderOptions.length === 1 ? "" : "s"}
        </span>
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
                  setPage(1);
                }}
                placeholder="Search HZ-BID code, company, TIN, or tender..."
                className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {tenderOptions.length > 0 && (
                <select
                  value={tenderFilter}
                  onChange={(e) => {
                    setTenderFilter(e.target.value);
                    setPage(1);
                  }}
                  className="max-w-xs rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs font-semibold text-gray-700"
                >
                  <option value="ALL">All Tenders ({tenderOptions.length})</option>
                  {tenderOptions.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label}
                    </option>
                  ))}
                </select>
              )}

              {selectedTenderObj?.isSealed && (
                <button
                  type="button"
                  disabled={openingTenderId === selectedTenderObj.id}
                  onClick={() => handleOpenTenderBids(selectedTenderObj.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50 cursor-pointer"
                >
                  {openingTenderId === selectedTenderObj.id ? (
                    <Loader2 size={14} className="animate-spin" />
                  ) : (
                    <Unlock size={14} />
                  )}
                  <span>Formally Open Sealed Bids</span>
                </button>
              )}

              <button
                type="button"
                onClick={handleExportRegister}
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-[#141517] hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
              >
                <Download size={14} className="text-emerald-700" />
                <span>Export Register CSV</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  printExecutiveLetterheadSummary({
                    title: "e-GP Procurement Bid Register",
                    subtitle: "Department Procurement Evaluation Committee Summary",
                    columns: [
                      { label: "Bid Code", key: "reference_code" },
                      { label: "Tender Ref", key: "bid_reference" },
                      { label: "Company", key: "company_name" },
                      { label: "TIN", key: "tin_number" },
                      { label: "Proposed Amount", key: "proposed_amount" },
                      { label: "Status", key: "status" },
                    ],
                    rows: filtered,
                  })
                }
                disabled={filtered.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs font-bold text-[#141517] hover:bg-stone-100 disabled:opacity-40 cursor-pointer"
              >
                <Printer size={14} className="text-[#971A28]" />
                <span>Print Letterhead</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {["ALL", ...BID_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => {
                  setStatusFilter(st);
                  setPage(1);
                }}
                className={`px-2.5 py-1.5 rounded-lg text-[10px] font-bold transition cursor-pointer ${
                  statusFilter === st
                    ? "bg-[#0F1117] text-white border-l-2 border-red-600"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {st.replace(/_/g, " ")}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs">Loading sealed vendor bids...</span>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center px-4 text-xs text-stone-500">
            No online procurement bid submissions matched your filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                  <th className="py-3.5 px-4">Bid Code</th>
                  <th className="py-3.5 px-4">Company &amp; TIN</th>
                  <th className="py-3.5 px-4">Tender</th>
                  <th className="py-3.5 px-4">Offer Envelope</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Evaluate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {paginatedBids.map((bid) => (
                  <tr key={bid.id} className="hover:bg-stone-50/70 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-[#971A28] whitespace-nowrap">
                      {bid.reference_code}
                    </td>
                    <td className="py-3.5 px-4">
                      <p className="font-bold text-stone-900">{bid.company_name}</p>
                      <p className="text-[11px] text-stone-500">
                        TIN: {bid.tin_number} • {bid.contact_phone}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 max-w-xs">
                      <p className="font-semibold text-stone-800 line-clamp-1">
                        {bid.tender_title}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {bid.bid_reference || "Procurement Notice"} • {bid.department_name || "Zone"}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {bid.is_financial_sealed ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-extrabold text-amber-900">
                          <Lock size={11} /> Sealed Until Opening
                        </span>
                      ) : (
                        <span className="font-bold text-emerald-900">
                          {bid.proposed_amount}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                          STATUS_BADGE[bid.status] || "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {String(bid.status || "SUBMITTED").replace(/_/g, " ")}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {bid.is_financial_sealed && (
                          <button
                            type="button"
                            disabled={openingTenderId === String(bid.announcement_content_id)}
                            onClick={() => handleOpenTenderBids(bid.announcement_content_id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 text-[10px] font-bold text-white hover:bg-amber-700 cursor-pointer disabled:opacity-50"
                            title="Open sealed bids after official closing time"
                          >
                            <Unlock size={11} /> Open
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openEvaluationModal(bid)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-[#181B20] px-3 py-1.5 text-[11px] font-bold text-[#E5A124] hover:bg-black cursor-pointer"
                        >
                          Review &amp; Score
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {!loading && totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-gray-100 bg-gray-50 px-5 py-3 text-xs font-semibold text-gray-600">
            <span>
              Page {safePage} of {totalPages} ({filtered.length} sealed bids)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {clarifications.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm p-5 space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <div>
              <h2 className="text-sm font-bold text-stone-900 inline-flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#971A28]" />
                <span>
                  Tender Clarification Requests &amp; Corrigenda ({filteredClarifications.length})
                </span>
              </h2>
              <p className="text-[11px] font-semibold text-stone-500 mt-0.5">
                Published answers appear publicly on the Procurement Portal
              </p>
            </div>
            <div className="relative w-full md:w-72">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={clarSearch}
                onChange={(e) => {
                  setClarSearch(e.target.value);
                  setClarPage(1);
                }}
                placeholder="Filter clarifications by tender or company..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
              />
            </div>
          </div>
          {paginatedClarifications.length === 0 ? (
            <p className="py-6 text-center text-xs text-stone-500">
              No clarification requests matched your search.
            </p>
          ) : (
            <div className="space-y-3">
              {paginatedClarifications.map((cl) => (
              <div
                key={cl.id}
                className="rounded-xl border border-stone-200 bg-stone-50/60 p-4 text-xs space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-stone-900">
                    <span>{cl.company_name}</span>
                    {cl.bid_reference && (
                      <span className="ml-2 font-mono text-[11px] text-[#971A28]">
                        {cl.bid_reference}
                      </span>
                    )}
                    <span className="ml-2 font-normal text-stone-500">{cl.tender_title}</span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                      cl.is_published
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-amber-100 text-amber-800"
                    }`}
                  >
                    {cl.is_published ? "Published" : "Awaiting Response"}
                  </span>
                </div>
                <p className="text-stone-700 leading-relaxed">{cl.question_text}</p>
                {cl.answer_text ? (
                  <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-2.5 text-emerald-950">
                    <span className="font-bold block text-[11px] text-emerald-800 mb-0.5">
                      Official Answer:
                    </span>
                    <p>{cl.answer_text}</p>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={answerDrafts[cl.id] || ""}
                      onChange={(e) =>
                        setAnswerDrafts((prev) => ({ ...prev, [cl.id]: e.target.value }))
                      }
                      placeholder="Type official clarification response for all bidders..."
                      className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-2 text-xs focus:border-[#971A28] focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={
                        savingAnswerId === String(cl.id) ||
                        !(answerDrafts[cl.id] || "").trim()
                      }
                      onClick={() => handlePublishClarification(cl.id)}
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#971A28] px-4 py-2 font-bold text-white hover:bg-[#7E1420] disabled:opacity-50 cursor-pointer"
                    >
                      {savingAnswerId === String(cl.id) && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>Publish Official Answer</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
            </div>
          )}
          {clarTotalPages > 1 && (
            <div className="flex items-center justify-between border-t border-gray-100 pt-3 text-xs font-semibold text-gray-600">
              <span>
                Page {safeClarPage} of {clarTotalPages} ({filteredClarifications.length} requests)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={safeClarPage <= 1}
                  onClick={() => setClarPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={safeClarPage >= clarTotalPages}
                  onClick={() => setClarPage((p) => Math.min(clarTotalPages, p + 1))}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1 font-bold disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {selectedBid && (
        <div
          onClick={() => !saving && setSelectedBid(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl bg-white shadow-2xl border border-stone-200"
          >
            <div className="border-b border-stone-200 bg-white px-6 py-4 flex items-start justify-between gap-3">
              <div>
                <span className="font-mono text-[11px] font-bold text-[#971A28]">
                  {selectedBid.reference_code} • TIN {selectedBid.tin_number}
                </span>
                <h3 className="text-lg font-bold text-stone-900">{selectedBid.company_name}</h3>
                <p className="text-xs text-stone-500 mt-0.5">{selectedBid.tender_title}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBid(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveDecision} className="flex-1 overflow-y-auto p-6 space-y-4 text-xs">
              {modalError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {selectedBid.is_financial_sealed && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-semibold flex items-start gap-2.5">
                  <Lock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                  <div>
                    <p className="font-bold">Financial Envelope Sealed (e-GP Security Lock)</p>
                    <p className="text-[11px] text-amber-800 mt-0.5">
                      Financial offer amounts and BoQ downloads remain locked on the server until closing passes and a committee officer clicks &quot;Formally Open Sealed Bids&quot;.
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl bg-stone-50 border border-stone-200 p-4">
                <div>
                  <span className="text-stone-400 font-bold uppercase block">Representative</span>
                  <span className="font-bold text-stone-900">
                    {selectedBid.contact_person} ({selectedBid.contact_phone})
                  </span>
                  <span className="block text-stone-500">{selectedBid.contact_email}</span>
                  {selectedBid.fayda_fin && (
                    <span className="block font-mono text-[11px] text-emerald-800 mt-0.5">
                      Fayda FIN: {selectedBid.fayda_fin}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-stone-400 font-bold uppercase block">Proposed Amount &amp; CPO</span>
                  {selectedBid.is_financial_sealed ? (
                    <span className="inline-flex items-center gap-1 font-bold text-amber-800">
                      <Lock className="w-3.5 h-3.5" />
                      SEALED UNTIL BID OPENING
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-bold text-emerald-900">
                      <Banknote className="w-3.5 h-3.5" />
                      {selectedBid.proposed_amount}
                    </span>
                  )}
                  {selectedBid.bid_security_ref && (
                    <span className="block text-stone-600">CPO: {selectedBid.bid_security_ref}</span>
                  )}
                </div>
                <div>
                  <span className="text-stone-400 font-bold uppercase block">Trade License &amp; Tax Clearance</span>
                  <span className="font-semibold text-stone-800 block">
                    {selectedBid.trade_license_no}
                    {selectedBid.trade_license_expiry && (
                      <span className="text-stone-500 font-normal">
                        {" "}
                        (Exp: {String(selectedBid.trade_license_expiry).slice(0, 10)})
                      </span>
                    )}
                  </span>
                  {selectedBid.tax_clearance_ref && (
                    <span className="block text-stone-600">
                      Tax Ref: {selectedBid.tax_clearance_ref}
                      {selectedBid.tax_clearance_expiry &&
                        ` (Exp: ${String(selectedBid.tax_clearance_expiry).slice(0, 10)})`}
                    </span>
                  )}
                </div>
                <div>
                  <span className="text-stone-400 font-bold uppercase block">Delivery Timeline &amp; Dates</span>
                  <span className="font-semibold text-stone-800 block">
                    {selectedBid.delivery_timeline || "Per Tender Schedule"}
                  </span>
                  {selectedBid.bid_opening_at && (
                    <div className="mt-1">
                      <DualDateBadge date={selectedBid.bid_opening_at} label="Opening" compact />
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-stone-200 p-4 space-y-1.5">
                <span className="font-bold uppercase text-stone-500 block">
                  Technical Methodology Summary
                </span>
                <p className="text-stone-700 leading-relaxed whitespace-pre-line">
                  {selectedBid.technical_summary}
                </p>
              </div>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={downloadingKey === `${selectedBid.id}-technical`}
                  onClick={() => handleDownloadFile(selectedBid, "technical")}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2 font-bold text-stone-800 hover:bg-stone-50 cursor-pointer"
                >
                  {downloadingKey === `${selectedBid.id}-technical` ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-[#971A28]" />
                  )}
                  <span>Technical Proposal ({selectedBid.technical_original_name})</span>
                </button>

                {selectedBid.financial_stored_name && (
                  <button
                    type="button"
                    disabled={
                      selectedBid.is_financial_sealed ||
                      downloadingKey === `${selectedBid.id}-financial`
                    }
                    onClick={() => handleDownloadFile(selectedBid, "financial")}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 font-bold ${
                      selectedBid.is_financial_sealed
                        ? "border-amber-200 bg-amber-50 text-amber-800 opacity-75 cursor-not-allowed"
                        : "border-stone-300 bg-white text-stone-800 hover:bg-stone-50 cursor-pointer"
                    }`}
                  >
                    {selectedBid.is_financial_sealed ? (
                      <Lock className="w-3.5 h-3.5 text-amber-700" />
                    ) : downloadingKey === `${selectedBid.id}-financial` ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-amber-700" />
                    )}
                    <span>
                      Financial / BoQ (
                      {selectedBid.is_financial_sealed
                        ? "Sealed Until Opening"
                        : selectedBid.financial_original_name}
                      )
                    </span>
                  </button>
                )}
              </div>

              <div className="border-t border-stone-200 pt-4 space-y-3">
                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Evaluation Decision Status
                  </label>
                  <select
                    value={nextStatus}
                    onChange={(e) => setNextStatus(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm font-semibold"
                  >
                    {(BID_TRANSITIONS[selectedBid.status] || BID_STATUSES).map((st) => (
                      <option key={st} value={st}>
                        {st.replace(/_/g, " ")}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-stone-700 mb-1">
                    Committee Remarks (Visible on /track/{selectedBid.reference_code})
                  </label>
                  <textarea
                    rows={3}
                    value={evaluatorRemarks}
                    onChange={(e) => setEvaluatorRemarks(e.target.value)}
                    placeholder="Enter technical scoring summary, qualification decision, or next steps..."
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2 text-sm"
                  />
                </div>

                {(nextStatus === "AWARDED" || nextStatus === "UNDER_EVALUATION") && (
                  <label className="flex items-center gap-2 font-semibold text-stone-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={syncTenderAward}
                      onChange={(e) => setSyncTenderAward(e.target.checked)}
                      className="h-4 w-4 accent-[#971A28]"
                    />
                    <span>
                      Also update public tender notice status ({nextStatus === "AWARDED" ? "mark Awarded to this company" : "mark Evaluating"})
                    </span>
                  </label>
                )}
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-stone-100 pt-4">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setSelectedBid(null)}
                  className="rounded-xl bg-stone-100 px-4 py-2.5 font-bold text-stone-700 hover:bg-stone-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#971A28] px-5 py-2.5 font-bold text-white hover:bg-[#7E1420] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                  <span>Save Evaluation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
