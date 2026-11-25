import React, { useState, useEffect, useCallback } from "react";
import {
  Building2,
  Briefcase,
  Compass,
  FileText,
  Image as ImageIcon,
  Plus,
  Upload,
  Edit3,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Loader2,
  X,
  Search,
  Phone,
  Mail,
  MapPin,
  ExternalLink,
  Send,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

export default function DirectoryAndMediaPage({ activeModule = "offices" }) {
  const { user } = useAuth();
  const canDirectPublish =
    user?.role === "SUPER_ADMIN" || user?.role === "APPROVER";

  const [offices, setOffices] = useState([]);
  const [contents, setContents] = useState([]);
  const [mediaAssets, setMediaAssets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState(null);

  // =========================================================================
  // 1. GOVERNMENT OFFICES MODAL STATE
  // =========================================================================
  const [officeModalOpen, setOfficeModalOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState(null);
  const [savingOffice, setSavingOffice] = useState(false);
  const [officeForm, setOfficeForm] = useState({
    officeName: "",
    sectorCategory: "Economic Sector",
    headName: "",
    description: "",
    responsibilities: "",
    address: "Main Administration Plaza, Hosaena",
    phone: "+251 46 555 2000",
    email: "",
    status: "ACTIVE",
  });

  // =========================================================================
  // 2. DIRECTORY CONTENT MODAL STATE (SERVICES, TOURISM/CULTURE, DOCUMENTS)
  // =========================================================================
  const [contentModalOpen, setContentModalOpen] = useState(false);
  const [editingContent, setEditingContent] = useState(null);
  const [savingContent, setSavingContent] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);

  const [contentForm, setContentForm] = useState({
    title: "",
    summary: "",
    body: "",
    contentType: "SERVICE",
    departmentId: "",
    coverMediaId: null,
    coverImageUrl: "",
    // Service extension fields
    serviceFee: "Free of Charge",
    processingTime: "Same Day",
    eligibility: "All residents of Hadiya Zone",
    requiredDocuments: "",
    procedureSteps: "",
    serviceLocation: "Main Administration Plaza, Hosaena",
    contactPhone: "+251 46 555 2000",
    // Tourism & Culture extension fields
    cultureType: "CULTURE",
    location: "Hosaena, Hadiya Zone",
    visitorHighlights: "",
    historicalInformation: "",
    visitingInformation: "",
    // Document extension fields
    fileMediaId: null,
    fileUrl: "",
    fileName: "",
    documentReference: `HZ-DOC-${new Date().getFullYear()}`,
  });

  // =========================================================================
  // FETCH ALL DIRECTORY & MEDIA DATA FROM MYSQL
  // =========================================================================
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [offRes, cntRes, medRes] = await Promise.allSettled([
        portalApi.getOffices(),
        portalApi.getAdminContents(),
        portalApi.getMediaLibrary(),
      ]);

      if (offRes.status === "fulfilled") {
        setOffices(offRes.value.data?.data || []);
      }
      if (cntRes.status === "fulfilled") {
        setContents(cntRes.value.data?.data || []);
      }
      if (medRes.status === "fulfilled") {
        setMediaAssets(medRes.value.data?.data || []);
      }
    } catch (err) {
      console.error("Error loading directory and media records:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setSearch("");
    setFeedback(null);
    loadData();
  }, [activeModule, loadData]);

  // =========================================================================
  // OFFICE CRUD HANDLERS
  // =========================================================================
  const openCreateOfficeModal = () => {
    setEditingOffice(null);
    setFeedback(null);
    setOfficeForm({
      officeName: "",
      sectorCategory: "Economic Sector",
      headName: "",
      description: "",
      responsibilities: "",
      address: "Main Administration Plaza, Hosaena",
      phone: "+251 46 555 2000",
      email: "",
      status: "ACTIVE",
    });
    setOfficeModalOpen(true);
  };

  const openEditOfficeModal = (off) => {
    setEditingOffice(off);
    setFeedback(null);
    setOfficeForm({
      officeName: off.office_name || "",
      sectorCategory: off.sector_category || "Economic Sector",
      headName: off.head_name || "",
      description: off.description || "",
      responsibilities: off.responsibilities || "",
      address: off.address || "Main Administration Plaza, Hosaena",
      phone: off.phone || "+251 46 555 2000",
      email: off.email || "",
      status: off.status || "ACTIVE",
    });
    setOfficeModalOpen(true);
  };

  const handleSaveOffice = async (e) => {
    e.preventDefault();
    if (!officeForm.officeName.trim()) {
      setFeedback({ type: "error", text: "Office Name is required." });
      return;
    }

    setSavingOffice(true);
    setFeedback(null);
    try {
      if (editingOffice) {
        await portalApi.updateOffice(editingOffice.id, officeForm);
      } else {
        await portalApi.createOffice(officeForm);
      }
      setOfficeModalOpen(false);
      setFeedback({
        type: "success",
        text: `Sector office "${officeForm.officeName}" saved to MySQL.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          "Failed to save government sector office.",
      });
    } finally {
      setSavingOffice(false);
    }
  };

  // =========================================================================
  // MEDIA & DOCUMENT UPLOAD HANDLER
  // =========================================================================
  const handleFileUpload = async (e, isDocument = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", contentForm.title || file.name);
      fd.append("mediaCategory", isDocument ? "Document" : "Gallery");
      fd.append("category", isDocument ? "Document" : "Gallery");

      const res = isDocument
        ? await portalApi.uploadDocument(fd)
        : await portalApi.uploadImage(fd);
      const uploaded = res.data?.data;

      if (uploaded) {
        const mediaId = uploaded.mediaId || uploaded.id;
        const filePath = uploaded.filePath || uploaded.file_path;
        const fileName = file.name || uploaded.fileName || uploaded.originalFileName;

        if (isDocument) {
          setContentForm((prev) => ({
            ...prev,
            title: prev.title || file.name.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " "),
            fileMediaId: mediaId,
            fileUrl: filePath,
            fileName: fileName,
          }));
        } else {
          setContentForm((prev) => ({
            ...prev,
            coverMediaId: mediaId,
            coverImageUrl: filePath,
          }));
        }
        setFeedback({
          type: "success",
          text: `Uploaded "${file.name}" successfully.`,
        });
        await loadData();
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          (isDocument
            ? "Document upload failed (Max 10MB PDF/DOCX/XLSX)."
            : "Image upload failed (Max 5MB JPG/PNG/WebP)."),
      });
    } finally {
      setUploadingFile(false);
      if (e.target) e.target.value = "";
    }
  };

  // =========================================================================
  // DIRECTORY CONTENT CRUD HANDLERS (SERVICES, TOURISM/CULTURE, DOCUMENTS)
  // =========================================================================
  const getTargetTypeForModule = () => {
    if (activeModule === "services") return "SERVICE";
    if (activeModule === "documents") return "DOCUMENT";
    return "TOURISM";
  };

  const openCreateContentModal = () => {
    const defaultType = getTargetTypeForModule();
    setEditingContent(null);
    setFeedback(null);
    setContentForm({
      title: "",
      summary: "",
      body: "",
      contentType: defaultType,
      departmentId: user?.departmentId || offices[0]?.id || "",
      coverMediaId: null,
      coverImageUrl: "",
      serviceFee: "Free of Charge",
      processingTime: "Same Day",
      eligibility: "All residents of Hadiya Zone",
      requiredDocuments:
        "1. Valid Resident Kebele ID\n2. Completed Application Form",
      procedureSteps:
        "Step 1: Submit required documents at Sector Desk\nStep 2: Verification & Approval",
      serviceLocation: "Main Administration Plaza, Hosaena",
      contactPhone: "+251 46 555 2000",
      cultureType: "CULTURE",
      location: "Hosaena, Hadiya Zone",
      visitorHighlights: "",
      historicalInformation: "",
      visitingInformation: "",
      fileMediaId: null,
      fileUrl: "",
      fileName: "",
      documentReference: `HZ-DOC-${new Date().getFullYear()}`,
    });
    setContentModalOpen(true);
  };

  const openEditContentModal = (item) => {
    setEditingContent(item);
    setFeedback(null);
    setContentForm({
      title: item.title || "",
      summary: item.summary || "",
      body: item.body || "",
      contentType: item.content_type || getTargetTypeForModule(),
      departmentId: item.department_id || offices[0]?.id || "",
      coverMediaId: item.cover_media_id || null,
      coverImageUrl: item.cover_image_url || "",
      serviceFee: item.service_fee || "Free of Charge",
      processingTime: item.processing_time || "Same Day",
      eligibility: item.eligibility || "All residents of Hadiya Zone",
      requiredDocuments: item.required_documents || "",
      procedureSteps: item.procedure_steps || "",
      serviceLocation:
        item.service_location || "Main Administration Plaza, Hosaena",
      contactPhone: item.contact_phone || "+251 46 555 2000",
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
      fileMediaId: item.file_media_id || null,
      fileUrl: item.file_url || item.document_url || "",
      fileName:
        item.document_file_name ||
        (item.document_url || item.file_url || "").split("/").pop() ||
        "",
      documentReference:
        item.document_reference || `HZ-DOC-${new Date().getFullYear()}`,
    });
    setContentModalOpen(true);
  };

  const handleSaveDirectoryContent = async (targetStatus) => {
    if (!contentForm.title.trim()) {
      setFeedback({ type: "error", text: "Title is required." });
      return;
    }

    if (
      contentForm.contentType === "DOCUMENT" &&
      !contentForm.fileMediaId &&
      !contentForm.fileUrl &&
      !editingContent
    ) {
      setFeedback({
        type: "error",
        text: "Please upload an official PDF/Document file first.",
      });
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
        departmentId: contentForm.departmentId || offices[0]?.id || null,
        responsibleDepartmentId:
          contentForm.departmentId || offices[0]?.id || null,
        coverMediaId: contentForm.coverMediaId || null,
        status: targetStatus,
        superAdminOverridePublish: targetStatus === "PUBLISHED",
        submitForReview: targetStatus === "PENDING_REVIEW",
        // Service fields
        serviceFee: contentForm.serviceFee,
        processingTime: contentForm.processingTime,
        eligibility: contentForm.eligibility,
        requiredDocuments: contentForm.requiredDocuments,
        procedureSteps: contentForm.procedureSteps,
        serviceLocation: contentForm.serviceLocation,
        contactPhone: contentForm.contactPhone,
        // Tourism & Culture fields
        cultureType: contentForm.cultureType,
        location: contentForm.location,
        visitorHighlights: contentForm.visitorHighlights,
        highlights: contentForm.visitorHighlights,
        historicalInformation: contentForm.historicalInformation,
        visitingInformation: contentForm.visitingInformation,
        // Document fields
        fileMediaId: contentForm.fileMediaId,
        documentReference: contentForm.documentReference,
      };

      const res = editingContent
        ? await portalApi.updateContent(editingContent.id, payload)
        : await portalApi.createContent(payload);

      const savedStatus = res.data?.data?.status || res.data?.status || targetStatus;
      setContentModalOpen(false);
      setFeedback({
        type: "success",
        text:
          savedStatus === "PUBLISHED"
            ? `Record "${contentForm.title}" published live on the public website.`
            : savedStatus === "PENDING_REVIEW"
              ? `Record "${contentForm.title}" submitted for approval (PENDING_REVIEW). It will display on the public website once approved.`
              : `Record "${contentForm.title}" saved with status ${savedStatus}.`,
      });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to save directory record.",
      });
    } finally {
      setSavingContent(false);
    }
  };

  const handleDeleteContent = async (item) => {
    if (!window.confirm(`Delete "${item.title}" permanently?`)) return;
    try {
      await portalApi.deleteContent(item.id);
      setFeedback({ type: "success", text: `"${item.title}" deleted.` });
      await loadData();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to delete item.",
      });
    }
  };

  // =========================================================================
  // VIEW 1: GOVERNMENT OFFICES (`offices`)
  // =========================================================================
  if (activeModule === "offices") {
    const filteredOffices = offices.filter(
      (o) =>
        !search.trim() ||
        o.office_name?.toLowerCase().includes(search.toLowerCase()) ||
        o.sector_category?.toLowerCase().includes(search.toLowerCase()) ||
        o.head_name?.toLowerCase().includes(search.toLowerCase()),
    );

    return (
      <div className="space-y-5 pb-10">
        {/* Header */}
        <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="relative z-10">
            <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
              Zone Directory
            </span>
            <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
              Government Sector Offices ({offices.length})
            </h1>
            <p className="text-sm text-stone-600 mt-1 font-normal">
              Manage official zone bureaus, department heads, mandates, and
              public contact details.
            </p>
          </div>
          {user?.role === "SUPER_ADMIN" && (
            <button
              type="button"
              onClick={openCreateOfficeModal}
              className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-400" />
              Add Sector Office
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

        {/* Search Bar */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm flex items-center justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search office name, sector, or head..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <span className="text-xs font-bold text-gray-500 hidden sm:inline">
            Showing {filteredOffices.length} departments
          </span>
        </div>

        {/* Offices Grid */}
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs">Loading sector offices...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredOffices.map((off) => (
              <div
                key={off.id}
                className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="px-2.5 py-1 rounded-md bg-red-50 text-red-700 text-[10px] font-extrabold uppercase tracking-wider">
                      {off.sector_category || "Economic Sector"}
                    </span>
                    <span
                      className={`text-[10px] font-extrabold px-2.5 py-0.5 rounded-full uppercase ${
                        off.status === "ACTIVE"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-gray-100 text-gray-600"
                      }`}
                    >
                      {off.status}
                    </span>
                  </div>

                  <h3 className="text-sm font-extrabold text-[#141414]">
                    {off.office_name}
                  </h3>
                  <p className="text-xs text-gray-500 mt-1.5 line-clamp-2 leading-relaxed">
                    {off.description ||
                      "Official Hadiya Zone Administration sector department."}
                  </p>

                  <div className="mt-4 space-y-1 text-[11px] text-gray-500">
                    {off.phone && (
                      <div className="flex items-center gap-1.5">
                        <Phone className="w-3.5 h-3.5 text-red-600" />
                        <span>{off.phone}</span>
                      </div>
                    )}
                    {off.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-red-600" />
                        <span className="truncate">{off.email}</span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                  <span className="text-gray-600 font-semibold truncate">
                    {off.head_name || "Department Head"}
                  </span>
                  {user?.role === "SUPER_ADMIN" && (
                    <button
                      type="button"
                      onClick={() => openEditOfficeModal(off)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#141414] font-bold transition"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Create / Edit Office Modal */}
        {officeModalOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-200 my-8">
              <div className="bg-[#141414] text-white px-6 py-4 flex items-center justify-between">
                <h3 className="text-sm font-extrabold">
                  {editingOffice
                    ? "Update Government Sector Office"
                    : "Create New Sector Office"}
                </h3>
                <button
                  type="button"
                  onClick={() => setOfficeModalOpen(false)}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleSaveOffice}
                className="p-6 space-y-3.5 text-xs"
              >
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Official Office / Bureau Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={officeForm.officeName}
                    onChange={(e) =>
                      setOfficeForm({
                        ...officeForm,
                        officeName: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Sector Category
                    </label>
                    <select
                      value={officeForm.sectorCategory}
                      onChange={(e) =>
                        setOfficeForm({
                          ...officeForm,
                          sectorCategory: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    >
                      <option value="Economic Sector">Economic Sector</option>
                      <option value="Social & Communication">
                        Social & Communication
                      </option>
                      <option value="Governance & Technology">
                        Governance & Technology
                      </option>
                      <option value="Infrastructure & Urban">
                        Infrastructure & Urban
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Department Head Name
                    </label>
                    <input
                      type="text"
                      value={officeForm.headName}
                      onChange={(e) =>
                        setOfficeForm({
                          ...officeForm,
                          headName: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Office Mandate & Overview Description
                  </label>
                  <textarea
                    rows={3}
                    value={officeForm.description}
                    onChange={(e) =>
                      setOfficeForm({
                        ...officeForm,
                        description: e.target.value,
                      })
                    }
                    className="w-full p-3 border border-gray-300 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Core Responsibilities
                  </label>
                  <textarea
                    rows={2}
                    value={officeForm.responsibilities}
                    onChange={(e) =>
                      setOfficeForm({
                        ...officeForm,
                        responsibilities: e.target.value,
                      })
                    }
                    className="w-full p-3 border border-gray-300 rounded-xl"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Telephone
                    </label>
                    <input
                      type="text"
                      value={officeForm.phone}
                      onChange={(e) =>
                        setOfficeForm({ ...officeForm, phone: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Official Email
                    </label>
                    <input
                      type="email"
                      value={officeForm.email}
                      onChange={(e) =>
                        setOfficeForm({ ...officeForm, email: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Physical Address
                    </label>
                    <input
                      type="text"
                      value={officeForm.address}
                      onChange={(e) =>
                        setOfficeForm({
                          ...officeForm,
                          address: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      value={officeForm.status}
                      onChange={(e) =>
                        setOfficeForm({ ...officeForm, status: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                    >
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="INACTIVE">INACTIVE</option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-3 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setOfficeModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={savingOffice}
                    className="px-5 py-2 rounded-xl bg-[#0F1117] hover:bg-black text-white font-extrabold inline-flex items-center gap-2 border border-zinc-700 cursor-pointer"
                  >
                    {savingOffice && (
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-red-500" />
                    )}
                    Save Office
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: CENTRAL MEDIA LIBRARY (`media`)
  // =========================================================================
  if (activeModule === "media") {
    const filteredMedia = mediaAssets.filter(
      (m) =>
        !search.trim() ||
        m.title?.toLowerCase().includes(search.toLowerCase()) ||
        m.media_category?.toLowerCase().includes(search.toLowerCase()) ||
        m.file_type?.toLowerCase().includes(search.toLowerCase()),
    );

    return (
      <div className="space-y-5 pb-10">
        <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="relative z-10">
            <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
              Files & Repository
            </span>
            <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
              Central Media & Photo Library ({mediaAssets.length})
            </h1>
            <p className="text-sm text-stone-600 mt-1 font-normal">
              Upload official photographs (Max 5MB) and PDF documents (Max 10MB)
              stored in your local server repository.
            </p>
          </div>

          <div className="relative z-10 flex flex-wrap items-center gap-2.5 shrink-0">
            <label className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium cursor-pointer shadow-sm transition">
              {uploadingFile ? (
                <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
              ) : (
                <Upload className="w-4 h-4 text-amber-400" />
              )}
              <span>Upload Image</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => handleFileUpload(e, false)}
                className="hidden"
              />
            </label>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#141414] text-xs font-extrabold cursor-pointer transition">
              <FileText className="w-4 h-4 text-rose-600" />
              <span>Upload PDF/Doc</span>
              <input
                type="file"
                accept=".pdf,.doc,.docx,.xls,.xlsx"
                onChange={(e) => handleFileUpload(e, true)}
                className="hidden"
              />
            </label>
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
            <button type="button" onClick={() => setFeedback(null)}>
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Search */}
        <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm flex items-center justify-between">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search file title, category, or format..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <span className="text-xs font-bold text-gray-500 hidden sm:inline">
            {filteredMedia.length} files stored
          </span>
        </div>

        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-red-600" />
            <span className="text-xs">Loading media repository...</span>
          </div>
        ) : filteredMedia.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center px-4">
            <ImageIcon className="w-8 h-8 text-gray-300 mx-auto mb-2" />
            <p className="text-sm font-bold text-[#141414]">
              No media assets uploaded yet
            </p>
            <p className="text-xs text-gray-500 mt-1">
              Use the "Upload Image" or "Upload PDF/Doc" buttons above to add
              files.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {filteredMedia.map((asset) => (
              <div
                key={asset.id}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between"
              >
                {["PDF", "DOC", "DOCX", "XLS", "XLSX"].includes(
                  (asset.file_type || "").toUpperCase(),
                ) ? (
                  <div className="h-40 bg-[#FFF1F2] flex flex-col items-center justify-center text-rose-700 p-4 border-b border-gray-100">
                    <FileText className="w-10 h-10 mb-1.5" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">
                      {asset.file_type} Document
                    </span>
                  </div>
                ) : (
                  <img
                    src={getMediaUrl(asset.file_path)}
                    alt={asset.title}
                    className="w-full h-40 object-cover border-b border-gray-100"
                  />
                )}
                <div className="p-3.5">
                  <p className="text-xs font-extrabold text-[#141414] truncate">
                    {asset.title}
                  </p>
                  <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
                    <span>
                      {asset.file_type} •{" "}
                      {Math.max(
                        1,
                        Math.round((asset.file_size || 1024) / 1024),
                      )}{" "}
                      KB
                    </span>
                    <a
                      href={getMediaUrl(asset.file_path)}
                      target="_blank"
                      rel="noreferrer"
                      className="text-red-600 font-bold inline-flex items-center gap-0.5 hover:underline"
                    >
                      Open <ExternalLink className="w-2.5 h-2.5" />
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: PUBLIC SERVICES (`services`), TOURISM & CULTURE (`tourism`), OR DOCUMENTS (`documents`)
  // =========================================================================
  const targetType = getTargetTypeForModule();

  const moduleItems = contents.filter((c) => {
    const matchesModule =
      targetType === "TOURISM"
        ? c.content_type === "TOURISM" || c.content_type === "CULTURE"
        : c.content_type === targetType;

    const matchesSearch =
      !search.trim() ||
      c.title?.toLowerCase().includes(search.toLowerCase()) ||
      c.summary?.toLowerCase().includes(search.toLowerCase()) ||
      c.office_name?.toLowerCase().includes(search.toLowerCase());

    return matchesModule && matchesSearch;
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
      {/* Header */}
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative z-10">
          <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
            Directory & Citizen Resources
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            {headerTitle}
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">{headerSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={openCreateContentModal}
          className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition shrink-0 cursor-pointer"
        >
          <Plus className="w-4 h-4 text-amber-400" />
          Add New Record
        </button>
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

      {/* Search & Table */}
      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-gray-100 flex items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, summary, or department..."
              className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>
          <span className="text-xs font-bold text-gray-500 hidden sm:inline">
            {moduleItems.length} records
          </span>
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
              Click "Add New Record" above to create your first entry.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 text-[11px] font-bold uppercase tracking-wider text-gray-500 border-b border-gray-200">
                  <th className="py-3.5 px-5">Title & Overview</th>
                  <th className="py-3.5 px-4">
                    {activeModule === "documents" ? "Attached File" : "Type"}
                  </th>
                  <th className="py-3.5 px-4">Sector Office</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-xs">
                {moduleItems.map((item) => (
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
                              : "bg-gray-100 text-gray-700"
                        }`}
                      >
                        {item.status?.replace("_", " ")}
                      </span>
                    </td>
                    <td className="py-4 px-5 text-right whitespace-nowrap space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditContentModal(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#141414] font-bold transition"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      {(user?.role === "SUPER_ADMIN" ||
                        item.status !== "PUBLISHED") && (
                        <button
                          type="button"
                          onClick={() => handleDeleteContent(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Directory Content Modal */}
      {contentModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-gray-200 my-8">
            <div className="bg-[#141414] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editingContent ? "Update Record" : "Create New Record"}
              </h3>
              <button
                type="button"
                onClick={() => setContentModalOpen(false)}
                className="text-gray-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs max-h-[78vh] overflow-y-auto">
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
                      <option value="CULTURE">Culture & History</option>
                    </select>
                  </div>
                )}

                <div
                  className={activeModule === "tourism" ? "" : "sm:col-span-2"}
                >
                  <label className="block font-bold text-gray-700 mb-1">
                    Responsible Sector Office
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

              {/* Cover Photo Upload (for Services & Tourism/Culture) */}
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
                      <p className="font-bold text-[#141414]">
                        Cover Photograph
                      </p>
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
                      onChange={(e) => handleFileUpload(e, false)}
                      className="hidden"
                    />
                  </label>
                </div>
              )}

              {/* Service Specific Fields */}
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
                </div>
              )}

              {/* Tourism & Culture Specific Fields */}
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
                  </div>
                </div>
              )}

              {/* Document Specific Fields */}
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
                        accept=".pdf,.doc,.docx,.xls,.xlsx"
                        onChange={(e) => handleFileUpload(e, true)}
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

              <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setContentModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={savingContent}
                  onClick={() => handleSaveDirectoryContent("PENDING_REVIEW")}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold cursor-pointer transition shadow-xs"
                >
                  <Send className="w-3.5 h-3.5" />
                  Submit for Approval
                </button>
                {canDirectPublish && (
                  <button
                    type="button"
                    disabled={savingContent}
                    onClick={() => handleSaveDirectoryContent("PUBLISHED")}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#0F1117] hover:bg-black text-white font-extrabold cursor-pointer transition border border-zinc-700"
                  >
                    {savingContent ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    )}
                    Publish Live Now
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
