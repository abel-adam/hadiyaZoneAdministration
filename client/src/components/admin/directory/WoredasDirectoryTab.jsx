import React, { useState, useEffect, useCallback } from "react";
import {
  MapPin,
  Plus,
  Edit3,
  Search,
  Phone,
  Users,
  Loader2,
  AlertCircle,
  X,
} from "lucide-react";
import { portalApi } from "../../../services/api";

const INITIAL_WOREDA_FORM = {
  name: "",
  nameAm: "",
  nameHdy: "",
  woredaType: "WOREDA",
  capitalTown: "",
  administratorName: "",
  populationEstimate: "",
  areaSqKm: "",
  contactPhone: "",
  contactEmail: "",
  address: "",
  description: "",
  isActive: true,
};

export default function WoredasDirectoryTab({ isSuperAdmin = false }) {
  const [woredas, setWoredas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [feedback, setFeedback] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(INITIAL_WOREDA_FORM);
  const [modalError, setModalError] = useState("");
  const [saving, setSaving] = useState(false);

  const loadWoredas = useCallback(async () => {
    setLoading(true);
    try {
      const res = await portalApi.getAdminWoredas();
      setWoredas(res.data?.data || []);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.message || "Failed to load woredas directory.",
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWoredas();
  }, [loadWoredas]);

  const openCreateModal = () => {
    setEditing(null);
    setModalError("");
    setForm(INITIAL_WOREDA_FORM);
    setModalOpen(true);
  };

  const openEditModal = (w) => {
    setEditing(w);
    setModalError("");
    setForm({
      name: w.name || "",
      nameAm: w.name_am || "",
      nameHdy: w.name_hdy || "",
      woredaType: w.woreda_type || "WOREDA",
      capitalTown: w.capital_town || "",
      administratorName: w.administrator_name || "",
      populationEstimate: w.population_estimate ?? "",
      areaSqKm: w.area_sq_km ?? "",
      contactPhone: w.contact_phone || "",
      contactEmail: w.contact_email || "",
      address: w.address || "",
      description: w.description || "",
      isActive: Boolean(w.is_active),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setModalError("");
    if (!form.name.trim() || !form.capitalTown.trim()) {
      setModalError("Woreda/City name and administrative seat (capital town) are required.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        nameAm: form.nameAm.trim() || null,
        nameHdy: form.nameHdy.trim() || null,
        woredaType: form.woredaType,
        capitalTown: form.capitalTown.trim(),
        administratorName: form.administratorName.trim() || null,
        populationEstimate:
          String(form.populationEstimate ?? "").trim() || null,
        areaSqKm: form.areaSqKm !== "" ? Number(form.areaSqKm) : null,
        contactPhone: form.contactPhone.trim() || null,
        contactEmail: form.contactEmail.trim() || null,
        address: form.address.trim() || null,
        description: form.description.trim() || null,
        isActive: form.isActive,
      };

      if (editing) {
        await portalApi.updateWoreda(editing.id, payload);
        setFeedback({ type: "success", text: `Updated "${payload.name}" directory profile.` });
      } else {
        await portalApi.createWoreda(payload);
        setFeedback({ type: "success", text: `Added "${payload.name}" to the Hadiya Zone directory.` });
      }
      setModalOpen(false);
      await loadWoredas();
    } catch (err) {
      setModalError(err.response?.data?.message || "Could not save woreda profile.");
    } finally {
      setSaving(false);
    }
  };

  const filtered = woredas.filter((w) => {
    const matchType = typeFilter === "ALL" || w.woreda_type === typeFilter;
    const text = `${w.name || ""} ${w.capital_town || ""} ${w.administrator_name || ""}`.toLowerCase();
    return matchType && (!search.trim() || text.includes(search.toLowerCase()));
  });

  return (
    <div className="space-y-5 pb-10">
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative z-10">
          <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
            Sub-Zone Administrative Structure
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            Hadiya Zone Woredas &amp; City Administrations ({woredas.length})
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">
            Manage woreda contacts, executive administrators, population baselines, and municipal directories.
          </p>
        </div>

        {isSuperAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium shadow-sm transition shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400" />
            <span>Add Woreda / City</span>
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
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200/80 p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search woreda, capital town, or administrator..."
            className="w-full pl-10 pr-4 py-2 text-xs bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: "ALL", label: "All" },
            { id: "CITY_ADMIN", label: "City Administrations" },
            { id: "WOREDA", label: "Rural Woredas" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTypeFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                typeFilter === tab.id
                  ? "bg-[#0F1117] text-white border-l-2 border-red-600"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex flex-col items-center justify-center text-gray-400 gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-red-600" />
          <span className="text-xs">Loading woredas directory...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((w) => (
            <div
              key={w.id}
              className="bg-white rounded-2xl border border-gray-200 p-5 shadow-xs flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      w.woreda_type === "CITY_ADMIN"
                        ? "bg-rose-50 text-rose-700 border border-rose-200"
                        : "bg-amber-50 text-amber-800 border border-amber-200"
                    }`}
                  >
                    {w.woreda_type === "CITY_ADMIN" ? "City Admin" : "Woreda"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      w.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-gray-100 text-gray-500"
                    }`}
                  >
                    {w.is_active ? "ACTIVE" : "INACTIVE"}
                  </span>
                </div>

                <h3 className="text-sm font-extrabold text-[#141414]">
                  {w.name}
                </h3>
                <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                  {w.description || "Hadiya Zone administrative district."}
                </p>

                <div className="mt-3 space-y-1 text-[11px] text-gray-600">
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
                    <span>Seat: {w.capital_town}</span>
                  </div>
                  {w.population_estimate && (
                    <div className="flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span>
                        Pop:{" "}
                        {/^\d+$/.test(String(w.population_estimate).trim())
                          ? Number(w.population_estimate).toLocaleString()
                          : w.population_estimate}
                      </span>
                    </div>
                  )}
                  {w.contact_phone && (
                    <div className="flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span>{w.contact_phone}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between text-xs">
                <span className="text-gray-600 font-semibold truncate">
                  {w.administrator_name || "Administrator"}
                </span>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => openEditModal(w)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-gray-100 hover:bg-gray-200 text-[#141414] font-bold cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full overflow-hidden shadow-2xl border border-gray-200 my-8">
            <div className="bg-[#141414] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-sm font-extrabold">
                {editing ? `Update ${editing.name}` : "Add Woreda or City Administration"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-gray-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 max-h-[80vh] overflow-y-auto space-y-3.5 text-xs">
              {modalError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{modalError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Official Name (EN) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Classification *
                  </label>
                  <select
                    value={form.woredaType}
                    onChange={(e) => setForm({ ...form, woredaType: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl bg-white"
                  >
                    <option value="WOREDA">Rural Woreda</option>
                    <option value="CITY_ADMIN">City Administration</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Name (አማርኛ / Amharic)
                  </label>
                  <input
                    type="text"
                    value={form.nameAm}
                    onChange={(e) => setForm({ ...form, nameAm: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Name (Hadiyyisa)
                  </label>
                  <input
                    type="text"
                    value={form.nameHdy}
                    onChange={(e) => setForm({ ...form, nameHdy: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Administrative Seat (Capital Town) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.capitalTown}
                    onChange={(e) => setForm({ ...form, capitalTown: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Administrator / Mayor Name
                  </label>
                  <input
                    type="text"
                    value={form.administratorName}
                    onChange={(e) => setForm({ ...form, administratorName: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Estimated Population
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. ~175,000"
                    value={form.populationEstimate}
                    onChange={(e) => setForm({ ...form, populationEstimate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Area (sq. km)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.areaSqKm}
                    onChange={(e) => setForm({ ...form, areaSqKm: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Contact Telephone
                  </label>
                  <input
                    type="text"
                    value={form.contactPhone}
                    onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-gray-700 mb-1">
                    Official Email
                  </label>
                  <input
                    type="email"
                    value={form.contactEmail}
                    onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-gray-700 mb-1">
                  Overview Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  className="w-full p-3 border border-gray-300 rounded-xl"
                />
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                <label className="inline-flex items-center gap-2 font-bold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(e) => setForm({ ...form, isActive: e.target.checked })}
                    className="h-4 w-4 accent-[#971A28]"
                  />
                  <span>Published &amp; Active in Public Directory</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-bold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-xl bg-[#0F1117] hover:bg-black text-white font-extrabold inline-flex items-center gap-2 cursor-pointer"
                  >
                    {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Save Woreda</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
