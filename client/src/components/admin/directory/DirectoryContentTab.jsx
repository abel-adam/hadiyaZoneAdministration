import React, { useState, useEffect } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Search,
  Image as ImageIcon,
  FileText,
  ExternalLink,
  Send,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../../services/api";
import ConfirmModal from "../../common/ConfirmModal";
import LocalizedAndWoredaFields from "../LocalizedAndWoredaFields";
import { hasPerm, hasAnyPerm } from "../../../utils/adminPermissions";

export default function DirectoryContentTab({
  activeModule,
  contents,
  offices,
  loading,
  user,
  onRefresh,
}) {
  const canAuthor = hasAnyPerm(user, "create_content", "edit_content");
  const canDirectPublish = hasPerm(user, "publish_content");
  const hasPeerReviewer =
    Array.isArray(contents) && contents.some((c) => c.has_peer_review_required);

  const targetType =
    activeModule === "services"
      ? "SERVICE"
      : activeModule === "documents"
        ? "DOCUMENT"
        : "TOURISM";

  const [categories, setCategories] = useState([]);
  const [woredas, setWoredas] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [feedback, setFeedback] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState("");
  const [editingContent, setEditingContent] = useState(null);
  const [savingContent, setSavingContent] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadingFormPdf, setUploadingFormPdf] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [contentForm, setContentForm] = useState({
    title: "",
    summary: "",
    body: "",
    contentType: targetType,
    categoryId: "",
    departmentId: "",
    woredaId: "",
    translations: { am: { title: "", summary: "", body: "" }, hdy: { title: "", summary: "", body: "" } },
    coverMediaId: null,
    coverImageUrl: "",
    // Service fields
    serviceFee: "Free of Charge",
    processingTime: "Same Day",
    slaHours: 72,
    eligibility: "All residents of Hadiya Zone",
    requiredDocuments: "",
    procedureSteps: "",
    serviceLocation: "Main Administration Plaza, Hosaena",
    contactPhone: "+251 46 555 2000",
    applicationFormMediaId: null,
    applicationFormUrl: "",
    // Tourism & Culture fields
    cultureType: "CULTURE",
    location: "Hosaena, Hadiya Zone",
    visitorHighlights: "",
    historicalInformation: "",
    visitingInformation: "",
    latitude: "",
    longitude: "",
    // Document fields
    fileMediaId: null,
    fileUrl: "",
    fileName: "",
    documentReference: `HZ-DOC-${new Date().getFullYear()}`,
  });

  useEffect(() => {
    setSearch("");
    setStatusFilter("ALL");
    setFeedback(null);
    if (typeof portalApi.getCategories === "function") {
      portalApi
        .getCategories(targetType)
        .then((res) => setCategories(res.data?.data || []))
        .catch(() => setCategories([]));
    }
    if (typeof portalApi.getAdminWoredas === "function") {
      portalApi
        .getAdminWoredas()
        .then((res) => setWoredas(res.data?.data || []))
        .catch(() => setWoredas([]));
    }
  }, [activeModule, targetType]);

  const handleUploadAsset = async (e, mode = "image") => {
    const file = e.target.files?.[0];
    if (!file) return;

    const isDocUpload = mode === "document" || mode === "serviceForm";
    if (mode === "serviceForm") setUploadingFormPdf(true);
    else setUploadingFile(true);
    setFeedback(null);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", contentForm.title || file.name);
      fd.append("mediaCategory", isDocUpload ? "Document" : targetType);
      fd.append("category", isDocUpload ? "Document" : targetType);

      const res = isDocUpload
        ? await portalApi.uploadDocument(fd)
        : await portalApi.uploadImage(fd);
      const uploaded = res.data?.data;

      if (uploaded) {
        const mediaId = uploaded.mediaId || uploaded.id;
        const filePath = uploaded.filePath || uploaded.file_path || "";
        const fileName =
          file.name || uploaded.fileName || uploaded.originalFileName || "";

        if (mode === "serviceForm") {
          setContentForm((prev) => ({
            ...prev,
            applicationFormMediaId: mediaId,
            applicationFormUrl: filePath,
          }));
        } else if (mode === "document") {
          setContentForm((prev) => ({
            ...prev,
            title:
              prev.title ||
              file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
            fileMediaId: mediaId,
            fileUrl: filePath,
            fileName,
          }));
        } else {
          setContentForm((prev) => ({
            ...prev,
            coverMediaId: mediaId,
            coverImageUrl: filePath,
          }));
        }
      }
    } catch (err) {
      setModalError(err.response?.data?.message || "Upload failed.");
    } finally {
      setUploadingFile(false);
      setUploadingFormPdf(false);
      e.target.value = "";
    }
  };

  const openCreateModal = () => {
    setEditingContent(null);
    setFeedback(null);
    setModalError("");
    setContentForm({
      title: "",
      summary: "",
      body: "",
      contentType: targetType,
      categoryId: categories[0]?.id || "",
      departmentId: user?.departmentId || offices[0]?.id || "",
      woredaId: "",
      translations: { am: { title: "", summary: "", body: "" }, hdy: { title: "", summary: "", body: "" } },
      coverMediaId: null,
      coverImageUrl: "",
      serviceFee: "Free of Charge",
      processingTime: "Same Day",
      slaHours: 72,
      eligibility: "All residents of Hadiya Zone",
      requiredDocuments:
        "1. Valid Resident Kebele ID\n2. Completed Application Form",
      procedureSteps:
        "Step 1: Submit required documents at Office Desk\nStep 2: Verification & Approval",
      serviceLocation: "Main Administration Plaza, Hosaena",
      contactPhone: "+251 46 555 2000",
      applicationFormMediaId: null,
      applicationFormUrl: "",
      cultureType: "CULTURE",
      location: "Hosaena, Hadiya Zone",
      visitorHighlights: "",
      historicalInformation: "",
      visitingInformation: "",
      latitude: "",
      longitude: "",
      fileMediaId: null,
      fileUrl: "",
      fileName: "",
      documentReference: `HZ-DOC-${new Date().getFullYear()}`,
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingContent(item);
    setFeedback(null);
    setModalError("");
    setContentForm({
      title: item.title || "",
      summary: item.summary || "",
      body: item.body || "",
      contentType: item.content_type || targetType,
      categoryId: item.category_id || categories[0]?.id || "",
      departmentId: item.department_id || offices[0]?.id || "",
      woredaId: item.woreda_id || "",
      translations: item.translations || { am: { title: "", summary: "", body: "" }, hdy: { title: "", summary: "", body: "" } },
      coverMediaId: item.cover_media_id || null,
      coverImageUrl: item.cover_image_url || "",
      serviceFee: item.service_fee || "Free of Charge",
      processingTime: item.processing_time || "Same Day",
      slaHours: item.sla_hours || 72,
      eligibility: item.eligibility || "All residents of Hadiya Zone",
      requiredDocuments: item.required_documents || "",
      procedureSteps: item.procedure_steps || "",
      serviceLocation:
        item.service_location || "Main Administration Plaza, Hosaena",
      contactPhone: item.contact_phone || "+251 46 555 2000",
      applicationFormMediaId: item.application_form_media_id || null,
      applicationFormUrl: item.application_form_url || "",
      cultureType: item.culture_type || "CULTURE",
      location:
        item.location ||
        item.tourism_location ||
        item.culture_location ||
        "Hosaena, Hadiya Zone",
      visitorHighlights:
        item.visitor_highlights ||
        item.culture_highlights ||
        item.highlights ||
        "",
      historicalInformation: item.historical_information || "",
      visitingInformation: item.visiting_information || "",
      latitude: item.latitude ?? "",
      longitude: item.longitude ?? "",
      fileMediaId: item.file_media_id || null,
      fileUrl: item.file_url || item.document_url || "",
      fileName:
        item.document_file_name ||
        (item.document_url || item.file_url || "").split("/").pop() ||
        "",
      documentReference:
        item.document_reference || `HZ-DOC-${new Date().getFullYear()}`,
    });
    setModalOpen(true);
  };

  const handleSave = async (targetStatus) => {
    setModalError("");
    if (!contentForm.title.trim()) {
      setModalError("Title is required.");
      return;
    }

    if (
      contentForm.contentType === "DOCUMENT" &&
      !contentForm.fileMediaId &&
      !contentForm.fileUrl &&
      !editingContent
    ) {
      setModalError("Please upload an official PDF/Document file first.");
      return;
    }

    setSavingContent(true);
    setFeedback(null);

    try {
      const payload = {
        title: contentForm.title.trim(),
        summary: contentForm.summary.trim(),
        body: contentForm.body.trim(),
        contentType: contentForm.contentType,
        categoryId: contentForm.categoryId || null,
        departmentId: contentForm.departmentId || null,
        woredaId: contentForm.woredaId || null,
        translations: contentForm.translations,
        responsibleDepartmentId: contentForm.departmentId || null,
        coverMediaId: contentForm.coverMediaId || null,
        status: targetStatus,
        submitForReview: targetStatus === "PENDING_REVIEW",
        // Service fields
        serviceFee: contentForm.serviceFee,
        processingTime: contentForm.processingTime,
        slaHours: Number(contentForm.slaHours) || 72,
        eligibility: contentForm.eligibility,
        requiredDocuments: contentForm.requiredDocuments,
        procedureSteps: contentForm.procedureSteps,
        serviceLocation: contentForm.serviceLocation,
        contactPhone: contentForm.contactPhone,
        applicationFormMediaId: contentForm.applicationFormMediaId || null,
        // Tourism & Culture fields
        cultureType: contentForm.cultureType,
        location: contentForm.location,
        visitorHighlights: contentForm.visitorHighlights,
        highlights: contentForm.visitorHighlights,
        historicalInformation: contentForm.historicalInformation,
        visitingInformation: contentForm.visitingInformation,
        latitude: contentForm.latitude !== "" ? Number(contentForm.latitude) : null,
        longitude:
          contentForm.longitude !== "" ? Number(contentForm.longitude) : null,
        // Document fields
        fileMediaId: contentForm.fileMediaId,
        documentReference: contentForm.documentReference,
      };

      const res = editingContent
        ? await portalApi.updateContent(editingContent.id, payload)
        : await portalApi.createContent(payload);

      const savedStatus = res.data?.data?.status || res.data?.status || targetStatus;
      setContentModalCloseAndNotify(savedStatus);
      await onRefresh();
    } catch (err) {
      setModalError(err.response?.data?.message || "Failed to save directory record.");
    } finally {
      setSavingContent(false);
    }
  };

  const setContentModalCloseAndNotify = (savedStatus) => {
    setModalOpen(false);
    setFeedback({
      type: "success",
      text:
        savedStatus === "PUBLISHED"
          ? `Record "${contentForm.title}" published live on the public website.`
          : savedStatus === "PENDING_REVIEW"
            ? `Record "${contentForm.title}" submitted for approval.`
            : `Record "${contentForm.title}" saved with status ${savedStatus}.`,
    });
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
      await onRefresh();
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

  const moduleItems = contents.filter((c) => {
    const matchesModule =
      targetType === "TOURISM"
        ? c.content_type === "TOURISM" || c.content_type === "CULTURE"
        : c.content_type === targetType;
    const matchesStatus =
      statusFilter === "ALL" || c.status === statusFilter;
    const matchesSearch =
      !search.trim() ||
      c.title?.toLowerCase().includes(search.toLowerCase()) ||
      c.summary?.toLowerCase().includes(search.toLowerCase()) ||
      c.office_name?.toLowerCase().includes(search.toLowerCase());
    return matchesModule && matchesStatus && matchesSearch;
  });

  const headerTitle =
    activeModule === "services"
      ? "Citizen Public Services & Pre-Visit Checklists"
      : activeModule === "documents"
        ? "Downloadable Public Documents & Proclamations"
        : "Tourism Destinations, Culture & Heritage";

  const headerSubtitle =
    activeModule === "services"
      ? "Manage step-by-step citizen procedures, required documents, service fees, and processing times."
      : activeModule === "documents"
        ? "Manage official proclamations, annual budget reports, and downloadable citizen forms."
        : "Manage natural attractions, cultural festivals, and historical heritage sites of Hadiya Zone.";

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          {headerTitle}
        </h1>

        {canAuthor && (
          <button
            type="button"
            onClick={openCreateModal}
            className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            Add New Record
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
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Search & Status Filters */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative w-full md:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, summary, or department..."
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
            <span className="text-xs">Loading records...</span>
          </div>
        ) : moduleItems.length === 0 ? (
          <div className="py-16 text-center px-4">
            <FileText className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-[#141414]">
              No records found in this module
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Adjust your filters or add a new entry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                  <th className="py-3.5 px-5">Title &amp; Overview</th>
                  <th className="py-3.5 px-4">
                    {activeModule === "documents" ? "Attached File" : "Type"}
                  </th>
                  <th className="py-3.5 px-4">Office</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {moduleItems.map((item) => {
                  const isLockedPending =
                    item.status === "PENDING_REVIEW" && hasPeerReviewer;
                  const canEditItem =
                    !isLockedPending &&
                    (canDirectPublish ||
                      (canAuthor &&
                        (item.status === "DRAFT" || item.status === "RETURNED") &&
                        Number(item.created_by) === Number(user?.id)));
                  return (
                    <tr key={item.id} className="hover:bg-gray-50/80 transition">
                      <td className="py-4 px-5 max-w-md">
                        <div className="flex items-center gap-2">
                          <p className="font-extrabold text-[#141414] truncate">
                            {item.title}
                          </p>
                          {item.document_reference && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200 shrink-0">
                              {item.document_reference}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-gray-500 line-clamp-1 mt-0.5">
                          {item.summary || "Official Hadiya Zone record"}
                        </p>
                        {item.latest_review_comment && (
                          <p className="mt-1 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-2 py-1">
                            <strong>Peer Review Note:</strong> {item.latest_review_comment}
                          </p>
                        )}
                      </td>
                      <td className="py-4 px-4">
                        {item.content_type === "DOCUMENT" ? (
                          item.document_url || item.file_url ? (
                            <a
                              href={getMediaUrl(item.document_url || item.file_url)}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold border border-rose-200 transition max-w-[200px]"
                            >
                              <FileText className="w-3.5 h-3.5 shrink-0 text-rose-600" />
                              <span className="truncate">
                                {item.document_file_name ||
                                  (item.document_url || item.file_url).split("/").pop()}
                              </span>
                              <ExternalLink className="w-2.5 h-2.5 shrink-0 text-rose-500" />
                            </a>
                          ) : (
                            <span className="text-gray-400 text-[10px] italic">
                              No file attached
                            </span>
                          )
                        ) : (
                          <span className="px-2.5 py-1 rounded-md bg-gray-100 text-gray-800 font-bold text-[10px] uppercase">
                            {item.content_type}
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-4 text-gray-600">
                        {item.office_name || "Zone Central Administration"}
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
                                  : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {item.status?.replace("_", " ")}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                        {canEditItem ? (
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
                        ) : (
                          <span className="text-[11px] text-stone-400 font-normal italic">
                            {isLockedPending
                              ? "Locked (Peer Review)"
                              : hasPerm(user, "review_content")
                                ? "Peer Review Queue"
                                : "Locked"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-gray-200 my-8">
            <div className="border-b border-stone-200 bg-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900">
                {editingContent ? "Update Record" : "Create New Record"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
              {modalError && (
                <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {editingContent?.latest_review_comment && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 space-y-1">
                  <p className="font-extrabold uppercase tracking-wider text-[11px]">
                    Peer Review Comment
                  </p>
                  <p>{editingContent.latest_review_comment}</p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-gray-700 mb-1">
                    Official Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={contentForm.title}
                    onChange={(e) =>
                      setContentForm({ ...contentForm, title: e.target.value })
                    }
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl"
                  />
                </div>

                {activeModule === "tourism" && (
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Record Classification
                    </label>
                    <select
                      value={contentForm.contentType}
                      onChange={(e) =>
                        setContentForm({
                          ...contentForm,
                          contentType: e.target.value,
                        })
                      }
                      className="w-full px-3.5 py-2 border border-gray-300 rounded-xl bg-white"
                    >
                      <option value="TOURISM">Tourism Destination</option>
                      <option value="CULTURE">Culture &amp; History</option>
                    </select>
                  </div>
                )}

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Category
                  </label>
                  <select
                    value={contentForm.categoryId}
                    onChange={(e) =>
                      setContentForm({
                        ...contentForm,
                        categoryId: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl bg-white"
                  >
                    <option value="">General {targetType}</option>
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.category_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className={activeModule === "tourism" ? "sm:col-span-2" : ""}>
                  <label className="block font-bold text-gray-700 mb-1">
                    Responsible Office
                  </label>
                  <select
                    value={contentForm.departmentId}
                    onChange={(e) =>
                      setContentForm({
                        ...contentForm,
                        departmentId: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-xl bg-white"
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

              {targetType !== "DOCUMENT" && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {contentForm.coverImageUrl ? (
                      <img
                        src={getMediaUrl(contentForm.coverImageUrl)}
                        alt=""
                        className="w-14 h-14 rounded-xl object-cover border border-gray-300"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-xl bg-gray-200 flex items-center justify-center text-gray-500">
                        <ImageIcon className="w-5 h-5" />
                      </div>
                    )}
                    <div>
                      <p className="font-bold text-[#141414]">Cover Photograph</p>
                      <p className="text-[11px] text-gray-500">
                        JPG, PNG, or WebP (Max 5MB)
                      </p>
                    </div>
                  </div>
                  <label className="px-3.5 py-2 rounded-xl bg-[#0F1117] hover:bg-black text-white font-bold cursor-pointer border border-zinc-700 transition">
                    {uploadingFile ? "Uploading..." : "Upload Photo"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleUploadAsset(e, "image")}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {targetType === "SERVICE" && (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-amber-300 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Service Fee
                      </label>
                      <input
                        type="text"
                        value={contentForm.serviceFee}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            serviceFee: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Processing Time
                      </label>
                      <input
                        type="text"
                        value={contentForm.processingTime}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            processingTime: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        SLA Target (Hours, 4–720)
                      </label>
                      <input
                        type="number"
                        min={4}
                        max={720}
                        value={contentForm.slaHours}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            slaHours: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Service Desk Location
                      </label>
                      <input
                        type="text"
                        value={contentForm.serviceLocation}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            serviceLocation: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Contact Telephone
                      </label>
                      <input
                        type="text"
                        value={contentForm.contactPhone}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            contactPhone: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Eligibility Criteria
                    </label>
                    <input
                      type="text"
                      value={contentForm.eligibility}
                      onChange={(e) =>
                        setContentForm({
                          ...contentForm,
                          eligibility: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Required Pre-Visit Documents *
                    </label>
                    <textarea
                      rows={3}
                      value={contentForm.requiredDocuments}
                      onChange={(e) =>
                        setContentForm({
                          ...contentForm,
                          requiredDocuments: e.target.value,
                        })
                      }
                      className="w-full p-3 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Step-by-Step Citizen Procedure *
                    </label>
                    <textarea
                      rows={3}
                      value={contentForm.procedureSteps}
                      onChange={(e) =>
                        setContentForm({
                          ...contentForm,
                          procedureSteps: e.target.value,
                        })
                      }
                      className="w-full p-3 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-2 border-t border-amber-200">
                    <div className="min-w-0">
                      <p className="font-bold text-gray-800">
                        Downloadable Application Form (Optional)
                      </p>
                      {contentForm.applicationFormUrl && (
                        <a
                          href={getMediaUrl(contentForm.applicationFormUrl)}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[11px] text-rose-700 hover:underline inline-flex items-center gap-1"
                        >
                          Attached Form <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                    <label className="px-3 py-1.5 rounded-xl bg-[#0F1117] text-white font-bold cursor-pointer shrink-0">
                      {uploadingFormPdf ? "Uploading..." : "Attach Form PDF"}
                      <input
                        type="file"
                        accept=".pdf,.docx"
                        onChange={(e) => handleUploadAsset(e, "serviceForm")}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}

              {targetType === "TOURISM" && (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-amber-300 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Woreda / Geographic Location *
                      </label>
                      <input
                        type="text"
                        value={contentForm.location}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            location: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Key Visitor Highlights
                      </label>
                      <input
                        type="text"
                        value={contentForm.visitorHighlights}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            visitorHighlights: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div>
                      <label className="block font-bold text-gray-700 mb-1">
                        Visiting Hours / Guidance
                      </label>
                      <input
                        type="text"
                        value={contentForm.visitingInformation}
                        onChange={(e) =>
                          setContentForm({
                            ...contentForm,
                            visitingInformation: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Latitude
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={contentForm.latitude}
                          onChange={(e) =>
                            setContentForm({
                              ...contentForm,
                              latitude: e.target.value,
                            })
                          }
                          placeholder="7.55"
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                      <div>
                        <label className="block font-bold text-gray-700 mb-1">
                          Longitude
                        </label>
                        <input
                          type="number"
                          step="any"
                          value={contentForm.longitude}
                          onChange={(e) =>
                            setContentForm({
                              ...contentForm,
                              longitude: e.target.value,
                            })
                          }
                          placeholder="37.85"
                          className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                        />
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Historical &amp; Cultural Context
                    </label>
                    <textarea
                      rows={2}
                      value={contentForm.historicalInformation}
                      onChange={(e) =>
                        setContentForm({
                          ...contentForm,
                          historicalInformation: e.target.value,
                        })
                      }
                      className="w-full p-2.5 border border-gray-300 rounded-xl bg-white"
                    />
                  </div>
                </div>
              )}

              {targetType === "DOCUMENT" && (
                <div className="p-4 rounded-xl bg-[#FFFBEB] border border-amber-300 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-[#141414] flex items-center gap-1.5">
                        <FileText className="w-4 h-4 text-rose-600 shrink-0" />
                        Attach Official PDF / Document (Max 10MB) *
                      </p>
                      {contentForm.fileUrl ? (
                        <div className="mt-1.5 flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-800 bg-emerald-100/90 px-2.5 py-1 rounded-md border border-emerald-300">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                            {contentForm.fileName ||
                              contentForm.fileUrl.split("/").pop()}
                          </span>
                          <a
                            href={getMediaUrl(contentForm.fileUrl)}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[11px] font-bold text-red-600 hover:underline inline-flex items-center gap-0.5"
                          >
                            Open File <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      ) : (
                        <p className="text-[11px] text-gray-500 mt-0.5">
                          No file uploaded yet
                        </p>
                      )}
                    </div>
                    <label className="px-3.5 py-2 rounded-xl bg-[#0F1117] hover:bg-black text-white font-bold cursor-pointer shrink-0 transition flex items-center gap-1.5 border border-zinc-700">
                      {uploadingFile ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          Uploading...
                        </>
                      ) : (
                        <>
                          <Upload className="w-3.5 h-3.5" />
                          {contentForm.fileUrl ? "Replace File" : "Upload File"}
                        </>
                      )}
                      <input
                        type="file"
                        accept=".pdf,.docx,.xlsx"
                        onChange={(e) => handleUploadAsset(e, "document")}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Document Reference Code
                    </label>
                    <input
                      type="text"
                      value={contentForm.documentReference}
                      onChange={(e) =>
                        setContentForm({
                          ...contentForm,
                          documentReference: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white font-mono"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Executive Summary *
                </label>
                <textarea
                  rows={2}
                  value={contentForm.summary}
                  onChange={(e) =>
                    setContentForm({ ...contentForm, summary: e.target.value })
                  }
                  className="w-full p-3 border border-gray-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Full Detailed Description
                </label>
                <textarea
                  rows={4}
                  value={contentForm.body}
                  onChange={(e) =>
                    setContentForm({ ...contentForm, body: e.target.value })
                  }
                  className="w-full p-3 border border-gray-300 rounded-xl"
                />
              </div>

              <LocalizedAndWoredaFields
                woredas={woredas}
                woredaId={contentForm.woredaId}
                onWoredaChange={(wId) =>
                  setContentForm((prev) => ({ ...prev, woredaId: wId }))
                }
                translations={contentForm.translations}
                onTranslationsChange={(nextTranslations) =>
                  setContentForm((prev) => ({
                    ...prev,
                    translations: nextTranslations,
                  }))
                }
              />

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingContent}
                  onClick={() => handleSave("DRAFT")}
                  className="px-4 py-2 rounded-xl border border-gray-300 hover:bg-gray-50 text-[#141414] font-bold cursor-pointer"
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={savingContent}
                  onClick={() => handleSave("PENDING_REVIEW")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer transition shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  Submit for Peer Review
                </button>
                {canDirectPublish && !hasPeerReviewer ? (
                  <button
                    type="button"
                    disabled={savingContent}
                    onClick={() => handleSave("PUBLISHED")}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0F1117] hover:bg-black text-white font-extrabold cursor-pointer transition border border-zinc-700"
                  >
                    {savingContent ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Publish Live Now
                  </button>
                ) : (
                  <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl">
                    4-Eyes Policy Active: Colleague review required before live publish
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Directory Record"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}"? This action cannot be undone.`
            : ""
        }
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
