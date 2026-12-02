import React, { useState } from "react";
import {
  Plus,
  Edit3,
  Search,
  Phone,
  Mail,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { portalApi } from "../../../services/api";

const INITIAL_OFFICE_FORM = {
  officeName: "",
  headName: "",
  description: "",
  responsibilities: "",
  address: "Main Administration Plaza, Hosaena",
  phone: "+251 46 555 2000",
  email: "",
  status: "ACTIVE",
};

export default function OfficesDirectoryTab({
  offices,
  loading,
  isSuperAdmin,
  onRefresh,
}) {
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [modalError, setModalError] = useState("");
  const [editingOffice, setEditingOffice] = useState(null);
  const [savingOffice, setSavingOffice] = useState(false);
  const [officeForm, setOfficeForm] = useState(INITIAL_OFFICE_FORM);

  const openCreateModal = () => {
    setEditingOffice(null);
    setFeedback(null);
    setModalError("");
    setOfficeForm(INITIAL_OFFICE_FORM);
    setModalOpen(true);
  };

  const openEditModal = (off) => {
    setEditingOffice(off);
    setFeedback(null);
    setModalError("");
    setOfficeForm({
      officeName: off.office_name || "",
      headName: off.head_name || "",
      description: off.description || "",
      responsibilities: off.responsibilities || "",
      address: off.address || "Main Administration Plaza, Hosaena",
      phone: off.phone || "+251 46 555 2000",
      email: off.email || "",
      status: off.status || "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleSaveOffice = async (e) => {
    e.preventDefault();
    setModalError("");
    if (!officeForm.officeName.trim()) {
      setModalError("Office Name is required.");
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
      setModalOpen(false);
      setFeedback({
        type: "success",
        text: `Office "${officeForm.officeName}" saved to MySQL.`,
      });
      await onRefresh();
    } catch (err) {
      setModalError(
        err.response?.data?.message ||
          "Failed to save government office.",
      );
    } finally {
      setSavingOffice(false);
    }
  };

  const filteredOffices = offices.filter(
    (o) =>
      !search.trim() ||
      o.office_name?.toLowerCase().includes(search.toLowerCase()) ||
      o.head_name?.toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div className="space-y-5 pb-10">
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          Government Offices ({offices.length})
        </h1>
        {isSuperAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="relative z-10 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            Add Office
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

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm flex items-center justify-between">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search office name or head..."
            className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>
        <span className="text-xs font-bold text-gray-500 hidden sm:inline">
          Showing {filteredOffices.length} offices
        </span>
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-red-600" />
          <span className="text-xs">Loading government offices...</span>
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
                  <span className="px-2.5 py-1 rounded-md bg-stone-100 text-stone-700 text-[10px] font-extrabold uppercase tracking-wider">
                    Government Office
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
                    "Official Hadiya Zone Administration department office."}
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
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditModal(off)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#141414] font-bold transition cursor-pointer"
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

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl border border-gray-200 my-8">
            <div className="border-b border-stone-200 bg-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-bold text-stone-900">
                {editingOffice
                  ? "Update Government Office"
                  : "Create New Office"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleSaveOffice}
              className="p-6 space-y-3.5 text-xs"
            >
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}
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

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Office Mandate &amp; Overview Description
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
                  onClick={() => setModalOpen(false)}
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
