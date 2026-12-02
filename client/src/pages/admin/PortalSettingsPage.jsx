import React, { useState, useEffect } from "react";
import {
  Save,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Landmark,
  Image as ImageIcon,
  UserCheck,
  Globe,
  Trash2,
  Plus,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../services/api";

export default function PortalSettingsPage({ onSettingsUpdated }) {
  const [formData, setFormData] = useState({
    portalName: "",
    portalDescription: "",
    logoMediaId: null,
    logoUrl: "",
    heroMediaId: null,
    heroImageUrl: "",
    chiefAdminName: "",
    chiefAdminMessage: "",
    chiefAdminPhotoMediaId: null,
    chiefAdminPhotoUrl: "",
    contactEmail: "",
    contactPhone: "",
    secondaryPhone: "",
    contactAddress: "",
    facebookUrl: "",
    xUrl: "",
    youtubeUrl: "",
    telegramUrl: "",
  });
  const [heroImages, setHeroImages] = useState([]);
  const [deletingHeroId, setDeletingHeroId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingField, setUploadingField] = useState("");
  const [statusMsg, setStatusMsg] = useState(null);

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const res = await portalApi.getPortalSettings();
        const s = res.data?.data;
        if (s) {
          setFormData({
            portalName: s.portal_name || "",
            portalDescription: s.portal_description || "",
            logoMediaId: s.logo_media_id || null,
            logoUrl: s.logo_url || "",
            heroMediaId: s.hero_media_id || null,
            heroImageUrl: s.hero_image || "",
            chiefAdminName: s.chief_admin_name || "",
            chiefAdminMessage: s.chief_admin_message || "",
            chiefAdminPhotoMediaId: s.chief_admin_photo_media_id || null,
            chiefAdminPhotoUrl: s.chief_admin_photo || "",
            contactEmail: s.contact_email || "",
            contactPhone: s.contact_phone || "",
            secondaryPhone: s.secondary_phone || "",
            contactAddress: s.contact_address || "",
            facebookUrl: s.facebook_url || "",
            xUrl: s.x_url || "",
            youtubeUrl: s.youtube_url || "",
            telegramUrl: s.telegram_url || "",
          });
          setHeroImages(Array.isArray(s.hero_images) ? s.hero_images : []);
        }
      } catch (err) {
        console.error("Error fetching system settings:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const buildSettingsPayload = (overrides = {}) => ({
    portalName: formData.portalName,
    portalDescription: formData.portalDescription,
    logoMediaId: formData.logoMediaId,
    heroMediaId: formData.heroMediaId,
    chiefAdminName: formData.chiefAdminName,
    chiefAdminMessage: formData.chiefAdminMessage,
    chiefAdminPhotoMediaId: formData.chiefAdminPhotoMediaId,
    contactEmail: formData.contactEmail,
    contactPhone: formData.contactPhone,
    secondaryPhone: formData.secondaryPhone,
    contactAddress: formData.contactAddress,
    facebookUrl: formData.facebookUrl,
    xUrl: formData.xUrl,
    youtubeUrl: formData.youtubeUrl,
    telegramUrl: formData.telegramUrl,
    ...overrides,
  });

  const handleMediaSlotUpload = async (e, slotConfig) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingField(slotConfig.key);
    setStatusMsg(null);

    try {
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      uploadForm.append("title", slotConfig.title);
      uploadForm.append("caption", slotConfig.caption);
      uploadForm.append("mediaCategory", "System");

      const uploadRes = await portalApi.uploadSettingsImage(uploadForm);
      const media = uploadRes.data?.data;

      if (media?.id) {
        const uploadedPath = media.filePath || media.file_path || "";
        const nextValues = {
          [slotConfig.idField]: media.id,
          [slotConfig.urlField]: uploadedPath,
        };
        setFormData((prev) => ({ ...prev, ...nextValues }));

        try {
          await portalApi.updatePortalSettings(
            buildSettingsPayload({ [slotConfig.idField]: media.id }),
          );
          setStatusMsg({
            type: "success",
            text: `${slotConfig.label} updated and saved.`,
          });
          if (onSettingsUpdated) {
            onSettingsUpdated(slotConfig.key === "logo" ? uploadedPath : undefined);
          }
        } catch {
          setStatusMsg({
            type: "success",
            text: `${slotConfig.label} uploaded. Click "Save Website Settings" below to apply.`,
          });
        }
      }
    } catch (err) {
      setStatusMsg({
        type: "error",
        text:
          err.response?.data?.message ||
          `${slotConfig.label} upload failed (Max 5MB JPG/PNG/WebP).`,
      });
    } finally {
      setUploadingField("");
      e.target.value = "";
    }
  };

  const handleMultiHeroUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploadingField("hero");
    setStatusMsg(null);

    try {
      const uploadedIds = [];
      for (const file of files) {
        const uploadForm = new FormData();
        uploadForm.append("file", file);
        uploadForm.append("title", `Homepage Hero Slide (${file.name})`);
        uploadForm.append("caption", "Hadiya Zone Homepage Hero Background");
        uploadForm.append("mediaCategory", "System");
        const uploadRes = await portalApi.uploadSettingsImage(uploadForm);
        const media = uploadRes.data?.data;
        if (media?.id) {
          uploadedIds.push(media.id);
        }
      }

      if (uploadedIds.length > 0) {
        const res = await portalApi.addHeroImages(uploadedIds);
        const list = Array.isArray(res.data?.data) ? res.data.data : [];
        setHeroImages(list);
        setFormData((prev) => ({
          ...prev,
          heroMediaId: list[0]?.media_id || prev.heroMediaId,
          heroImageUrl: list[0]?.file_path || prev.heroImageUrl,
        }));
        setStatusMsg({
          type: "success",
          text: `Uploaded and added ${uploadedIds.length} homepage background image${uploadedIds.length > 1 ? "s" : ""}.`,
        });
        if (onSettingsUpdated) onSettingsUpdated();
      }
    } catch (err) {
      setStatusMsg({
        type: "error",
        text:
          err.response?.data?.message ||
          "Hero background upload failed (Max 5MB JPG/PNG/WebP per image).",
      });
    } finally {
      setUploadingField("");
      e.target.value = "";
    }
  };

  const handleDeleteHeroSlide = async (mediaId) => {
    setDeletingHeroId(mediaId);
    setStatusMsg(null);
    try {
      const res = await portalApi.deleteHeroImage(mediaId);
      const list = Array.isArray(res.data?.data) ? res.data.data : [];
      setHeroImages(list);
      setFormData((prev) => ({
        ...prev,
        heroMediaId: list[0]?.media_id || null,
        heroImageUrl: list[0]?.file_path || "",
      }));
      setStatusMsg({
        type: "success",
        text: "Homepage background image removed.",
      });
      if (onSettingsUpdated) onSettingsUpdated();
    } catch (err) {
      setStatusMsg({
        type: "error",
        text: err.response?.data?.message || "Could not delete hero background image.",
      });
    } finally {
      setDeletingHeroId(null);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);

    try {
      await portalApi.updatePortalSettings(buildSettingsPayload());
      setStatusMsg({
        type: "success",
        text: "Website settings saved successfully.",
      });
      if (onSettingsUpdated) onSettingsUpdated();
    } catch (err) {
      setStatusMsg({
        type: "error",
        text:
          err.response?.data?.message || "Failed to update website settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-stone-400 gap-2.5">
        <Loader2 className="w-6 h-6 animate-spin text-rose-600" />
        <span className="text-sm font-normal">Loading system settings...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          System Settings
        </h1>
      </div>

      {statusMsg && (
        <div
          className={`p-4 rounded-2xl border text-sm font-medium flex items-center gap-2.5 ${
            statusMsg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          {statusMsg.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl border border-stone-200/80 p-6 sm:p-7 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] space-y-6"
      >
        {/* Official Emblem & Hero Banner */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pb-6 border-b border-stone-100">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-24 h-24 rounded-full bg-[#24211E] flex items-center justify-center overflow-hidden border border-stone-300 shadow-xs shrink-0">
              {formData.logoUrl ? (
                <img
                  src={getMediaUrl(formData.logoUrl)}
                  alt="Website Emblem"
                  className="w-full h-full object-contain p-1.5"
                />
              ) : (
                <Landmark className="w-10 h-10 text-amber-300" />
              )}
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-stone-900">
                Official Administration Emblem
              </p>
              <p className="text-xs text-stone-500 font-normal">
                PNG, JPG, WebP (Max 5MB). Shown in Navbar and Login screen.
              </p>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium cursor-pointer transition">
                {uploadingField === "logo" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5 text-rose-600" />
                )}
                <span>
                  {uploadingField === "logo" ? "Uploading..." : "Upload Emblem"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    handleMediaSlotUpload(e, {
                      key: "logo",
                      label: "Official emblem",
                      idField: "logoMediaId",
                      urlField: "logoUrl",
                      title: "Official Website Emblem",
                      caption: "Hadiya Zone Official Emblem",
                    })
                  }
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-stone-900">
                  Homepage Hero Background Slideshow ({heroImages.length})
                </p>
                <p className="text-xs text-stone-500 font-normal">
                  Upload one or multiple background images for the HomePage banner. Click the trash icon to delete any slide.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium cursor-pointer transition shrink-0">
                {uploadingField === "hero" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Plus className="w-3.5 h-3.5 text-rose-600" />
                )}
                <span>
                  {uploadingField === "hero" ? "Uploading..." : "Upload Image(s)"}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={handleMultiHeroUpload}
                  className="hidden"
                />
              </label>
            </div>

            {heroImages.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-stone-300 bg-[#FAF8F5] p-4 flex items-center gap-3 text-xs text-stone-500">
                <div className="w-12 h-12 rounded-xl bg-stone-900 flex items-center justify-center shrink-0">
                  <ImageIcon className="w-5 h-5 text-amber-300" />
                </div>
                <span>
                  No custom hero background images uploaded yet. Default Hadiya Zone scenic images will be shown until you upload one or more images above.
                </span>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {heroImages.map((img, idx) => (
                  <div
                    key={img.media_id || img.id}
                    className="group relative h-24 rounded-2xl bg-stone-900 overflow-hidden border border-stone-300 shadow-2xs"
                  >
                    <img
                      src={getMediaUrl(img.file_path)}
                      alt={img.title || `Homepage Hero Slide ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-bold text-white">
                      Slide {idx + 1}
                    </span>
                    <button
                      type="button"
                      disabled={deletingHeroId === img.media_id}
                      onClick={() => handleDeleteHeroSlide(img.media_id)}
                      title="Delete this background image"
                      className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-full bg-rose-600/95 hover:bg-rose-700 text-white shadow-sm transition cursor-pointer disabled:opacity-50"
                    >
                      {deletingHeroId === img.media_id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Website Name & Description */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
              Official Website Name *
            </label>
            <input
              type="text"
              required
              value={formData.portalName}
              onChange={(e) =>
                setFormData({ ...formData, portalName: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
              Official Website Description *
            </label>
            <textarea
              rows={3}
              required
              value={formData.portalDescription}
              onChange={(e) =>
                setFormData({ ...formData, portalDescription: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
            />
          </div>
        </div>

        {/* Contact Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
              Primary Contact Email *
            </label>
            <input
              type="email"
              required
              value={formData.contactEmail}
              onChange={(e) =>
                setFormData({ ...formData, contactEmail: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
              Primary Telephone *
            </label>
            <input
              type="text"
              required
              value={formData.contactPhone}
              onChange={(e) =>
                setFormData({ ...formData, contactPhone: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
              Secondary Telephone
            </label>
            <input
              type="text"
              value={formData.secondaryPhone}
              onChange={(e) =>
                setFormData({ ...formData, secondaryPhone: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1.5">
              Headquarters Physical Address *
            </label>
            <input
              type="text"
              required
              value={formData.contactAddress}
              onChange={(e) =>
                setFormData({ ...formData, contactAddress: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
            />
          </div>
        </div>

        {/* Chief Administrator Message & Portrait */}
        <div className="pt-2 pb-6 border-b border-stone-100 space-y-4">
          <div className="flex items-center gap-2 text-stone-900 font-medium text-sm">
            <UserCheck className="w-4 h-4 text-rose-600" />
            <span>Chief Administrator Spotlight</span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-4 flex items-center gap-4">
              <div className="w-20 h-24 rounded-2xl bg-stone-100 border border-stone-200 overflow-hidden shrink-0 flex items-center justify-center">
                {formData.chiefAdminPhotoUrl ? (
                  <img
                    src={getMediaUrl(formData.chiefAdminPhotoUrl)}
                    alt="Chief Administrator Portrait"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <UserCheck className="w-7 h-7 text-stone-400" />
                )}
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-stone-800">
                  Executive Portrait
                </p>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-xs font-medium cursor-pointer transition">
                  {uploadingField === "chief" ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-rose-600" />
                  )}
                  <span>
                    {uploadingField === "chief" ? "Uploading..." : "Upload Portrait"}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleMediaSlotUpload(e, {
                        key: "chief",
                        label: "Chief Administrator portrait",
                        idField: "chiefAdminPhotoMediaId",
                        urlField: "chiefAdminPhotoUrl",
                        title: "Chief Administrator Portrait",
                        caption: "Chief Administrator Official Portrait",
                      })
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="lg:col-span-8 space-y-3">
              <div>
                <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1">
                  Chief Administrator Name / Title
                </label>
                <input
                  type="text"
                  value={formData.chiefAdminName}
                  onChange={(e) =>
                    setFormData({ ...formData, chiefAdminName: e.target.value })
                  }
                  placeholder="e.g., H.E. Chief Administrator of Hadiya Zone"
                  className="w-full px-4 py-2 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1">
                  Official Message Excerpt
                </label>
                <textarea
                  rows={3}
                  value={formData.chiefAdminMessage}
                  onChange={(e) =>
                    setFormData({ ...formData, chiefAdminMessage: e.target.value })
                  }
                  placeholder="Official welcome statement displayed on the Homepage..."
                  className="w-full px-4 py-2 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Official Social Media Channels */}
        <div className="space-y-3 pb-4 border-b border-stone-100">
          <div className="flex items-center gap-2 text-stone-900 font-medium text-sm">
            <Globe className="w-4 h-4 text-rose-600" />
            <span>Official Social Media Channels</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {[
              { field: "facebookUrl", label: "Facebook URL", placeholder: "https://facebook.com/..." },
              { field: "xUrl", label: "X (Twitter) URL", placeholder: "https://x.com/..." },
              { field: "youtubeUrl", label: "YouTube URL", placeholder: "https://youtube.com/..." },
              { field: "telegramUrl", label: "Telegram Channel URL", placeholder: "https://t.me/..." },
            ].map((item) => (
              <div key={item.field}>
                <label className="block text-xs font-medium text-stone-700 uppercase tracking-wider mb-1">
                  {item.label}
                </label>
                <input
                  type="url"
                  value={formData[item.field]}
                  onChange={(e) =>
                    setFormData({ ...formData, [item.field]: e.target.value })
                  }
                  placeholder={item.placeholder}
                  className="w-full px-4 py-2 text-sm bg-[#FAF8F5] border border-stone-300 rounded-2xl focus:outline-none focus:border-amber-500 font-normal"
                />
              </div>
            ))}
          </div>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-xs transition disabled:opacity-60 cursor-pointer"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
            ) : (
              <Save className="w-4 h-4 text-amber-400" />
            )}
            <span>Save Website Settings</span>
          </button>
        </div>
      </form>
    </div>
  );
}
