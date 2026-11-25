import React, { useState, useEffect, useCallback } from "react";
import {
  CheckCircle2,
  RotateCcw,
  XCircle,
  Eye,
  Clock,
  FileText,
  User,
  Building2,
  Tag,
  Calendar,
  AlertCircle,
  X,
  Loader2,
  Search,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

export default function ApprovalsQueuePage() {
  const { user } = useAuth();
  const canDecide = user?.role === "APPROVER" || user?.role === "SUPER_ADMIN";

  const [contents, setContents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState("PENDING_REVIEW");
  const [searchQuery, setSearchQuery] = useState("");

  // 10-Point Inspection Modal state
  const [selectedItem, setSelectedItem] = useState(null);
  const [reviewComment, setReviewComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState(null);

  const loadQueue = useCallback(async () => {
    setLoading(true);
    try {
      const response = await portalApi.getAdminContents();
      setContents(response.data?.data || []);
    } catch (err) {
      console.error("Failed to load approval queue:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueue();
  }, [loadQueue]);

  const filteredItems = contents.filter((item) => {
    const matchesStatus =
      filterStatus === "ALL" ? true : item.status === filterStatus;
    const matchesSearch =
      !searchQuery.trim() ||
      item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.content_type?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.author_name?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const handleDecision = async (decision) => {
    if (!selectedItem) return;

    if (
      (decision === "RETURNED" || decision === "REJECTED") &&
      !reviewComment.trim()
    ) {
      setFeedbackBanner({
        type: "error",
        text: "A clear editorial note is mandatory when returning or rejecting a submission.",
      });
      return;
    }

    setSubmitting(true);
    setFeedbackBanner(null);

    try {
      await portalApi.submitReviewDecision(
        selectedItem.id,
        decision,
        reviewComment.trim(),
      );
      setFeedbackBanner({
        type: "success",
        text: `Submission "${selectedItem.title}" marked as ${decision}.`,
      });
      setSelectedItem(null);
      setReviewComment("");
      await loadQueue();
    } catch (err) {
      setFeedbackBanner({
        type: "error",
        text:
          err.response?.data?.message ||
          "Failed to record review decision. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header Banner */}
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative z-10">
          <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
            Workflow & Quality Assurance
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            Content Approval Queue
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">
            Review editor submissions using the verification checklist before publishing.
          </p>
        </div>

        {/* Status Filter Pills */}
        <div className="relative z-10 flex flex-wrap items-center gap-2">
          {[
            { id: "PENDING_REVIEW", label: "Pending Review" },
            { id: "RETURNED", label: "Returned" },
            { id: "PUBLISHED", label: "Published" },
            { id: "REJECTED", label: "Rejected" },
            { id: "ALL", label: "All Items" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterStatus(tab.id)}
              className={`px-3.5 py-2 rounded-full text-xs font-medium transition cursor-pointer ${
                filterStatus === tab.id
                  ? "bg-[#24211E] text-white shadow-sm"
                  : "bg-white/90 border border-stone-200/80 text-stone-600 hover:bg-stone-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {feedbackBanner && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between ${
            feedbackBanner.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="text-gray-500 hover:text-gray-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search Bar & Queue Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, module, or author..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <span className="text-xs font-bold text-gray-500">
            Showing {filteredItems.length} submissions
          </span>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs font-medium">
              Loading submissions from MySQL...
            </span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 text-center px-4">
            <Clock className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-[#141414]">
              No submissions matching "{filterStatus.replace("_", " ")}"
            </p>
            <p className="text-xs text-gray-500 mt-1">
              When Editors submit content for review, it will appear here
              immediately.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                  <th className="py-3.5 px-5">Submission Title</th>
                  <th className="py-3.5 px-4">Module</th>
                  <th className="py-3.5 px-4">Submitted By</th>
                  <th className="py-3.5 px-4">Department</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/80 transition">
                    <td className="py-4 px-5 font-bold text-[#141414] max-w-xs">
                      <p className="truncate">{item.title}</p>
                      <p className="text-[11px] text-gray-400 font-normal truncate mt-0.5">
                        Slug: /{item.slug}
                      </p>
                    </td>
                    <td className="py-4 px-4">
                      <span className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-800 font-bold text-[10px] uppercase">
                        {item.content_type}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-gray-700 font-medium">
                      {item.author_name || "Staff Editor"}
                    </td>
                    <td className="py-4 px-4 text-gray-500">
                      {item.office_name || "Zone Administration"}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                          item.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "PENDING_REVIEW"
                              ? "bg-amber-100 text-amber-800"
                              : item.status === "RETURNED"
                                ? "bg-stone-100 text-stone-700"
                                : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {item.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedItem(item);
                          setReviewComment("");
                          setFeedbackBanner(null);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0F1117] hover:bg-black text-white text-xs font-bold transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-red-500" />
                        Inspect (10-Point)
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 10-Point Read-Only Approver Inspection Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-gray-200 overflow-hidden my-8">
            {/* Modal Header */}
            <div className="bg-[#0F1117] text-white px-6 py-4 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-red-400">
                  10-POINT APPROVER VERIFICATION DESK
                </span>
                <h3 className="text-base font-extrabold mt-0.5">
                  {selectedItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* 10-Point Metadata Grid */}
            <div className="p-6 max-h-[75vh] overflow-y-auto space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-200 text-xs">
                <div>
                  <span className="text-gray-400 font-semibold block">
                    1. Module Type
                  </span>
                  <span className="font-extrabold text-[#141414] uppercase">
                    {selectedItem.content_type}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    2. Category
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedItem.category_name || "Official Release"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    3. Originating Office
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedItem.office_name || "Zone Administration"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    4. Submitted By (Editor)
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedItem.author_name || "Editor"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    5. Priority Level
                  </span>
                  <span className="font-bold text-red-600">
                    {selectedItem.priority_level || "NORMAL"}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    6. URL Slug
                  </span>
                  <span className="font-mono text-[11px] text-gray-700">
                    /{selectedItem.slug}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    7. Current Workflow State
                  </span>
                  <span className="font-extrabold text-amber-700">
                    {selectedItem.status}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    8. Submitted Timestamp
                  </span>
                  <span className="font-medium text-gray-700">
                    {selectedItem.submitted_at
                      ? new Date(selectedItem.submitted_at).toLocaleString()
                      : new Date(selectedItem.created_at).toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 font-semibold block">
                    9. Cover Media Attached
                  </span>
                  <span className="font-bold text-gray-800">
                    {selectedItem.cover_image_url
                      ? "Yes (Verified)"
                      : "Standard Placeholder"}
                  </span>
                </div>
              </div>

              {/* Cover Image Preview if available */}
              {selectedItem.cover_image_url && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                    Cover Image Preview
                  </p>
                  <img
                    src={getMediaUrl(selectedItem.cover_image_url)}
                    alt={selectedItem.title}
                    className="w-full h-52 object-cover rounded-xl border border-gray-200"
                  />
                </div>
              )}

              {/* Additional Gallery Photos if available */}
              {selectedItem.gallery_images && (
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
                    Additional Attached Photos (
                    {selectedItem.gallery_images.split(",").filter(Boolean).length}
                    )
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {selectedItem.gallery_images
                      .split(",")
                      .filter(Boolean)
                      .map((imgUrl, idx) => (
                        <img
                          key={idx}
                          src={getMediaUrl(imgUrl)}
                          alt={`Gallery photo ${idx + 1}`}
                          className="w-20 h-20 rounded-xl object-cover border border-gray-200"
                        />
                      ))}
                  </div>
                </div>
              )}

              {/* Summary & Full Body (Point 10) */}
              <div className="space-y-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                    Executive Summary
                  </p>
                  <p className="text-xs text-gray-700 bg-gray-50 p-3.5 rounded-xl border border-gray-200 leading-relaxed">
                    {selectedItem.summary || "No summary provided."}
                  </p>
                </div>

                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-1">
                    10. Full Official Body Content (Read-Only Inspection)
                  </p>
                  <div className="text-xs text-gray-800 bg-white p-4 rounded-xl border border-gray-200 leading-relaxed whitespace-pre-line max-h-60 overflow-y-auto">
                    {selectedItem.body || selectedItem.summary}
                  </div>
                </div>
              </div>

              {/* Approver Decision Box */}
              {canDecide && (
                <div className="pt-2 border-t border-gray-200 space-y-3">
                  <label className="block text-xs font-bold text-[#141414] uppercase tracking-wider">
                    Approver Review Note / Return Instructions (Mandatory for
                    Return or Reject)
                  </label>
                  <textarea
                    rows={3}
                    value={reviewComment}
                    onChange={(e) => setReviewComment(e.target.value)}
                    placeholder="Provide clear verification notes or revision instructions for the Editor..."
                    className="w-full p-3 text-xs bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                  />

                  <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision("REJECTED")}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" />
                      Reject Submission
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision("RETURNED")}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-[#141414] text-xs font-bold transition disabled:opacity-50"
                    >
                      <RotateCcw className="w-4 h-4" />
                      Return for Correction
                    </button>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDecision("APPROVED")}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-md transition disabled:opacity-50"
                    >
                      {submitting ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4" />
                      )}
                      Approve & Publish Now
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
