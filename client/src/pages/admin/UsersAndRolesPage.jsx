import React, { useState, useEffect, useCallback } from "react";
import {
  UserPlus,
  Edit3,
  Trash2,
  X,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

export default function UsersAndRolesPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [offices, setOffices] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    roleName: "EDITOR",
    departmentId: "",
    status: "ACTIVE",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notification, setNotification] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadUsersAndOffices = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, officesRes] = await Promise.all([
        portalApi.getUsers(),
        portalApi.getOffices(),
      ]);
      setUsers(usersRes.data?.data || []);
      setOffices(officesRes.data?.data || []);
    } catch (err) {
      console.error("Error loading users:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUsersAndOffices();
  }, [loadUsersAndOffices]);

  const openCreateModal = () => {
    setEditingUser(null);
    setError("");
    setShowPassword(false);
    setFormData({
      fullName: "",
      username: "",
      email: "",
      password: "",
      roleName: "EDITOR",
      departmentId: offices[0]?.id || "",
      status: "ACTIVE",
    });
    setModalOpen(true);
  };

  const openEditModal = (u) => {
    setEditingUser(u);
    setError("");
    setShowPassword(false);
    setFormData({
      fullName: u.full_name || "",
      username: u.username || "",
      email: u.email || "",
      password: "",
      roleName: u.role_name || "EDITOR",
      departmentId: u.department_id || "",
      status: u.status || "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setError("");
    setSaving(true);

    try {
      if (editingUser) {
        await portalApi.updateUser(editingUser.id, formData);
        setNotification({
          type: "success",
          message: "Administrator account updated successfully.",
        });
      } else {
        await portalApi.createUser(formData);
        setNotification({
          type: "success",
          message: "New administrator account created successfully.",
        });
      }
      setModalOpen(false);
      await loadUsersAndOffices();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to save administrator account. Verify email and username uniqueness.",
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;

    if (currentUser && currentUser.id === deleteTarget.id) {
      setNotification({
        type: "error",
        message: "You cannot delete your own logged-in administrator account.",
      });
      setDeleteTarget(null);
      return;
    }

    setDeleting(true);
    try {
      const res = await portalApi.deleteUser(deleteTarget.id);
      setNotification({
        type: "success",
        message: res.data?.message || "Administrator account deleted.",
      });
      setDeleteTarget(null);
      await loadUsersAndOffices();
    } catch (err) {
      setNotification({
        type: "error",
        message:
          err.response?.data?.message || "Failed to delete administrator account.",
      });
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="relative overflow-hidden bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-[0_8px_28px_-12px_rgba(28,25,23,0.08)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="relative z-10">
          <span className="text-xs font-medium uppercase tracking-wider text-rose-700">
            Governance & Access Control
          </span>
          <h1 className="text-2xl sm:text-[28px] font-normal text-stone-900 mt-1">
            Administrators ({users.length})
          </h1>
          <p className="text-sm text-stone-600 mt-1 font-normal">
            Manage staff accounts, credentials, sector assignments, and permissions.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-sm font-medium transition cursor-pointer shadow-sm"
          >
            <UserPlus className="w-4 h-4 text-amber-400" />
            <span>Add Administrator</span>
          </button>
        </div>
      </div>

      {notification && (
        <div
          className={`p-4 rounded-2xl border text-sm font-medium flex items-center justify-between gap-2.5 ${
            notification.type === "success"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-rose-50 border-rose-200 text-rose-700"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {notification.type === "success" ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotification(null)}
            className="text-stone-400 hover:text-stone-600 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="bg-white rounded-3xl border border-stone-200/80 shadow-[0_6px_24px_-10px_rgba(28,25,23,0.06)] overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center text-stone-400 gap-2.5">
            <Loader2 className="w-6 h-6 animate-spin text-rose-600" />
            <span className="text-sm font-normal">Loading administrator accounts...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#FAF8F5] text-xs font-medium uppercase tracking-wider text-stone-500 border-b border-stone-200">
                  <th className="py-4 px-5 font-medium">Full Name & Username</th>
                  <th className="py-4 px-4 font-medium">Official Email</th>
                  <th className="py-4 px-4 font-medium">Assigned Role</th>
                  <th className="py-4 px-4 font-medium">Sector Office</th>
                  <th className="py-4 px-4 font-medium">Status</th>
                  <th className="py-4 px-5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-sm">
                {users.map((u) => {
                  const isCurrent = currentUser?.id === u.id;
                  return (
                    <tr key={u.id} className="hover:bg-[#FAF8F5]/80 transition">
                      <td className="py-4 px-5">
                        <p className="font-medium text-stone-900">
                          {u.full_name}{" "}
                          {isCurrent && (
                            <span className="text-xs text-rose-600 font-normal">(You)</span>
                          )}
                        </p>
                        <p className="text-xs text-stone-400 font-normal">
                          @{u.username}
                        </p>
                      </td>
                      <td className="py-4 px-4 text-stone-700 font-normal">
                        {u.email}
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium uppercase tracking-wider border ${
                            u.role_name === "SUPER_ADMIN"
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-amber-50 text-amber-800 border-amber-200"
                          }`}
                        >
                          {u.role_name}
                        </span>
                      </td>
                      <td className="py-4 px-4 text-stone-600 font-normal">
                        {u.office_name || "Zone Central Administration"}
                      </td>
                      <td className="py-4 px-4">
                        <span
                          className={`px-2.5 py-1 rounded-full text-xs font-medium uppercase ${
                            u.status === "ACTIVE"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}
                        >
                          {u.status}
                        </span>
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(u)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition cursor-pointer"
                            title="Edit Administrator"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(u)}
                            disabled={isCurrent}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
                              isCurrent
                                ? "bg-stone-100 text-stone-300 cursor-not-allowed"
                                : "bg-rose-50 text-rose-600 hover:bg-rose-100 hover:text-rose-700"
                            }`}
                            title={
                              isCurrent
                                ? "You cannot delete your own account"
                                : "Delete Administrator"
                            }
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Administrator Modal */}
      <AnimatePresence>
        {modalOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="bg-white rounded-3xl max-w-lg w-full shadow-2xl border border-stone-200 overflow-hidden"
            >
            <div className="bg-[#24211E] text-white px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-medium">
                {editingUser
                  ? "Update Administrator Account"
                  : "Create New Administrator"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-stone-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="p-6 space-y-4 text-sm">
              {error && (
                <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 flex items-center gap-2 text-xs font-normal">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.fullName}
                    onChange={(e) =>
                      setFormData({ ...formData, fullName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl font-normal focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Username *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={!!editingUser}
                    value={formData.username}
                    onChange={(e) =>
                      setFormData({ ...formData, username: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl font-normal disabled:bg-stone-100 focus:outline-none focus:border-amber-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Official Email *
                </label>
                <input
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) =>
                    setFormData({ ...formData, email: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl font-normal focus:outline-none focus:border-amber-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  {editingUser
                    ? "New Password (leave blank to keep current)"
                    : "Initial Password *"}
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    required={!editingUser}
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    className="w-full pl-3.5 pr-11 py-2.5 border border-stone-300 rounded-2xl font-normal focus:outline-none focus:border-amber-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    System Role *
                  </label>
                  <select
                    value={formData.roleName}
                    onChange={(e) =>
                      setFormData({ ...formData, roleName: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl bg-white font-normal focus:outline-none focus:border-amber-500"
                  >
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    <option value="EDITOR">EDITOR</option>
                    <option value="APPROVER">APPROVER</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-stone-700 mb-1.5">
                    Account Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl bg-white font-normal focus:outline-none focus:border-amber-500"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="INACTIVE">INACTIVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-700 mb-1.5">
                  Assigned Sector Office
                </label>
                <select
                  value={formData.departmentId}
                  onChange={(e) =>
                    setFormData({ ...formData, departmentId: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl bg-white font-normal focus:outline-none focus:border-amber-500"
                >
                  <option value="">Zone Central Administration</option>
                  {offices.map((off) => (
                    <option key={off.id} value={off.id}>
                      {off.office_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white font-medium flex items-center gap-2 transition cursor-pointer"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editingUser ? "Save Changes" : "Create Account"}
                </button>
              </div>
            </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 12 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-stone-200 overflow-hidden"
            >
              <div className="p-6">
                <div className="w-11 h-11 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
                  <Trash2 className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-medium text-stone-900">
                  Delete Administrator Account
                </h3>
                <p className="text-sm text-stone-500 mt-2 leading-relaxed font-normal">
                  Are you sure you want to delete the administrator account for{" "}
                  <span className="font-medium text-stone-900">{deleteTarget.full_name}</span> (@{deleteTarget.username})? This action will revoke their administrative credentials.
                </p>
                <div className="flex justify-end gap-2.5 mt-6">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    disabled={deleting}
                    className="px-4 py-2 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-sm transition cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={confirmDeleteUser}
                    disabled={deleting}
                    className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white font-medium text-sm flex items-center gap-1.5 transition cursor-pointer"
                  >
                    {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>Confirm Delete</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
