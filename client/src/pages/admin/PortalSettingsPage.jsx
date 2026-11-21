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
        console.error("Error fetching portal settings:", err);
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
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", "Official Portal Emblem");
      fd.append("category", "Branding");

      const res = await portalApi.uploadImage(fd);
      const uploaded = res.data?.data;
      if (uploaded) {
        const nextLogoUrl = uploaded.file_path;
        const nextLogoId = uploaded.id;

        setFormData((prev) => ({
          ...prev,
          logoMediaId: nextLogoId,
          logoUrl: nextLogoUrl,
        }));

        // Immediately update MySQL portal_settings so the change takes effect right away!
        try {
          await portalApi.updatePortalSettings({
            portalName: formData.portalName,
            portalDescription: formData.portalDescription,
            logoMediaId: nextLogoId,
            contactEmail: formData.contactEmail,
            contactPhone: formData.contactPhone,
            secondaryPhone: formData.secondaryPhone,
            contactAddress: formData.contactAddress,
          });

          setStatusMsg({
            type: "success",
            text: "Official emblem updated and applied immediately across the entire portal!",
          });

          // Instantly notify parent admin shell so the top header updates with zero delay!
          if (onSettingsUpdated) {
            onSettingsUpdated(nextLogoUrl);
          }
        } catch (updateErr) {
          console.warn("Could not auto-save portal settings:", updateErr);
          setStatusMsg({
            type: "success",
            text: 'Official emblem uploaded. Click "Save Portal Configuration" below to apply.',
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
        text: "Portal configuration saved to MySQL and reflected across the public website.",
      });
      if (onSettingsUpdated) onSettingsUpdated();
    } catch (err) {
      setStatusMsg({
        type: "error",
        text:
          err.response?.data?.message || "Failed to update portal settings.",
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-gray-400 gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-[#E89C30]" />
        <span className="text-xs">Loading portal configuration...</span>
      </div>
    );
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-sm">
        <span className="text-[11px] font-bold uppercase tracking-widest text-[#E89C30]">
          SUPER ADMIN CONFIGURATION
        </span>
        <h1 className="text-xl sm:text-2xl font-extrabold text-[#141414] mt-1">
          Official Portal Settings
        </h1>
        <p className="text-xs text-gray-500 mt-1">
          Update the official portal title, emblem, headquarters contact
          details, and description displayed in the public header and footer.
        </p>
      </div>

      {statusMsg && (
        <div
          className={`p-4 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
            statusMsg.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-700"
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
        className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-7 shadow-sm space-y-6"
      >
        {/* Official Emblem Upload */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-gray-100">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full bg-zinc-900 flex items-center justify-center overflow-hidden border border-zinc-300 shadow-md shrink-0">
            {formData.logoUrl ? (
              <img
                src={getMediaUrl(formData.logoUrl)}
                alt="Portal Emblem"
                className="w-full h-full object-contain p-1.5"
              />
            ) : (
              <Landmark className="w-12 h-12 text-zinc-400" />
            )}
          </div>
          <div className="space-y-2">
            <p className="text-xs font-extrabold text-[#141414]">
              Official Administration Emblem / Logo
            </p>
            <p className="text-xs text-gray-500">
              Accepted formats: PNG, JPG, WebP (Max 5MB). Appears in the top
              navigation bar and footer.
            </p>
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#141414] text-xs font-bold cursor-pointer transition">
              {uploadingLogo ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Upload className="w-3.5 h-3.5" />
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

        {/* Portal Name & Description */}
        <div className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Official Portal Name *
            </label>
            <input
              type="text"
              required
              value={formData.portalName}
              onChange={(e) =>
                setFormData({ ...formData, portalName: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Official Portal Description *
            </label>
            <textarea
              rows={3}
              required
              value={formData.portalDescription}
              onChange={(e) =>
                setFormData({ ...formData, portalDescription: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30]"
            />
          </div>
        </div>

        {/* Contact Details */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Primary Contact Email *
            </label>
            <input
              type="email"
              required
              value={formData.contactEmail}
              onChange={(e) =>
                setFormData({ ...formData, contactEmail: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Primary Telephone *
            </label>
            <input
              type="text"
              required
              value={formData.contactPhone}
              onChange={(e) =>
                setFormData({ ...formData, contactPhone: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Secondary Telephone
            </label>
            <input
              type="text"
              value={formData.secondaryPhone}
              onChange={(e) =>
                setFormData({ ...formData, secondaryPhone: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30]"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase tracking-wider mb-1.5">
              Headquarters Physical Address *
            </label>
            <input
              type="text"
              required
              value={formData.contactAddress}
              onChange={(e) =>
                setFormData({ ...formData, contactAddress: e.target.value })
              }
              className="w-full px-4 py-2.5 text-sm bg-gray-50 border border-gray-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E89C30]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-gray-100 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#141414] hover:bg-[#262626] text-[#E89C30] text-xs font-extrabold shadow-md transition disabled:opacity-60"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            Save Portal Configuration
          </button>
        </div>
      </form>
    </div>
  );
}
