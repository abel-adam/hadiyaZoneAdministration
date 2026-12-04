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
  ShieldCheck,
  KeyRound,
  Save,
  Users,
  RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { portalApi } from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { formatEcDateTime } from "../../utils/ethiopianCalendar";
import {
  validatePasswordPolicy,
  generateStrongTempPassword,
} from "../../utils/passwordPolicy";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function UsersAndRolesPage({ initialTab = "USERS" }) {
  const { user: currentUser, refreshUser } = useAuth();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [users, setUsers] = useState([]);
  const [offices, setOffices] = useState([]);
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [resetTickets, setResetTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  const [roleDrafts, setRoleDrafts] = useState({});
  const [savingRoleId, setSavingRoleId] = useState(null);
  const [resetPasswords, setResetPasswords] = useState({});
  const [showResetPasswords, setShowResetPasswords] = useState({});
  const [resolvingId, setResolvingId] = useState(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    fullName: "",
    username: "",
    email: "",
    password: "",
    roleName: "COMMUNICATION_OFFICER",
    departmentId: "",
    isOfficeHead: false,
    status: "ACTIVE",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notification, setNotification] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const loadGovernanceData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, officesRes, rolesRes, resetsRes] = await Promise.allSettled([
        portalApi.getUsers(),
        portalApi.getOffices(),
        portalApi.getRolesAndPermissions(),
        portalApi.getPasswordResetRequests(),
      ]);
      if (usersRes.status === "fulfilled") {
        setUsers(usersRes.value.data?.data || []);
      }
      if (officesRes.status === "fulfilled") {
        setOffices(officesRes.value.data?.data || []);
      }
      if (rolesRes.status === "fulfilled") {
        const rList = rolesRes.value.data?.data?.roles || [];
        const pList = rolesRes.value.data?.data?.permissions || [];
        setRoles(rList);
        setPermissions(pList);
        const draftMap = {};
        rList.forEach((r) => {
          draftMap[r.id] = Array.isArray(r.permissionIds) ? [...r.permissionIds] : [];
        });
        setRoleDrafts(draftMap);
      }
      if (resetsRes.status === "fulfilled") {
        setResetTickets(resetsRes.value.data?.data || []);
      }
    } catch (err) {
      console.error("Error loading governance data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadGovernanceData();
  }, [loadGovernanceData]);

  const officeAccountMap = React.useMemo(() => {
    const map = new Map();
    users.forEach((u) => {
      if (
        u.department_id &&
        (!editingUser || Number(u.id) !== Number(editingUser.id))
      ) {
        map.set(Number(u.department_id), u);
      }
    });
    return map;
  }, [users, editingUser]);

  const openCreateModal = () => {
    setEditingUser(null);
    setError("");
    setShowPassword(false);
    const firstAvailableOffice = offices.find(
      (off) => !users.some((u) => u.department_id && Number(u.department_id) === Number(off.id)),
    );
    setFormData({
      fullName: "",
      username: "",
      email: "",
      password: "",
      roleName: "DEPARTMENT_OFFICER",
      departmentId: firstAvailableOffice ? String(firstAvailableOffice.id) : "",
      isOfficeHead: false,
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
      roleName: u.role_name || "COMMUNICATION_OFFICER",
      departmentId: u.department_id || "",
      isOfficeHead: Boolean(u.is_office_head),
      status: u.status || "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleSaveUser = async (e) => {
    e.preventDefault();
    setError("");

    const cleanEmail = (formData.email || "").trim().toLowerCase();
    const cleanUsername = (formData.username || "").trim().toLowerCase();

    if (!cleanUsername) {
      setError("Please enter a unique username.");
      return;
    }
    if (!EMAIL_REGEX.test(cleanEmail)) {
      setError("Please enter a valid official email address.");
      return;
    }

    const dupEmailUser = users.find(
      (u) =>
        (!editingUser || Number(u.id) !== Number(editingUser.id)) &&
        String(u.email || "").trim().toLowerCase() === cleanEmail,
    );
    if (dupEmailUser) {
      setError("This official email is already assigned to another administrator account. Email must be unique.");
      return;
    }

    const dupUsernameUser = users.find(
      (u) =>
        (!editingUser || Number(u.id) !== Number(editingUser.id)) &&
        String(u.username || "").trim().toLowerCase() === cleanUsername,
    );
    if (dupUsernameUser) {
      setError("This username is already taken by another administrator account. Username must be unique.");
      return;
    }

    if (!editingUser || formData.password) {
      const pwCheck = validatePasswordPolicy(formData.password);
      if (!pwCheck.isValid) {
        setError(pwCheck.message);
        return;
      }
    }
    if (formData.roleName === "DEPARTMENT_OFFICER" && !formData.departmentId) {
      setError("Please select an unassigned office for this Department Officer.");
      return;
    }
    if (
      formData.roleName !== "SUPER_ADMIN" &&
      formData.departmentId &&
      officeAccountMap.has(Number(formData.departmentId))
    ) {
      const existingAcc = officeAccountMap.get(Number(formData.departmentId));
      setError(
        `This office already has an administrator account (${existingAcc.full_name}). Creating another account for an office that already has one is not allowed.`,
      );
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...formData,
        fullName: formData.fullName.trim(),
        username: formData.username.trim(),
        email: formData.email.trim(),
        departmentId: formData.departmentId ? Number(formData.departmentId) : null,
        isOfficeHead:
          formData.roleName !== "SUPER_ADMIN" && Boolean(formData.departmentId)
            ? Boolean(formData.isOfficeHead)
            : false,
      };
      if (editingUser) {
        await portalApi.updateUser(editingUser.id, payload);
        setNotification({
          type: "success",
          message: "Administrator account updated successfully.",
        });
      } else {
        await portalApi.createUser(payload);
        setNotification({
          type: "success",
          message: "New administrator account created successfully.",
        });
      }
      setModalOpen(false);
      await loadGovernanceData();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Failed to save administrator account. Verify email and username uniqueness.",
      );
    } finally {
      setSaving(false);
    }
  };

  const toggleRolePermission = (roleId, permId) => {
    setRoleDrafts((prev) => {
      const existing = prev[roleId] || [];
      const next = existing.includes(permId)
        ? existing.filter((id) => id !== permId)
        : [...existing, permId];
      return { ...prev, [roleId]: next };
    });
  };

  const handleSaveRolePermissions = async (role) => {
    setSavingRoleId(role.id);
    setNotification(null);
    try {
      const permissionIds = roleDrafts[role.id] || [];
      const res = await portalApi.updateRolePermissions(role.id, permissionIds);
      setNotification({
        type: "success",
        message:
          res.data?.message ||
          `Permissions updated for role ${role.role_name}.`,
      });
      await loadGovernanceData();
      if (typeof refreshUser === "function") await refreshUser();
      window.dispatchEvent(new Event("hadiya:permissions-updated"));
    } catch (err) {
      setNotification({
        type: "error",
        message:
          err.response?.data?.message ||
          `Failed to update permissions for ${role.role_name}.`,
      });
    } finally {
      setSavingRoleId(null);
    }
  };

  const handleResolveResetTicket = async (ticket, action) => {
    const newPassword = (resetPasswords[ticket.id] || "").trim();
    if (action === "RESET_PASSWORD") {
      const pwCheck = validatePasswordPolicy(newPassword);
      if (!pwCheck.isValid) {
        setNotification({
          type: "error",
          message: pwCheck.message,
        });
        return;
      }
    }
    setResolvingId(ticket.id);
    setNotification(null);
    try {
      const res = await portalApi.resolvePasswordResetRequest(ticket.id, {
        action,
        newPassword: action === "RESET_PASSWORD" ? newPassword : "",
      });
      setNotification({
        type: "success",
        message:
          res.data?.message ||
          `Password reset request #${ticket.id} updated.`,
      });
      setResetPasswords((prev) => ({ ...prev, [ticket.id]: "" }));
      await loadGovernanceData();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      setNotification({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to resolve password reset request.",
      });
    } finally {
      setResolvingId(null);
    }
  };

  const openDeleteModal = (userRow) => {
    setDeleteError("");
    setDeleteTarget(userRow);
  };

  const confirmDeleteUser = async () => {
    if (!deleteTarget) return;

    if (currentUser && currentUser.id === deleteTarget.id) {
      setDeleteError("You cannot delete your own logged-in administrator account.");
      return;
    }

    setDeleting(true);
    setDeleteError("");
    try {
      const res = await portalApi.deleteUser(deleteTarget.id);
      setNotification({
        type: "success",
        message: res.data?.message || "Administrator account deleted.",
      });
      setDeleteTarget(null);
      await loadGovernanceData();
      window.dispatchEvent(new Event("hadiya:stats-updated"));
    } catch (err) {
      const msg =
        err.response?.data?.message || "Failed to delete administrator account.";
      setDeleteError(msg);
      setNotification({
        type: "error",
        message: msg,
      });
    } finally {
      setDeleting(false);
    }
  };

  const filteredUsers = users.filter((u) =>
    statusFilter === "ALL" ? true : u.status === statusFilter,
  );

  const pendingResetsCount = resetTickets.filter((t) => t.status === "PENDING").length;

  return (
    <div className="space-y-5 pb-10">
      {/* Header */}
      <div className="bg-white rounded-3xl border border-stone-200 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-semibold text-stone-900 tracking-tight">
          {activeTab === "ROLES"
            ? `Roles & Permissions (${roles.length})`
            : activeTab === "RESETS"
              ? `Password Reset Queue (${pendingResetsCount} Pending)`
              : `Administrators (${users.length})`}
        </h1>

        <div className="flex items-center gap-2.5 shrink-0">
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

      {/* Section Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab("USERS")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
            activeTab === "USERS"
              ? "bg-[#971A28] text-white"
              : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Users ({users.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("ROLES")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
            activeTab === "ROLES"
              ? "bg-[#971A28] text-white"
              : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
          }`}
        >
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Roles &amp; Permissions ({roles.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("RESETS")}
          className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition cursor-pointer ${
            activeTab === "RESETS"
              ? "bg-[#971A28] text-white"
              : "bg-white border border-stone-200 text-stone-700 hover:bg-stone-100"
          }`}
        >
          <KeyRound className="w-3.5 h-3.5" />
          <span>
            Password Resets{pendingResetsCount > 0 ? ` (${pendingResetsCount} Pending)` : ""}
          </span>
        </button>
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
            <span className="text-sm font-normal">Loading governance data...</span>
          </div>
        ) : activeTab === "ROLES" ? (
          <div className="p-6 space-y-6">
            <h2 className="text-base font-semibold text-stone-900">
              Role-Based Access Control Matrix
            </h2>
            <div className="grid grid-cols-1 gap-5">
              {roles.map((role) => {
                const isSuper = role.role_name === "SUPER_ADMIN";
                const checkedIds = roleDrafts[role.id] || [];
                return (
                  <div
                    key={role.id}
                    className="rounded-2xl border border-stone-200 bg-[#FAF8F5] p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wider bg-rose-50 text-rose-800 border border-rose-200">
                          {role.role_name}
                        </span>
                        <p className="text-xs text-stone-600 mt-1">
                          {role.description || "Administrative access role."}
                        </p>
                      </div>
                      {isSuper ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                          <span>System, Users &amp; Portal Settings Control (No Content Creation)</span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled={savingRoleId === role.id}
                          onClick={() => handleSaveRolePermissions(role)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#24211E] hover:bg-[#1A1816] text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          {savingRoleId === role.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5 text-amber-400" />
                          )}
                          <span>Save Role Permissions</span>
                        </button>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                      {permissions.map((perm) => {
                        const checked = checkedIds.includes(perm.id);
                        return (
                          <label
                            key={perm.id}
                            className={`flex items-start gap-2.5 rounded-xl border p-3 text-xs ${
                              isSuper
                                ? "bg-white/70 border-stone-200 text-stone-500"
                                : "bg-white border-stone-200 text-stone-800 cursor-pointer hover:border-amber-400"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              disabled={isSuper}
                              onChange={() => toggleRolePermission(role.id, perm.id)}
                              className="mt-0.5 accent-[#971A28]"
                            />
                            <div>
                              <div className="font-medium text-stone-900">
                                {perm.permission_name}
                              </div>
                              {perm.description && (
                                <div className="text-[11px] text-stone-500 mt-0.5">
                                  {perm.description}
                                </div>
                              )}
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : activeTab === "RESETS" ? (
          <div className="p-6 space-y-4">
            <h2 className="text-base font-semibold text-stone-900">
              Administrator Password Reset Tickets
            </h2>
            {resetTickets.length === 0 ? (
              <div className="py-12 text-center text-xs text-stone-500">
                No password reset requests recorded.
              </div>
            ) : (
              <div className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
                {resetTickets.map((ticket) => (
                  <div
                    key={ticket.id}
                    className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-medium text-sm text-stone-900">
                          {ticket.requested_email}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase border ${
                            ticket.status === "PENDING"
                              ? "bg-amber-50 text-amber-800 border-amber-200"
                              : ticket.status === "RESOLVED"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-stone-100 text-stone-600 border-stone-200"
                          }`}
                        >
                          {ticket.status}
                        </span>
                        {ticket.matched_user_name && (
                          <span className="text-xs text-stone-600">
                            Account: {ticket.matched_user_name} ({ticket.matched_user_role})
                          </span>
                        )}
                      </div>
                      {ticket.note && (
                        <p className="text-xs text-stone-600">Note: {ticket.note}</p>
                      )}
                      <p className="text-[11px] text-stone-400">
                        Submitted {formatEcDateTime(ticket.created_at)}
                        {ticket.resolved_by_name
                          ? ` • Handled by ${ticket.resolved_by_name}`
                          : ""}
                      </p>
                    </div>

                    {ticket.status === "PENDING" && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {ticket.user_id && (
                          <>
                            <div className="relative flex items-center">
                              <input
                                type={showResetPasswords[ticket.id] ? "text" : "password"}
                                value={resetPasswords[ticket.id] || ""}
                                onChange={(e) =>
                                  setResetPasswords((prev) => ({
                                    ...prev,
                                    [ticket.id]: e.target.value,
                                  }))
                                }
                                placeholder="Temp password (8+ A-z0-9@#)"
                                className="w-56 pl-3 pr-8 py-1.5 text-xs border border-stone-300 rounded-xl focus:outline-none focus:border-amber-500"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  setShowResetPasswords((prev) => ({
                                    ...prev,
                                    [ticket.id]: !prev[ticket.id],
                                  }))
                                }
                                aria-label={showResetPasswords[ticket.id] ? "Hide temp password" : "Show temp password"}
                                className="absolute right-2 text-stone-400 hover:text-stone-700 cursor-pointer"
                              >
                                {showResetPasswords[ticket.id] ? (
                                  <EyeOff className="w-3.5 h-3.5" />
                                ) : (
                                  <Eye className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                const generated = generateStrongTempPassword();
                                setResetPasswords((prev) => ({
                                  ...prev,
                                  [ticket.id]: generated,
                                }));
                                setShowResetPasswords((prev) => ({
                                  ...prev,
                                  [ticket.id]: true,
                                }));
                              }}
                              title="Generate a policy-compliant temporary password"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-stone-300 bg-white hover:bg-stone-50 text-stone-700 text-xs font-medium cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              Generate
                            </button>
                            <button
                              type="button"
                              disabled={resolvingId === ticket.id}
                              onClick={() =>
                                handleResolveResetTicket(ticket, "RESET_PASSWORD")
                              }
                              className="px-3.5 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium cursor-pointer disabled:opacity-50"
                            >
                              Reset Password
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          disabled={resolvingId === ticket.id}
                          onClick={() =>
                            handleResolveResetTicket(ticket, "DISMISS")
                          }
                          className="px-3.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          Dismiss
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div>
            {/* Status Filter & Bulk Action Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-[#FAF8F5] px-4 py-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  { key: "ALL", label: `All (${users.length})` },
                  {
                    key: "ACTIVE",
                    label: `Active (${users.filter((u) => u.status === "ACTIVE").length})`,
                  },
                  {
                    key: "INACTIVE",
                    label: `Inactive (${users.filter((u) => u.status === "INACTIVE").length})`,
                  },
                  {
                    key: "SUSPENDED",
                    label: `Suspended (${users.filter((u) => u.status === "SUSPENDED").length})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.key);
                    }}
                    className={`rounded-full px-3 py-1 text-xs font-semibold transition cursor-pointer ${
                      statusFilter === tab.key
                        ? "bg-[#24211E] text-white"
                        : "bg-white border border-stone-200 text-stone-600 hover:bg-stone-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-[#FAF8F5] text-[11px] font-semibold uppercase tracking-wider text-stone-500 border-b border-stone-200">
                    <th className="py-3.5 pl-5 pr-3">Administrator &amp; Email</th>
                    <th className="py-3.5 px-3">Assigned Role</th>
                    <th className="py-3.5 px-3">Assigned Office</th>
                    <th className="py-3.5 px-3">Status</th>
                    <th className="py-3.5 pr-5 pl-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100 text-xs">
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-10 text-center text-stone-500">
                        No administrator accounts match this filter.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const isCurrent = currentUser?.id === u.id;
                      return (
                        <tr key={u.id} className="hover:bg-[#FAF8F5]/80 transition">
                          <td className="py-3.5 pl-5 pr-3 max-w-[240px]">
                            <p className="font-semibold text-sm text-stone-900 leading-snug">
                              {u.full_name}{" "}
                              {isCurrent && (
                                <span className="text-xs text-rose-600 font-normal">(You)</span>
                              )}
                            </p>
                            <p className="text-[11px] text-stone-500 truncate mt-0.5">
                              {u.email}
                            </p>
                            <p className="text-[11px] text-stone-400">
                              @{u.username}
                            </p>
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase tracking-wide border whitespace-nowrap ${
                                u.role_name === "SUPER_ADMIN"
                                  ? "bg-rose-50 text-rose-700 border-rose-200"
                                  : u.role_name === "DEPARTMENT_OFFICER"
                                    ? "bg-sky-50 text-sky-700 border-sky-200"
                                    : "bg-amber-50 text-amber-800 border-amber-200"
                              }`}
                            >
                              {u.role_name}
                            </span>
                          </td>
                          <td className="py-3.5 px-3 text-stone-600 max-w-[200px]">
                            <div className="flex flex-col items-start gap-1">
                              <span className="leading-snug">
                                {u.office_name || "Zone Central Administration"}
                              </span>
                              {Boolean(u.is_office_head) && (
                                <span className="rounded-full bg-amber-100 border border-amber-200 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                  Office Head
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-3">
                            <span
                              className={`inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                                u.status === "ACTIVE"
                                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                  : "bg-rose-50 text-rose-700 border border-rose-200"
                              }`}
                            >
                              {u.status}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 pl-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => openEditModal(u)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 font-medium text-xs transition cursor-pointer"
                                title="Edit Administrator"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => openDeleteModal(u)}
                                disabled={isCurrent}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium transition cursor-pointer ${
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
                    })
                  )}
                </tbody>
              </table>
            </div>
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
            <div className="bg-white border-b border-stone-200 px-6 py-4 flex items-center justify-between">
              <h3 className="text-base font-semibold text-stone-900">
                {editingUser
                  ? "Update Administrator Account"
                  : "Create New Administrator"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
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
                    onChange={(e) => {
                      const nextRole = e.target.value;
                      setFormData((prev) => ({
                        ...prev,
                        roleName: nextRole,
                        departmentId:
                          nextRole === "SUPER_ADMIN" ? "" : prev.departmentId,
                      }));
                    }}
                    className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl bg-white font-normal focus:outline-none focus:border-amber-500"
                  >
                    <option value="SUPER_ADMIN">SUPER_ADMIN</option>
                    <option value="COMMUNICATION_OFFICER">COMMUNICATION_OFFICER</option>
                    <option value="DEPARTMENT_OFFICER">DEPARTMENT_OFFICER</option>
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

              {formData.roleName !== "SUPER_ADMIN" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-stone-700 mb-1.5">
                      Assigned Office {formData.roleName === "DEPARTMENT_OFFICER" ? "*" : "(Optional)"}
                    </label>
                    <select
                      required={formData.roleName === "DEPARTMENT_OFFICER"}
                      value={formData.departmentId}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          departmentId: e.target.value,
                          isOfficeHead: e.target.value ? formData.isOfficeHead : false,
                        })
                      }
                      className="w-full px-3.5 py-2.5 border border-stone-300 rounded-2xl bg-white font-normal focus:outline-none focus:border-amber-500"
                    >
                      <option value="">
                        {formData.roleName === "DEPARTMENT_OFFICER"
                          ? "Select Office..."
                          : "Zone Central Administration"}
                      </option>
                      {offices.map((off) => {
                        const existingAccount = officeAccountMap.get(Number(off.id));
                        return (
                          <option
                            key={off.id}
                            value={off.id}
                            disabled={Boolean(existingAccount)}
                          >
                            {off.office_name}
                            {existingAccount
                              ? ` (Already has account: ${existingAccount.full_name})`
                              : ""}
                          </option>
                        );
                      })}
                    </select>
                    {formData.roleName === "DEPARTMENT_OFFICER" &&
                      offices.length > 0 &&
                      offices.every((off) => officeAccountMap.has(Number(off.id))) && (
                        <p className="mt-1.5 text-[11px] font-medium text-amber-700">
                          Every existing office already has an administrator account. Create a new office in Directory &amp; Offices before adding another Department Officer.
                        </p>
                      )}
                  </div>

                  {Boolean(formData.departmentId) && (
                    <label className="flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-[#FAF8F5] px-3.5 py-2.5 text-xs text-stone-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(formData.isOfficeHead)}
                        onChange={(e) =>
                          setFormData({ ...formData, isOfficeHead: e.target.checked })
                        }
                        className="rounded border-stone-300 text-[#971A28] focus:ring-[#971A28]"
                      />
                      <span>
                        Designate as <strong>Office Head</strong> (one account per office)
                      </span>
                    </label>
                  )}
                </div>
              )}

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
                  Are you sure you want to permanently delete the administrator account for{" "}
                  <span className="font-medium text-stone-900">{deleteTarget.full_name}</span> (@{deleteTarget.username})? Their credentials will be removed while preserving published records and audit logs.
                </p>
                {deleteError && (
                  <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{deleteError}</span>
                  </div>
                )}
                <div className="flex justify-end gap-2.5 mt-6">
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteError("");
                      setDeleteTarget(null);
                    }}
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
