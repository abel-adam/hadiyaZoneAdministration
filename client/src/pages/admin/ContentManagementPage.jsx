import React, { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  Edit3,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Image as ImageIcon,
  Calendar,
  MapPin,
  Sparkles,
  FileText,
  Send,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import ConfirmModal from "../../components/common/ConfirmModal";
import LocalizedAndWoredaFields from "../../components/admin/LocalizedAndWoredaFields";
import { getNowLocalDateTimeStr } from "../../utils/dateSchedule";
import { hasPerm, hasAnyPerm } from "../../utils/adminPermissions";

const MODULE_META = {
  NEWS: {
    badge: "EDITORIAL PUBLISHING STUDIO",
    title: "Official News Articles",
    subtitle:
      "Create, edit, and manage official zone news releases and press briefings.",
    buttonLabel: "Create News Article",
  },
  ANNOUNCEMENT: {
    badge: "PUBLIC NOTICES & TENDERS",
    title: "Public Announcements & Bids",
    subtitle:
      "Publish official government notices, procurement bids, and urgent directives.",
    buttonLabel: "Create Announcement",
  },
  EVENT: {
    badge: "CALENDAR & CIVIC SCHEDULE",
    title: "Official & Community Events",
    subtitle:
      "Schedule conferences, public forums, cultural festivals, and zone gatherings.",
    buttonLabel: "Schedule New Event",
  },
  INITIATIVE: {
    badge: "STRATEGIC DEVELOPMENT PROGRAMS",
    title: "Zone Strategic Initiatives",
    subtitle:
      "Manage Urban Corridor (Corridor Lmat), Rural Corridor, Green Legacy, and multi-photo galleries.",
    buttonLabel: "Add Strategic Initiative",
  },
};

function toDateTimeLocal(val) {
  if (!val) return "";
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).slice(0, 16);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function ContentManagementPage({
  contentType = "NEWS",
  mySubmissionsMode = false,
  onNavigateTab,
}) {
  const { user } = useAuth();
  const canAuthorContent = hasAnyPerm(user, "create_content", "edit_content");
  const canDirectPublish = hasPerm(user, "publish_content");

  const meta = mySubmissionsMode
    ? {
        badge: "EDITORIAL SUBMISSIONS TRACKER",
        title: "My Submissions",
        subtitle:
          "Track all articles, announcements, events, initiatives, and directory entries you created or submitted.",
        buttonLabel: "New News Article",
      }
    : MODULE_META[contentType] || MODULE_META.NEWS;

  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [offices, setOffices] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [feedback, setFeedback] = useState(null);

  // Modal State
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState("");
  const [editingItem, setEditingItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [uploadingAttachment, setUploadingAttachment] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [hasPeerReviewer, setHasPeerReviewer] = useState(false);

  const [formData, setFormData] = useState({
    title: "",
    summary: "",
    body: "",
    categoryId: "",
    departmentId: "",
    woredaId: "",
    translations: { am: { title: "", summary: "", body: "" }, hdy: { title: "", summary: "", body: "" } },
    coverMediaId: null,
    coverImageUrl: "",
    priorityLevel: "NORMAL",
    isFeatured: false,
    searchTags: "",
    status: "DRAFT",
    // Announcement & Procurement Bid extension
    announcementKind: "GENERAL_NOTICE",
    expiresAt: "",
    attachmentMediaId: null,
    attachmentUrl: "",
    bidReference: "",
    bidClosingAt: "",
    bidOpeningAt: "",
    estimatedBudget: "",
    procurementMethod: "",
    awardeeName: "",
    awardStatus: "",
    // Event extension
    startAt: "",
    endAt: "",
    venue: "",
    location: "Hosaena, Hadiya Zone",
    // Initiative extension
    implementationStatus: "ONGOING",
    startDate: "",
    targetCompletion: "",
    allocatedBudget: "",
    disbursedBudget: "",
    progressPercent: 0,
    contractorOrLead: "",
    fundingSource: "",
    keyMetrics: "",
    impactHighlights: "",
    galleryMediaIds: [],
    galleryPreviews: [],
  });

  const loadModuleData = useCallback(async () => {
    setLoading(true);
    try {
      const [contentsRes, catsRes, officesRes, woredasRes] = await Promise.allSettled([
        portalApi.getAdminContents(
          mySubmissionsMode ? { status: "MY_SUBMISSIONS" } : { type: contentType },
        ),
        typeof portalApi.getCategories === "function"
          ? portalApi.getCategories(mySubmissionsMode ? undefined : contentType)
          : Promise.resolve({ data: { data: [] } }),
        typeof portalApi.getOffices === "function"
          ? portalApi.getOffices()
          : Promise.resolve({ data: { data: [] } }),
        typeof portalApi.getAdminWoredas === "function"
          ? portalApi.getAdminWoredas()
          : Promise.resolve({ data: { data: [] } }),
      ]);

      if (contentsRes.status === "fulfilled") {
        const all = contentsRes.value.data?.data || [];
        setHasPeerReviewer(Boolean(contentsRes.value.data?.meta?.hasPeerReviewer));
        setItems(
          mySubmissionsMode
            ? all
            : all.filter((i) => i.content_type === contentType),
        );
      } else {
        console.error("Failed to fetch admin contents:", contentsRes.reason);
      }
      if (catsRes.status === "fulfilled") {
        setCategories(catsRes.value.data?.data || []);
      }
      if (officesRes.status === "fulfilled") {
        setOffices(officesRes.value.data?.data || []);
      }
      if (woredasRes.status === "fulfilled") {
        setWoredas(woredasRes.value.data?.data || []);
      }
    } catch (err) {
      console.error("Error loading content studio:", err);
    } finally {
      setLoading(false);
    }
  }, [contentType, mySubmissionsMode]);

  useEffect(() => {
    setSearchQuery("");
    setStatusFilter("ALL");
    loadModuleData();
  }, [loadModuleData]);

  const openCreateModal = () => {
    setEditingItem(null);
    setFeedback(null);
    setModalError("");
    setFormData({
      title: "",
      summary: "",
      body: "",
      categoryId: categories[0]?.id || "",
      departmentId: user?.departmentId || "",
      woredaId: "",
      translations: { am: { title: "", summary: "", body: "" }, hdy: { title: "", summary: "", body: "" } },
      coverMediaId: null,
      coverImageUrl: "",
      priorityLevel: "NORMAL",
      isFeatured: false,
      searchTags: "",
      status: canDirectPublish && !hasPeerReviewer ? "PUBLISHED" : "PENDING_REVIEW",
      announcementKind: "GENERAL_NOTICE",
      expiresAt: "",
      attachmentMediaId: null,
      attachmentUrl: "",
      bidReference: "",
      bidClosingAt: "",
      bidOpeningAt: "",
      estimatedBudget: "",
      procurementMethod: "",
      awardeeName: "",
      awardStatus: "",
      startAt: new Date().toISOString().slice(0, 16),
      endAt: "",
      venue: "Main Administration Hall, Hosaena",
      location: "Zone-Wide (All 13 Woredas & Hosaena)",
      implementationStatus: "ONGOING",
      startDate: "",
      targetCompletion: "2027 E.C.",
      allocatedBudget: "",
      disbursedBudget: "",
      progressPercent: 0,
      contractorOrLead: "",
      fundingSource: "",
      keyMetrics: "",
      impactHighlights: "",
      galleryMediaIds: [],
      galleryPreviews: [],
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    const directoryTabMap = {
      SERVICE: "services",
      DOCUMENT: "documents",
      TOURISM: "tourism",
      CULTURE: "tourism",
    };
    const directoryTab = directoryTabMap[item.content_type];
    if (directoryTab) {
      if (onNavigateTab) {
        onNavigateTab(directoryTab);
      } else {
        setFeedback({
          type: "error",
          text: `Edit "${item.title}" inside the ${directoryTab.toUpperCase()} module so its service/document/tourism details are preserved.`,
        });
      }
      return;
    }

    setEditingItem(item);
    setFeedback(null);
    setModalError("");
    setFormData({
      title: item.title || "",
      summary: item.summary || "",
      body: item.body || "",
      categoryId:
        item.category_id ||
        categories.find((c) => !c.content_type || c.content_type === item.content_type)?.id ||
        "",
      departmentId: item.department_id || "",
      woredaId: item.woreda_id || "",
      translations: item.translations || { am: { title: "", summary: "", body: "" }, hdy: { title: "", summary: "", body: "" } },
      coverMediaId: item.cover_media_id || null,
      coverImageUrl: item.cover_image_url || "",
      priorityLevel: item.priority_level || "NORMAL",
      isFeatured: Boolean(item.is_featured),
      searchTags: item.search_tags || "",
      status: item.status || "DRAFT",
      announcementKind: item.announcement_kind || "GENERAL_NOTICE",
      expiresAt: toDateTimeLocal(item.expires_at),
      attachmentMediaId: item.attachment_media_id || null,
      attachmentUrl: item.attachment_url || "",
      bidReference: item.bid_reference || "",
      bidClosingAt: toDateTimeLocal(item.bid_closing_at),
      bidOpeningAt: toDateTimeLocal(item.bid_opening_at),
      estimatedBudget: item.estimated_budget || "",
      procurementMethod: item.procurement_method || "",
      awardeeName: item.awardee_name || "",
      awardStatus: item.award_status || "",
      startAt: toDateTimeLocal(item.start_at),
      endAt: toDateTimeLocal(item.end_at),
      venue: item.venue || "Main Administration Hall, Hosaena",
      location: item.location || item.event_location || item.initiative_location || "Hosaena, Hadiya Zone",
      implementationStatus: item.implementation_status || "ONGOING",
      startDate: item.start_date ? String(item.start_date).slice(0, 10) : "",
      targetCompletion: item.target_completion || "",
      allocatedBudget: item.allocated_budget || "",
      disbursedBudget: item.disbursed_budget || "",
      progressPercent: item.progress_percent ?? 0,
      contractorOrLead: item.contractor_or_lead || "",
      fundingSource: item.funding_source || "",
      keyMetrics: item.key_metrics || "",
      impactHighlights: item.impact_highlights || "",
      galleryMediaIds: item.gallery_media_ids
        ? item.gallery_media_ids.split(",").map(Number).filter(Boolean)
        : [],
      galleryPreviews: item.gallery_images
        ? item.gallery_images.split(",").filter(Boolean)
        : [],
    });
    setModalOpen(true);
  };

  const handleCoverUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingCover(true);
    setModalError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", formData.title || `${contentType} Cover Image`);
      fd.append("mediaCategory", contentType);
      fd.append("category", contentType);
      const res = await portalApi.uploadImage(fd);
      const uploaded = res.data?.data;
      if (uploaded) {
        const uploadedPath = uploaded.filePath || uploaded.file_path || "";
        setFormData((prev) => ({
          ...prev,
          coverMediaId: uploaded.id,
          coverImageUrl: uploadedPath,
        }));
      }
    } catch (err) {
      setModalError(
        err.response?.data?.message || "Cover image upload failed (Max 5MB).",
      );
    } finally {
      setUploadingCover(false);
      e.target.value = "";
    }
  };

  const handleGalleryUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingGallery(true);
    setModalError("");
    try {
      const newIds = [];
      const newUrls = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", `${formData.title || contentType} Gallery Photo`);
        fd.append("mediaCategory", contentType);
        fd.append("category", contentType);
        const res = await portalApi.uploadImage(fd);
        const uploaded = res.data?.data;
        if (uploaded) {
          newIds.push(uploaded.id);
          newUrls.push(uploaded.filePath || uploaded.file_path || "");
        }
      }
      setFormData((prev) => ({
        ...prev,
        galleryMediaIds: [...prev.galleryMediaIds, ...newIds],
        galleryPreviews: [...prev.galleryPreviews, ...newUrls],
      }));
    } catch (err) {
      setModalError(
        err.response?.data?.message || "One or more gallery images failed to upload.",
      );
    } finally {
      setUploadingGallery(false);
      e.target.value = "";
    }
  };

  const handleRemoveGalleryImage = (indexToRemove) => {
    setFormData((prev) => ({
      ...prev,
      galleryMediaIds: prev.galleryMediaIds.filter((_, i) => i !== indexToRemove),
      galleryPreviews: prev.galleryPreviews.filter((_, i) => i !== indexToRemove),
    }));
  };

  const handleTenderDocUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAttachment(true);
    setModalError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", `${formData.title || "Notice"} Tender Attachment`);
      fd.append("mediaCategory", "Document");
      fd.append("category", "Document");
      const res = await portalApi.uploadDocument(fd);
      const uploaded = res.data?.data;
      if (uploaded) {
        setFormData((prev) => ({
          ...prev,
          attachmentMediaId: uploaded.id,
          attachmentUrl: uploaded.filePath || uploaded.file_path || "",
        }));
      }
    } catch (err) {
      setModalError(
        err.response?.data?.message ||
          "Tender attachment upload failed (Allowed: PDF, DOCX, XLSX up to 10MB).",
      );
    } finally {
      setUploadingAttachment(false);
      e.target.value = "";
    }
  };

  const handleSaveContent = async (targetStatus) => {
    setModalError("");
    if (!formData.title.trim()) {
      setModalError("Title is required.");
      return;
    }

    const effectiveType = editingItem?.content_type || contentType;
    const nowLocal = getNowLocalDateTimeStr();

    if (!editingItem) {
      if (effectiveType === "ANNOUNCEMENT") {
        if (formData.expiresAt && formData.expiresAt < nowLocal) {
          setModalError("Notice expiration date & time cannot be in the past.");
          return;
        }
        if (
          formData.announcementKind === "PROCUREMENT_BID" &&
          formData.bidClosingAt &&
          formData.bidClosingAt < nowLocal
        ) {
          setModalError("Bid closing date & time cannot be in the past for a new tender.");
          return;
        }
      }
      if (effectiveType === "EVENT" && formData.startAt && formData.startAt < nowLocal) {
        setModalError("Event start date & time cannot be in the past.");
        return;
      }
    }

    if (
      effectiveType === "EVENT" &&
      formData.startAt &&
      formData.endAt &&
      formData.endAt < formData.startAt
    ) {
      setModalError("Event end date & time cannot be before start date & time.");
      return;
    }

    setSaving(true);
    setFeedback(null);

    const payload = {
      title: formData.title.trim(),
      summary: formData.summary.trim(),
      body: formData.body.trim(),
      contentType: effectiveType,
      categoryId: formData.categoryId || null,
      departmentId: formData.departmentId || null,
      woredaId: formData.woredaId || null,
      translations: formData.translations,
      coverMediaId: formData.coverMediaId || null,
      priorityLevel: formData.priorityLevel,
      isFeatured: formData.isFeatured,
      searchTags: formData.searchTags.trim(),
      status: targetStatus,
      submitForReview: targetStatus === "PENDING_REVIEW",
      // Extension fields
      announcementKind: formData.announcementKind || "GENERAL_NOTICE",
      expiresAt: formData.expiresAt || null,
      attachmentMediaId: formData.attachmentMediaId || null,
      bidReference: formData.bidReference || null,
      bidClosingAt: formData.bidClosingAt || null,
      bidOpeningAt: formData.bidOpeningAt || null,
      estimatedBudget: formData.estimatedBudget || null,
      procurementMethod: formData.procurementMethod || null,
      awardeeName: formData.awardeeName || null,
      awardStatus: formData.awardStatus || null,
      startAt: formData.startAt || null,
      endAt: formData.endAt || null,
      venue: formData.venue || null,
      location: formData.location || null,
      implementationStatus: formData.implementationStatus,
      startDate: formData.startDate || null,
      targetCompletion: formData.targetCompletion || null,
      allocatedBudget: formData.allocatedBudget || null,
      disbursedBudget: formData.disbursedBudget || null,
      progressPercent: formData.progressPercent,
      contractorOrLead: formData.contractorOrLead || null,
      fundingSource: formData.fundingSource || null,
      keyMetrics: formData.keyMetrics || null,
      impactHighlights: formData.impactHighlights || null,
      galleryMediaIds: formData.galleryMediaIds,
    };

    try {
      const res = editingItem
        ? await portalApi.updateContent(editingItem.id, payload)
        : await portalApi.createContent(payload);
      const savedStatus = res.data?.data?.status || res.data?.status || targetStatus;
      setModalOpen(false);
      setFeedback({
        type: "success",
        text:
          savedStatus === "PUBLISHED"
            ? "Record published live and is now visible on the public website."
            : savedStatus === "PENDING_REVIEW"
              ? "Record submitted for approval (PENDING_REVIEW). It will display on the public website once approved."
              : `Record saved successfully with status: ${savedStatus}.`,
      });
      await loadModuleData();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to save record to MySQL.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (item) => {
    setDeleteTarget(item);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await portalApi.deleteContent(deleteTarget.id);
      setFeedback({ type: "success", text: `"${deleteTarget.title}" deleted.` });
      setDeleteTarget(null);
      await loadModuleData();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to delete item.",
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const matchesStatus =
      statusFilter === "ALL" || item.status === statusFilter;
    const matchesSearch =
      !searchQuery.trim() ||
      item.title?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.summary?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-5 pb-10">
      {/* Top Module Header */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          {meta.title}
        </h1>

        {canAuthorContent && (
          <button
            type="button"
            onClick={openCreateModal}
            className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            {meta.buttonLabel}
          </button>
        )}
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center justify-between ${
            feedback.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter & Table Card */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={`Search ${meta.title.toLowerCase()}...`}
              className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {["ALL", "PUBLISHED", "PENDING_REVIEW", "DRAFT", "RETURNED"].map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    statusFilter === st
                      ? "bg-[#0F1117] text-white border-l-2 border-red-600 shadow-sm"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ),
            )}
          </div>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs">
              Loading {meta.title.toLowerCase()}...
            </span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-16 text-center px-4">
            <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-[#141414]">
              No records found in {meta.title}
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Click "{meta.buttonLabel}" above to publish your first entry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                  <th className="py-3.5 px-5">Title & Summary</th>
                  <th className="py-3.5 px-4">Category / Office</th>
                  <th className="py-3.5 px-4">Author</th>
                  <th className="py-3.5 px-4">Workflow Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {filteredItems.map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/80 transition">
                    <td className="py-4 px-5 max-w-md">
                      <div className="flex items-center gap-3">
                        {item.cover_image_url ? (
                          <img
                            src={getMediaUrl(item.cover_image_url)}
                            alt=""
                            className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg bg-gray-100 flex items-center justify-center text-gray-400 shrink-0">
                            <ImageIcon className="w-5 h-5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-extrabold text-[#141414] truncate">
                            {item.title}
                          </p>
                          <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">
                            {item.summary || "No summary description"}
                          </p>
                          {item.latest_review_comment && (
                            <p className="mt-1 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                              <strong>Peer Review Note:</strong> {item.latest_review_comment}
                            </p>
                          )}
                          {item.gallery_images && (
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="inline-flex items-center gap-1 text-[10px] text-red-800 bg-red-50 border border-red-200/60 px-2 py-0.5 rounded-md font-extrabold">
                                <ImageIcon className="w-3 h-3 text-red-600" />
                                {item.gallery_images.split(",").filter(Boolean).length} Attached Photos
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="py-4 px-4">
                      <span className="font-bold text-gray-800 block">
                        {item.category_name || contentType}
                      </span>
                      <span className="text-[11px] text-gray-400">
                        {item.office_name || "Zone Administration"}
                      </span>
                    </td>
                    <td className="py-4 px-4 text-gray-600 font-medium">
                      {item.author_name || "Administrator"}
                    </td>
                    <td className="py-4 px-4">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase ${
                          item.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-800"
                            : item.status === "PENDING_REVIEW"
                              ? "bg-amber-100 text-amber-800"
                              : item.status === "RETURNED"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-stone-100 text-stone-700"
                        }`}
                      >
                        {item.status.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                      {(() => {
                        const isLockedPending =
                          item.status === "PENDING_REVIEW" && hasPeerReviewer;
                        const canEditItem =
                          !isLockedPending &&
                          (canDirectPublish ||
                            (canAuthorContent &&
                              (item.status === "DRAFT" ||
                                item.status === "RETURNED") &&
                              Number(item.created_by) === Number(user?.id)));
                        if (!canEditItem) {
                          return (
                            <span className="text-[11px] text-stone-400 font-normal italic">
                              {isLockedPending
                                ? "Locked (Peer Review)"
                                : hasPerm(user, "review_content")
                                  ? "Use Peer Review Queue"
                                  : "Locked (" + item.status.replace("_", " ") + ")"}
                            </span>
                          );
                        }
                        return (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#141414] font-bold transition cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(item)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        );
                      })()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Content Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full shadow-2xl border border-gray-200 overflow-hidden my-8">
            <div className="border-b border-stone-200 bg-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-bold text-stone-900">
                {editingItem ? `Edit ${meta.title}` : meta.buttonLabel}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 max-h-[78vh] overflow-y-auto space-y-4 text-xs">
              {modalError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {editingItem?.latest_review_comment && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                  <p className="font-extrabold uppercase tracking-wider text-[11px]">
                    Peer Review Comment
                  </p>
                  <p className="text-xs leading-relaxed">
                    {editingItem.latest_review_comment}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Official Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.title}
                    onChange={(e) =>
                      setFormData({ ...formData, title: e.target.value })
                    }
                    placeholder="Enter official headline or title..."
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Category
                  </label>
                  <select
                    value={formData.categoryId}
                    onChange={(e) =>
                      setFormData({ ...formData, categoryId: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl bg-white"
                  >
                    <option value="">General {editingItem?.content_type || contentType}</option>
                    {categories
                      .filter(
                        (c) =>
                          !c.content_type ||
                          c.content_type === (editingItem?.content_type || contentType),
                      )
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.category_name}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Responsible Sector Office
                  </label>
                  <select
                    value={formData.departmentId}
                    onChange={(e) =>
                      setFormData({ ...formData, departmentId: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl bg-white"
                  >
                    <option value="">Zone Central Administration</option>
                    {offices.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.office_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Cover Image Upload */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  {formData.coverImageUrl ? (
                    <img
                      src={getMediaUrl(formData.coverImageUrl)}
                      alt="Cover"
                      className="w-16 h-16 rounded-xl object-cover border border-gray-300"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl bg-gray-200 flex items-center justify-center text-gray-500">
                      <ImageIcon className="w-6 h-6" />
                    </div>
                  )}
                  <div>
                    <p className="font-extrabold text-[#141414]">
                      Primary Cover Photograph
                    </p>
                    <p className="text-[11px] text-gray-500">
                      Upload JPG, PNG, or WebP (Max 5MB)
                    </p>
                  </div>
                </div>
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#0F1117] text-white hover:bg-black font-bold cursor-pointer shrink-0 border border-zinc-700">
                  {uploadingCover ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {uploadingCover ? "Uploading..." : "Upload Photo"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleCoverUpload}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Multi-Photo Gallery Section (Supports Multiple Images for News, Initiatives & Events) */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <p className="font-extrabold text-[#141414] text-xs">
                      Additional Article Photos / Multi-Image Gallery ({formData.galleryPreviews.length} attached)
                    </p>
                    <p className="text-[11px] text-gray-500">
                      Attach multiple photos for press releases, field visits, and briefings (Select multiple images at once)
                    </p>
                  </div>
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-gray-300 hover:bg-gray-100 text-[#141414] text-xs font-bold cursor-pointer transition shrink-0 shadow-xs">
                    {uploadingGallery ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Plus className="w-3.5 h-3.5 text-red-600" />
                    )}
                    <span>{uploadingGallery ? "Uploading..." : "Add Multiple Photos"}</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleGalleryUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {formData.galleryPreviews.length > 0 && (
                  <div className="flex flex-wrap gap-2.5 pt-2 border-t border-gray-200">
                    {formData.galleryPreviews.map((url, i) => (
                      <div
                        key={i}
                        className="relative group w-20 h-20 rounded-xl overflow-hidden border border-gray-300 bg-gray-100 shrink-0 shadow-xs"
                      >
                        <img
                          src={getMediaUrl(url)}
                          alt={`Gallery photo ${i + 1}`}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveGalleryImage(i)}
                          className="absolute top-1 right-1 w-5 h-5 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center transition shadow-sm cursor-pointer"
                          title="Remove photo"
                        >
                          <X className="w-3 h-3" />
                        </button>
                        <span className="absolute bottom-1 left-1 px-1.5 py-0.2 bg-[#181B20] rounded text-[9px] text-white font-bold">
                          #{i + 1}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Priority, Featured & Search Tags */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-3.5 rounded-xl bg-gray-50 border border-gray-200">
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Priority Level
                  </label>
                  <select
                    value={formData.priorityLevel}
                    onChange={(e) =>
                      setFormData({ ...formData, priorityLevel: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                  >
                    <option value="NORMAL">NORMAL</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-gray-700 uppercase mb-1">
                    Search Tags (Comma-separated)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. urban, agriculture, budget"
                    value={formData.searchTags}
                    onChange={(e) =>
                      setFormData({ ...formData, searchTags: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                  />
                </div>
                <div className="flex items-end pb-1.5">
                  <label className="inline-flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={formData.isFeatured}
                      onChange={(e) =>
                        setFormData({ ...formData, isFeatured: e.target.checked })
                      }
                      className="w-4 h-4 accent-[#971A28]"
                    />
                    <span>Feature on Homepage Spotlight</span>
                  </label>
                </div>
              </div>

              {/* Announcement & Procurement Bid Specific Fields */}
              {(editingItem?.content_type || contentType) === "ANNOUNCEMENT" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#FFFBEB] border border-amber-300">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Notice Classification
                    </label>
                    <select
                      value={formData.announcementKind}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          announcementKind: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    >
                      <option value="GENERAL_NOTICE">General Notice</option>
                      <option value="PROCUREMENT_BID">Procurement Bid / Tender</option>
                      <option value="JOB_VACANCY">Job Vacancy</option>
                      <option value="DIRECTIVE">Policy Directive</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Notice Expiration Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      min={!editingItem ? getNowLocalDateTimeStr() : undefined}
                      value={formData.expiresAt}
                      onChange={(e) =>
                        setFormData({ ...formData, expiresAt: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>
                  {formData.announcementKind === "PROCUREMENT_BID" && (
                    <>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Tender Reference No.
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. HZ-BID-2026-014"
                          value={formData.bidReference}
                          onChange={(e) =>
                            setFormData({ ...formData, bidReference: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Bid Closing Date &amp; Time
                        </label>
                        <input
                          type="datetime-local"
                          min={!editingItem ? getNowLocalDateTimeStr() : undefined}
                          value={formData.bidClosingAt}
                          onChange={(e) =>
                            setFormData({ ...formData, bidClosingAt: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Formal Bid Opening Date &amp; Time (e-GP Seal Unlock)
                        </label>
                        <input
                          type="datetime-local"
                          min={formData.bidClosingAt || (!editingItem ? getNowLocalDateTimeStr() : undefined)}
                          value={formData.bidOpeningAt}
                          onChange={(e) =>
                            setFormData({ ...formData, bidOpeningAt: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Estimated Contract Budget
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. ETB 12.4 Million"
                          value={formData.estimatedBudget}
                          onChange={(e) =>
                            setFormData({ ...formData, estimatedBudget: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Procurement Method
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Open National Competitive Bidding"
                          value={formData.procurementMethod}
                          onChange={(e) =>
                            setFormData({
                              ...formData,
                              procurementMethod: e.target.value,
                            })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Bid Award Status
                        </label>
                        <select
                          value={formData.awardStatus}
                          onChange={(e) =>
                            setFormData({ ...formData, awardStatus: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        >
                          <option value="">Open / Pending</option>
                          <option value="OPEN">OPEN</option>
                          <option value="UNDER_EVALUATION">UNDER_EVALUATION</option>
                          <option value="AWARDED">AWARDED</option>
                          <option value="CANCELLED">CANCELLED</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Awarded Contractor (Optional)
                        </label>
                        <input
                          type="text"
                          value={formData.awardeeName}
                          onChange={(e) =>
                            setFormData({ ...formData, awardeeName: e.target.value })
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                    </>
                  )}
                  <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-amber-200">
                    <div>
                      <p className="font-bold text-gray-800">
                        Tender / Official Notice Attachment (Optional)
                      </p>
                      {formData.attachmentUrl && (
                        <a
                          href={getMediaUrl(formData.attachmentUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] font-bold text-[#971A28] hover:underline"
                        >
                          Attached Document Ready
                        </a>
                      )}
                    </div>
                    <label className="px-3 py-1.5 rounded-xl bg-[#0F1117] text-white font-bold cursor-pointer">
                      {uploadingAttachment ? "Uploading..." : "Upload Tender PDF"}
                      <input
                        type="file"
                        accept=".pdf,.docx,.xlsx"
                        onChange={handleTenderDocUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Event Specific Fields */}
              {(editingItem?.content_type || contentType) === "EVENT" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#FFFBEB] border border-amber-300">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Start Date &amp; Time *
                    </label>
                    <input
                      type="datetime-local"
                      min={!editingItem ? getNowLocalDateTimeStr() : undefined}
                      value={formData.startAt}
                      onChange={(e) =>
                        setFormData({ ...formData, startAt: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      End Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      min={formData.startAt || (!editingItem ? getNowLocalDateTimeStr() : undefined)}
                      value={formData.endAt}
                      onChange={(e) =>
                        setFormData({ ...formData, endAt: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Venue *
                    </label>
                    <input
                      type="text"
                      value={formData.venue}
                      onChange={(e) =>
                        setFormData({ ...formData, venue: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Woreda / City Location
                    </label>
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) =>
                        setFormData({ ...formData, location: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>
                </div>
              )}

              {/* Initiative Specific Fields + Multi-Photo Slideshow Upload */}
              {(editingItem?.content_type || contentType) === "INITIATIVE" && (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-amber-300 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Implementation Status
                      </label>
                      <select
                        value={formData.implementationStatus}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            implementationStatus: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      >
                        <option value="ONGOING">ONGOING</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="PLANNING">PLANNING</option>
                      </select>
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Geographic Scope
                      </label>
                      <input
                        type="text"
                        value={formData.location}
                        onChange={(e) =>
                          setFormData({ ...formData, location: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Key Metric Badge
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 18.5 KM Asphalt & Walkways"
                        value={formData.keyMetrics}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            keyMetrics: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Start Date
                      </label>
                      <input
                        type="date"
                        value={formData.startDate}
                        onChange={(e) =>
                          setFormData({ ...formData, startDate: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Target Completion
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 2027 E.C."
                        value={formData.targetCompletion}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            targetCompletion: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Impact Highlights (semicolon-separated)
                      </label>
                      <input
                        type="text"
                        placeholder="Job creation; Clean mobility; Watershed care"
                        value={formData.impactHighlights}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            impactHighlights: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>
                </div>
              )}

              <LocalizedAndWoredaFields
                woredas={woredas}
                woredaId={formData.woredaId}
                onWoredaChange={(wId) =>
                  setFormData((prev) => ({ ...prev, woredaId: wId }))
                }
                translations={formData.translations}
                onTranslationsChange={(nextTranslations) =>
                  setFormData((prev) => ({
                    ...prev,
                    translations: nextTranslations,
                  }))
                }
              />

              <div>
                <label className="block font-bold text-gray-700 uppercase mb-1">
                  Executive Summary (Displayed on Cards) *
                </label>
                <textarea
                  rows={2}
                  value={formData.summary}
                  onChange={(e) =>
                    setFormData({ ...formData, summary: e.target.value })
                  }
                  placeholder="Brief 1-2 sentence summary..."
                  className="w-full p-3 border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 uppercase mb-1">
                  Full Detailed Description (Displayed when Citizen clicks "Read
                  More") *
                </label>
                <textarea
                  rows={6}
                  value={formData.body}
                  onChange={(e) =>
                    setFormData({ ...formData, body: e.target.value })
                  }
                  placeholder="Write the complete official article or initiative details..."
                  className="w-full p-3 border border-gray-300 rounded-xl"
                />
              </div>

              {/* Action Footer */}
              <div className="pt-4 border-t border-gray-200 flex flex-wrap items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 text-gray-700 font-bold"
                >
                  Cancel
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveContent("DRAFT")}
                  className="px-4 py-2.5 rounded-xl border border-gray-300 hover:bg-gray-50 text-[#141414] font-bold"
                >
                  Save as Draft
                </button>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveContent("PENDING_REVIEW")}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer transition shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  Submit for Peer Review
                </button>

                {canDirectPublish && !hasPeerReviewer ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleSaveContent("PUBLISHED")}
                    className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0F1117] hover:bg-black text-white font-extrabold shadow-md border border-zinc-700 cursor-pointer transition"
                  >
                    {saving ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    )}
                    Publish Live Now
                  </button>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
                    4-Eyes Policy Active: Colleague approval required before live publication
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Published / Draft Record"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" from the database? This cannot be undone.`
            : ""
        }
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
