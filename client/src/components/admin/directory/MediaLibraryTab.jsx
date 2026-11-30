import React, { useState } from "react";
import {
  Image as ImageIcon,
  FileText,
  Upload,
  Search,
  Loader2,
  ExternalLink,
  Trash2,
  Eye,
  EyeOff,
  X,
} from "lucide-react";
import { portalApi, getMediaUrl } from "../../../services/api";
import ConfirmModal from "../../common/ConfirmModal";

const DOC_TYPES = ["PDF", "DOC", "DOCX", "XLS", "XLSX"];

export default function MediaLibraryTab({
  mediaAssets,
  loading,
  user,
  onRefresh,
}) {
  const [search, setSearch] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletingAsset, setDeletingAsset] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const handleUpload = async (e, isDocument = false) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingFile(true);
    setFeedback(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("title", file.name);
      fd.append("mediaCategory", isDocument ? "Document" : "Gallery");
      fd.append("category", isDocument ? "Document" : "Gallery");

      if (isDocument) {
        await portalApi.uploadDocument(fd);
      } else {
        await portalApi.uploadImage(fd);
      }

      setFeedback({
        type: "success",
        text: `Uploaded "${file.name}" successfully.`,
      });
      await onRefresh();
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
      e.target.value = "";
    }
  };

  const handleToggleGallery = async (asset) => {
    setBusyId(asset.id);
    setFeedback(null);
    try {
      const nextVal = !asset.is_public_gallery;
      const res = await portalApi.toggleMediaGalleryVisibility(asset.id, nextVal);
      setFeedback({
        type: "success",
        text:
          res.data?.message ||
          (nextVal
            ? `"${asset.title}" added to public gallery.`
            : `"${asset.title}" removed from public gallery.`),
      });
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          "Failed to update public gallery visibility.",
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAsset = (asset) => {
    setDeleteTarget(asset);
  };

  const confirmDeleteAsset = async () => {
    if (!deleteTarget) return;
    setDeletingAsset(true);
    setBusyId(deleteTarget.id);
    setFeedback(null);
    try {
      const res = await portalApi.deleteMedia(deleteTarget.id);
      setFeedback({
        type: "success",
        text: res.data?.message || `"${deleteTarget.title}" deleted permanently.`,
      });
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.message ||
          "Could not delete media asset (it may be referenced by published records).",
      });
      setDeleteTarget(null);
    } finally {
      setBusyId(null);
      setDeletingAsset(false);
    }
  };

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
            Files &amp; Repository
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            Central Media &amp; Photo Library ({mediaAssets.length})
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">
            Upload official photographs (Max 5MB) and documents (Max 10MB),
            manage public gallery visibility, or clean up unused files.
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
              onChange={(e) => handleUpload(e, false)}
              className="hidden"
            />
          </label>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-[#141414] text-xs font-extrabold cursor-pointer transition">
            <FileText className="w-4 h-4 text-rose-600" />
            <span>Upload PDF/Doc</span>
            <input
              type="file"
              accept=".pdf,.docx,.xlsx"
              onChange={(e) => handleUpload(e, true)}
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
            No media assets found
          </p>
          <p className="text-xs text-gray-500 mt-1">
            Use the upload buttons above to add images or documents.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {filteredMedia.map((asset) => {
            const isDoc = DOC_TYPES.includes((asset.file_type || "").toUpperCase());
            const canDelete =
              user?.role === "SUPER_ADMIN" ||
              Number(asset.uploaded_by) === Number(user?.id);
            const isPublicGallery = Boolean(asset.is_public_gallery);

            return (
              <div
                key={asset.id}
                className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-xs hover:shadow-md transition flex flex-col justify-between"
              >
                {isDoc ? (
                  <div className="h-40 bg-[#FFF1F2] flex flex-col items-center justify-center text-rose-700 p-4 border-b border-gray-100">
                    <FileText className="w-10 h-10 mb-1.5" />
                    <span className="text-[10px] font-extrabold uppercase tracking-wider">
                      {asset.file_type} Document
                    </span>
                  </div>
                ) : (
                  <div className="relative h-40 border-b border-gray-100 bg-stone-100">
                    <img
                      src={getMediaUrl(asset.file_path)}
                      alt={asset.title}
                      className="w-full h-full object-cover"
                    />
                    {isPublicGallery && (
                      <span className="absolute top-2 left-2 rounded-full bg-emerald-600 text-white px-2 py-0.5 text-[10px] font-bold shadow">
                        Public Gallery
                      </span>
                    )}
                  </div>
                )}

                <div className="p-3.5 space-y-2.5">
                  <div>
                    <p className="text-xs font-extrabold text-[#141414] truncate">
                      {asset.title}
                    </p>
                    <div className="flex items-center justify-between text-[10px] text-gray-400 mt-1">
                      <span>
                        {asset.file_type} •{" "}
                        {Math.max(1, Math.round((asset.file_size || 1024) / 1024))}{" "}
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

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-gray-100">
                    {!isDoc && (
                      <button
                        type="button"
                        disabled={busyId === asset.id}
                        onClick={() => handleToggleGallery(asset)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold transition cursor-pointer ${
                          isPublicGallery
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                        }`}
                        title="Toggle visibility on public /gallery page"
                      >
                        {isPublicGallery ? (
                          <>
                            <Eye className="w-3 h-3" /> In Gallery
                          </>
                        ) : (
                          <>
                            <EyeOff className="w-3 h-3" /> Private
                          </>
                        )}
                      </button>
                    )}

                    {canDelete && (
                      <button
                        type="button"
                        disabled={busyId === asset.id}
                        onClick={() => handleDeleteAsset(asset)}
                        className="ml-auto inline-flex items-center gap-1 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1 text-[10px] font-bold transition cursor-pointer"
                        title="Delete file"
                      >
                        <Trash2 className="w-3 h-3" /> Delete
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Media Asset"
        message={
          deleteTarget
            ? `Permanently delete "${deleteTarget.title}" from media library and storage disk?`
            : ""
        }
        busy={deletingAsset}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDeleteAsset}
      />
    </div>
  );
}
