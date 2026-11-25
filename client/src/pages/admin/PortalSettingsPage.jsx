import React, { useState, useEffect } from "react";
import {
  Save,
  Upload,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Landmark,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../services/api";

export default function PortalSettingsPage({ onSettingsUpdated }) {
  const [formData, setFormData] = useState({
    portalName: "",
    portalDescription: "",
    logoMediaId: null,
    logoUrl: "",
    contactEmail: "",
    contactPhone: "",
    secondaryPhone: "",
    contactAddress: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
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
            contactEmail: s.contact_email || "",
            contactPhone: s.contact_phone || "",
            secondaryPhone: s.secondary_phone || "",
            contactAddress: s.contact_address || "",
          });
        }
      } catch (err) {
        console.error("Error fetching system settings:", err);
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    setStatusMsg(null);

    try {
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      uploadForm.append("title", "Official Website Emblem");
      uploadForm.append("caption", "Hadiya Zone Official Emblem");

      const uploadRes = await portalApi.uploadImage(uploadForm);
      const media = uploadRes.data?.data;

      if (media?.id) {
        const uploadedPath = media.filePath || media.file_path || "";
        setFormData((prev) => ({
          ...prev,
          logoMediaId: media.id,
          logoUrl: uploadedPath,
        }));

        try {
          await portalApi.updatePortalSettings({
            portalName: formData.portalName,
            portalDescription: formData.portalDescription,
            logoMediaId: media.id,
            contactEmail: formData.contactEmail,
            contactPhone: formData.contactPhone,
            secondaryPhone: formData.secondaryPhone,
            contactAddress: formData.contactAddress,
          });

          setStatusMsg({
            type: "success",
            text: "Emblem updated and saved.",
          });

          if (onSettingsUpdated) {
            onSettingsUpdated(uploadedPath);
          }
        } catch (updateErr) {
          console.warn("Could not auto-save website settings:", updateErr);
          setStatusMsg({
            type: "success",
            text: 'Official emblem uploaded. Click "Save Website Settings" below to apply.',
          });
        }
      }
    } catch (err) {
      setStatusMsg({
        type: "error",
        text:
          err.response?.data?.message ||
          "Logo upload failed (Max 5MB JPG/PNG/WebP).",
      });
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);

    try {
      await portalApi.updatePortalSettings({
        portalName: formData.portalName,
        portalDescription: formData.portalDescription,
        logoMediaId: formData.logoMediaId,
        contactEmail: formData.contactEmail,
        contactPhone: formData.contactPhone,
        secondaryPhone: formData.secondaryPhone,
        contactAddress: formData.contactAddress,
      });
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
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)]">
        <div className="relative z-10">
          <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
            Super Admin Configuration
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            System Settings
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">
            Update the official website title, emblem, headquarters contact
            details, and description displayed across the public website.
          </p>
        </div>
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
        {/* Official Emblem Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-stone-100">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-[#24211E] flex items-center justify-center overflow-hidden border border-stone-300 shadow-xs shrink-0">
            {formData.logoUrl ? (
              <img
                src={getMediaUrl(formData.logoUrl)}
                alt="Website Emblem"
                className="w-full h-full object-contain p-1.5"
              />
            ) : (
              <Landmark className="w-12 h-12 text-amber-300" />
            )}
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-900">
              Official Administration Emblem / Logo
            </p>
            <p className="text-xs text-stone-500 font-normal">
              Accepted formats: PNG, JPG, WebP (Max 5MB). Appears in the top
              navigation bar and footer.
            </p>
            <label className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-800 text-sm font-medium cursor-pointer transition">
              {uploadingLogo ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4 text-rose-600" />
              )}
              <span>
                {uploadingLogo ? "Uploading..." : "Upload New Emblem"}
              </span>
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                className="hidden"
              />
            </label>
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

        <div className="pt-4 border-t border-stone-100 flex justify-end">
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
