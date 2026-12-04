import React, { useEffect, useState, useCallback } from "react";
import {
  Plus,
  Edit3,
  Trash2,
  Upload,
  Loader2,
  CheckCircle2,
  AlertCircle,
  X,
  Languages,
  BookOpen,
  Image as ImageIcon,
  ArrowUpDown,
  Link2,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../services/api";
import ConfirmModal from "../../components/common/ConfirmModal";
import { formatEcDateTime } from "../../utils/ethiopianCalendar";

const LAYOUT_OPTIONS = [
  { value: "IMAGE_RIGHT", label: "Text Left + Photo Right" },
  { value: "IMAGE_LEFT", label: "Photo Left + Text Right" },
  { value: "SPLIT_TWO_COLUMN", label: "Two-Column Split (e.g. Vision & Mission)" },
  { value: "TEXT_ONLY", label: "Full-Width Editorial Text" },
];

const EMPTY_LANG_CONTENT = () => ({
  eyebrow: "",
  title: "",
  body: "",
  secondaryEyebrow: "",
  secondaryTitle: "",
  secondaryBody: "",
  highlights: [],
  links: [],
});

const EMPTY_FORM = () => ({
  layoutType: "IMAGE_RIGHT",
  sortOrder: 10,
  status: "PUBLISHED",
  coverMediaId: null,
  fallbackImageUrl: "",
  imagePreviewUrl: "",
  en: EMPTY_LANG_CONTENT(),
  am: EMPTY_LANG_CONTENT(),
  hdy: EMPTY_LANG_CONTENT(),
});

export default function AboutManagementPage() {
  const [sections, setSections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [activeLangTab, setActiveLangTab] = useState("en");
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);
  const [uploadingImg, setUploadingImg] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadSections = useCallback(async () => {
    setLoading(true);
    try {
      const res = await portalApi.getAdminAboutSections();
      setSections(Array.isArray(res.data?.data) ? res.data.data : []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load About Page sections.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSections();
  }, [loadSections]);

  const openCreateModal = () => {
    const maxOrder = sections.reduce(
      (max, item) => Math.max(max, Number(item.sort_order || 0)),
      0,
    );
    setEditingItem(null);
    setActiveLangTab("en");
    setModalError("");
    setFormData({
      ...EMPTY_FORM(),
      sortOrder: maxOrder + 1,
    });
    setModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setActiveLangTab("en");
    setModalError("");
    const trAm = item.translations?.am || {};
    const trHdy = item.translations?.hdy || {};
    setFormData({
      layoutType: item.layout_type || "IMAGE_RIGHT",
      sortOrder: Number(item.sort_order ?? 1),
      status: item.status || "PUBLISHED",
      coverMediaId: item.cover_media_id || null,
      fallbackImageUrl: item.fallback_image_url || "",
      imagePreviewUrl: item.image_url || "",
      en: {
        eyebrow: item.eyebrow || "",
        title: item.title || "",
        body: item.body || "",
        secondaryEyebrow: item.secondary_eyebrow || "",
        secondaryTitle: item.secondary_title || "",
        secondaryBody: item.secondary_body || "",
        highlights: Array.isArray(item.highlights) ? item.highlights : [],
        links: Array.isArray(item.links) ? item.links : [],
      },
      am: {
        eyebrow: trAm.eyebrow || "",
        title: trAm.title || "",
        body: trAm.body || "",
        secondaryEyebrow: trAm.secondaryEyebrow || "",
        secondaryTitle: trAm.secondaryTitle || "",
        secondaryBody: trAm.secondaryBody || "",
        highlights: Array.isArray(trAm.highlights) ? trAm.highlights : [],
        links: Array.isArray(trAm.links) ? trAm.links : [],
      },
      hdy: {
        eyebrow: trHdy.eyebrow || "",
        title: trHdy.title || "",
        body: trHdy.body || "",
        secondaryEyebrow: trHdy.secondaryEyebrow || "",
        secondaryTitle: trHdy.secondaryTitle || "",
        secondaryBody: trHdy.secondaryBody || "",
        highlights: Array.isArray(trHdy.highlights) ? trHdy.highlights : [],
        links: Array.isArray(trHdy.links) ? trHdy.links : [],
      },
    });
    setModalOpen(true);
  };

  const updateLangField = (langKey, field, val) => {
    setFormData((prev) => ({
      ...prev,
      [langKey]: {
        ...prev[langKey],
        [field]: val,
      },
    }));
  };

  const addHighlight = (langKey) => {
    setFormData((prev) => ({
      ...prev,
      [langKey]: {
        ...prev[langKey],
        highlights: [...(prev[langKey].highlights || []), { value: "", label: "" }],
      },
    }));
  };

  const updateHighlight = (langKey, idx, field, val) => {
    setFormData((prev) => {
      const next = [...(prev[langKey].highlights || [])];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, [langKey]: { ...prev[langKey], highlights: next } };
    });
  };

  const removeHighlight = (langKey, idx) => {
    setFormData((prev) => ({
      ...prev,
      [langKey]: {
        ...prev[langKey],
        highlights: (prev[langKey].highlights || []).filter((_, i) => i !== idx),
      },
    }));
  };

  const addLink = (langKey) => {
    setFormData((prev) => ({
      ...prev,
      [langKey]: {
        ...prev[langKey],
        links: [...(prev[langKey].links || []), { label: "", url: "" }],
      },
    }));
  };

  const updateLink = (langKey, idx, field, val) => {
    setFormData((prev) => {
      const next = [...(prev[langKey].links || [])];
      next[idx] = { ...next[idx], [field]: val };
      return { ...prev, [langKey]: { ...prev[langKey], links: next } };
    });
  };

  const removeLink = (langKey, idx) => {
    setFormData((prev) => ({
      ...prev,
      [langKey]: {
        ...prev[langKey],
        links: (prev[langKey].links || []).filter((_, i) => i !== idx),
      },
    }));
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImg(true);
    setModalError("");
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", `About Section: ${formData.en.title || file.name}`);
      fd.append("mediaCategory", "About");
      const res = await portalApi.uploadAboutImage(fd);
      const media = res.data?.data;
      if (media?.id) {
        setFormData((prev) => ({
          ...prev,
          coverMediaId: media.id,
          imagePreviewUrl: media.filePath || media.file_path || "",
        }));
      }
    } catch (err) {
      setModalError(
        err.response?.data?.message || "Image upload failed (JPG/PNG/WebP max 5MB).",
      );
    } finally {
      setUploadingImg(false);
      e.target.value = "";
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setModalError("");
    if (!formData.en.title.trim() || !formData.en.body.trim()) {
      setActiveLangTab("en");
      setModalError("English heading title and body content are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        layoutType: formData.layoutType,
        sortOrder: Number(formData.sortOrder) || 0,
        status: formData.status,
        coverMediaId: formData.coverMediaId,
        fallbackImageUrl: formData.fallbackImageUrl || null,
        eyebrow: formData.en.eyebrow,
        title: formData.en.title,
        body: formData.en.body,
        secondaryEyebrow: formData.en.secondaryEyebrow,
        secondaryTitle: formData.en.secondaryTitle,
        secondaryBody: formData.en.secondaryBody,
        highlights: formData.en.highlights,
        links: formData.en.links,
        translations: {
          am: formData.am,
          hdy: formData.hdy,
        },
      };

      if (editingItem) {
        await portalApi.updateAboutSection(editingItem.id, payload);
        setFeedback({ type: "success", text: `Updated section "${formData.en.title}".` });
      } else {
        await portalApi.createAboutSection(payload);
        setFeedback({ type: "success", text: `Created section "${formData.en.title}".` });
      }
      setModalOpen(false);
      await loadSections();
    } catch (err) {
      setModalError(err.response?.data?.message || "Could not save About section.");
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await portalApi.deleteAboutSection(deleteTarget.id);
      setFeedback({
        type: "success",
        text: `Deleted About section "${deleteTarget.title}".`,
      });
      setDeleteTarget(null);
      await loadSections();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to delete About section.",
      });
    } finally {
      setDeleting(false);
    }
  };

  const langEntry = formData[activeLangTab] || EMPTY_LANG_CONTENT();

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-5 sm:p-6 shadow-xs">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#971A28]">
            <BookOpen size={13} />
            <span>MULTILINGUAL ABOUT PAGE STUDIO</span>
          </span>
          <h1 className="mt-1 text-2xl font-semibold text-stone-900 tracking-tight">
            About Hadiya Zone Content
          </h1>
          <p className="mt-1 text-xs text-stone-500">
            Create, reorder, and translate all public About Us sections in English, አማርኛ (Amharic), and Hadiyyisa.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 rounded-full bg-[#971A28] hover:bg-[#7E1420] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition cursor-pointer shrink-0"
        >
          <Plus size={15} />
          <span>Add About Section</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 rounded-2xl border p-4 text-sm font-medium ${
            feedback.type === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-800"
              : "border-rose-200 bg-rose-50 text-rose-700"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 size={17} className="shrink-0" />
          ) : (
            <AlertCircle size={17} className="shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Sections List */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center text-stone-400 gap-2.5">
          <Loader2 className="w-6 h-6 animate-spin text-rose-600" />
          <span className="text-sm">Loading About Page sections...</span>
        </div>
      ) : sections.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-stone-300 bg-white p-12 text-center text-sm text-stone-500">
          No About Page sections created yet. Click &ldquo;Add About Section&rdquo; above to publish content.
        </div>
      ) : (
        <div className="space-y-3">
          {sections.map((sec) => {
            const hasAm = Boolean(sec.translations?.am?.title || sec.translations?.am?.body);
            const hasHdy = Boolean(sec.translations?.hdy?.title || sec.translations?.hdy?.body);
            const imgSrc = sec.image_url ? getMediaUrl(sec.image_url) : "";

            return (
              <div
                key={sec.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-3xl border border-stone-200 bg-white p-5 shadow-2xs transition hover:border-stone-300"
              >
                <div className="flex items-start gap-4 min-w-0 flex-1">
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-2xl border border-stone-200 bg-stone-100 flex items-center justify-center">
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt={sec.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <ImageIcon size={20} className="text-stone-400" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-bold text-stone-700">
                        <ArrowUpDown size={10} /> Order #{sec.sort_order}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                          sec.status === "PUBLISHED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {sec.status}
                      </span>
                      <span className="rounded-full bg-stone-100 px-2.5 py-0.5 text-[10px] font-semibold text-stone-600">
                        {LAYOUT_OPTIONS.find((l) => l.value === sec.layout_type)?.label || sec.layout_type}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-stone-500">
                        <Languages size={11} className="text-[#971A28]" />
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-stone-800">EN</span>
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            hasAm ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-400"
                          }`}
                        >
                          አማ
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 ${
                            hasHdy ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-400"
                          }`}
                        >
                          HD
                        </span>
                      </span>
                    </div>

                    {sec.eyebrow && (
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#971A28]">
                        {sec.eyebrow}
                      </p>
                    )}
                    <h3 className="text-base font-bold text-stone-900 truncate">
                      {sec.title}
                    </h3>
                    <p className="text-xs text-stone-500 line-clamp-2">{sec.body}</p>
                    {sec.updated_at && (
                      <p className="text-[10px] text-stone-400">
                        Updated {formatEcDateTime(sec.updated_at)}
                        {sec.updater_name ? ` by ${sec.updater_name}` : ""}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(sec)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-stone-50 hover:bg-stone-100 px-3.5 py-2 text-xs font-bold text-stone-800 transition cursor-pointer"
                  >
                    <Edit3 size={13} />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(sec)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 px-3 py-2 text-xs font-bold text-rose-700 transition cursor-pointer"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 overflow-y-auto"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="my-6 max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-stone-200 bg-white shadow-2xl"
          >
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-stone-200 bg-[#FAF8F5] px-6 py-4">
              <div>
                <h2 className="text-lg font-extrabold text-stone-900">
                  {editingItem ? "Edit About Section" : "Create About Section"}
                </h2>
                <p className="text-xs text-stone-500">
                  Supports English, አማርኛ (Amharic), and Hadiyyisa translations.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-200 hover:text-stone-700 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-5 p-6 text-xs">
              {modalError && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
                  <AlertCircle size={15} className="shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              {/* Layout, Order, Status */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="mb-1 block font-bold uppercase text-stone-600">
                    Section Layout
                  </label>
                  <select
                    value={formData.layoutType}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, layoutType: e.target.value }))
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                  >
                    {LAYOUT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block font-bold uppercase text-stone-600">
                    Display Order
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.sortOrder}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, sortOrder: e.target.value }))
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                  />
                </div>

                <div>
                  <label className="mb-1 block font-bold uppercase text-stone-600">
                    Visibility
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData((prev) => ({ ...prev, status: e.target.value }))
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                  >
                    <option value="PUBLISHED">Published (Live)</option>
                    <option value="DRAFT">Draft (Hidden)</option>
                  </select>
                </div>
              </div>

              {/* Section Photo */}
              {formData.layoutType !== "SPLIT_TWO_COLUMN" &&
                formData.layoutType !== "TEXT_ONLY" && (
                  <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-3.5">
                    <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-stone-200 bg-white flex items-center justify-center">
                      {formData.imagePreviewUrl ? (
                        <img
                          src={getMediaUrl(formData.imagePreviewUrl)}
                          alt="Section preview"
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ImageIcon size={20} className="text-stone-400" />
                      )}
                    </div>
                    <div className="flex-1 space-y-1.5">
                      <p className="font-bold text-stone-800">Section Feature Photo</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="inline-flex items-center gap-1.5 rounded-full bg-white border border-stone-300 hover:bg-stone-100 px-3.5 py-1.5 font-bold text-stone-700 cursor-pointer transition">
                          {uploadingImg ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Upload size={13} className="text-[#971A28]" />
                          )}
                          <span>{uploadingImg ? "Uploading..." : "Upload Photo"}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleImageUpload}
                            className="hidden"
                          />
                        </label>
                        {(formData.coverMediaId || formData.imagePreviewUrl) && (
                          <button
                            type="button"
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                coverMediaId: null,
                                fallbackImageUrl: "",
                                imagePreviewUrl: "",
                              }))
                            }
                            className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                          >
                            Remove Photo
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}

              {/* Language Tabs */}
              <div className="border-t border-stone-200 pt-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-bold uppercase text-stone-700">
                    <Languages size={15} className="text-[#971A28]" />
                    <span>Multilingual Content Editor</span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    {[
                      { code: "en", label: "English *" },
                      { code: "am", label: "አማርኛ (Amharic)" },
                      { code: "hdy", label: "Hadiyyisa (HD)" },
                    ].map((lang) => (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => setActiveLangTab(lang.code)}
                        className={`rounded-full px-3.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                          activeLangTab === lang.code
                            ? "bg-[#971A28] text-white shadow-xs"
                            : "bg-stone-100 text-stone-700 hover:bg-stone-200"
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 rounded-2xl border border-stone-200 bg-[#FAF8F5] p-4">
                  <div>
                    <label className="mb-1 block font-semibold text-stone-700">
                      Section Eyebrow / Tag ({activeLangTab.toUpperCase()})
                    </label>
                    <input
                      type="text"
                      value={langEntry.eyebrow}
                      onChange={(e) =>
                        updateLangField(activeLangTab, "eyebrow", e.target.value)
                      }
                      placeholder={
                        activeLangTab === "en"
                          ? "e.g. Overview, Our Vision, History & Culture"
                          : "Optional localized tag..."
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-stone-700">
                      Section Heading Title ({activeLangTab.toUpperCase()})
                      {activeLangTab === "en" ? " *" : ""}
                    </label>
                    <input
                      type="text"
                      value={langEntry.title}
                      onChange={(e) =>
                        updateLangField(activeLangTab, "title", e.target.value)
                      }
                      placeholder="Main section heading..."
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block font-semibold text-stone-700">
                      Body Paragraphs ({activeLangTab.toUpperCase()})
                      {activeLangTab === "en" ? " *" : ""}
                    </label>
                    <textarea
                      rows={4}
                      value={langEntry.body}
                      onChange={(e) =>
                        updateLangField(activeLangTab, "body", e.target.value)
                      }
                      placeholder="Separate paragraphs with a blank line (Enter twice)..."
                      className="w-full rounded-xl border border-gray-300 bg-white p-3"
                    />
                  </div>

                  {formData.layoutType === "SPLIT_TWO_COLUMN" && (
                    <div className="space-y-3 border-t border-stone-200 pt-3">
                      <p className="text-[11px] font-bold uppercase text-[#971A28]">
                        Second Column (e.g. Our Mission)
                      </p>
                      <input
                        type="text"
                        value={langEntry.secondaryEyebrow}
                        onChange={(e) =>
                          updateLangField(
                            activeLangTab,
                            "secondaryEyebrow",
                            e.target.value,
                          )
                        }
                        placeholder="Second column tag (e.g. Our Mission)"
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                      />
                      <input
                        type="text"
                        value={langEntry.secondaryTitle}
                        onChange={(e) =>
                          updateLangField(
                            activeLangTab,
                            "secondaryTitle",
                            e.target.value,
                          )
                        }
                        placeholder="Second column heading..."
                        className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2"
                      />
                      <textarea
                        rows={3}
                        value={langEntry.secondaryBody}
                        onChange={(e) =>
                          updateLangField(
                            activeLangTab,
                            "secondaryBody",
                            e.target.value,
                          )
                        }
                        placeholder="Second column paragraphs..."
                        className="w-full rounded-xl border border-gray-300 bg-white p-3"
                      />
                    </div>
                  )}

                  {/* Key Metrics / Stats */}
                  <div className="border-t border-stone-200 pt-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-stone-700">
                        Key Facts / Stats ({activeLangTab.toUpperCase()})
                      </span>
                      <button
                        type="button"
                        onClick={() => addHighlight(activeLangTab)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-300 px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <Plus size={12} /> Add Stat
                      </button>
                    </div>
                    {(langEntry.highlights || []).map((st, sIdx) => (
                      <div key={sIdx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={st.value}
                          onChange={(e) =>
                            updateHighlight(activeLangTab, sIdx, "value", e.target.value)
                          }
                          placeholder="Value (e.g. 13)"
                          className="w-1/3 rounded-xl border border-gray-300 bg-white px-3 py-1.5"
                        />
                        <input
                          type="text"
                          value={st.label}
                          onChange={(e) =>
                            updateHighlight(activeLangTab, sIdx, "label", e.target.value)
                          }
                          placeholder="Label (e.g. Woredas & Cities)"
                          className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={() => removeHighlight(activeLangTab, sIdx)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Action Links */}
                  <div className="border-t border-stone-200 pt-3 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1 font-semibold text-stone-700">
                        <Link2 size={12} /> Action Links ({activeLangTab.toUpperCase()})
                      </span>
                      <button
                        type="button"
                        onClick={() => addLink(activeLangTab)}
                        className="inline-flex items-center gap-1 rounded-lg bg-white border border-stone-300 px-2.5 py-1 text-[11px] font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        <Plus size={12} /> Add Link
                      </button>
                    </div>
                    {(langEntry.links || []).map((lnk, lIdx) => (
                      <div key={lIdx} className="flex items-center gap-2">
                        <input
                          type="text"
                          value={lnk.label}
                          onChange={(e) =>
                            updateLink(activeLangTab, lIdx, "label", e.target.value)
                          }
                          placeholder="Link text (e.g. Explore Tourism)"
                          className="flex-1 rounded-xl border border-gray-300 bg-white px-3 py-1.5"
                        />
                        <input
                          type="text"
                          value={lnk.url}
                          onChange={(e) =>
                            updateLink(activeLangTab, lIdx, "url", e.target.value)
                          }
                          placeholder="/tourism"
                          className="w-1/3 rounded-xl border border-gray-300 bg-white px-3 py-1.5 font-mono"
                        />
                        <button
                          type="button"
                          onClick={() => removeLink(activeLangTab, lIdx)}
                          className="rounded-lg p-1.5 text-rose-600 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-stone-200 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-full border border-stone-300 px-5 py-2 font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-full bg-[#971A28] hover:bg-[#7E1420] px-6 py-2 font-bold text-white shadow-xs transition disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 size={14} className="animate-spin" />}
                  <span>{editingItem ? "Save Changes" : "Create Section"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete About Section"
        message={`Are you sure you want to delete "${deleteTarget?.title}" from the About Us page? This cannot be undone.`}
        confirmLabel="Delete Section"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
