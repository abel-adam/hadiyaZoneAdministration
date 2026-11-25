import React, { useState, useEffect, useRef } from "react";
import {
  LayoutDashboard,
  ShieldCheck,
  Clock,
  Newspaper,
  Megaphone,
  Calendar,
  Sparkles,
  Building2,
  Layers,
  Compass,
  FileText,
  Image as ImageIcon,
  MessageSquare,
  Users,
  Settings,
  Landmark,
  ExternalLink,
  LogOut,
  X,
  ChevronRight,
  UserCog,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ChevronUp,
  Eye,
  EyeOff,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { getMediaUrl } from "../../services/api";
import { useAuth } from "../../context/AuthContext";

/**
 * Enterprise Admin Sidebar Navigation (`AdminSidebar.jsx`)
 * Warm charcoal floating rounded sidebar (w-60, rounded-3xl) with animated
 * navigation pill, crimson/amber accents, and floating profile popover with
 * password visibility toggles.
 */
export function AdminSidebar({
  adminRole = "SUPER_ADMIN",
  activeSection = "dashboard",
  onSelectSection = () => {},
  pendingReviewCount = 0,
  returnedCount = 0,
  unreadFeedbackCount = 0,
  user = null,
  logoUrl = "",
  onLogout = () => {},
  onOpenPublicPortal = () => {},
  onCloseMobile = null,
}) {
  const { updateProfile } = useAuth();
  const [logoError, setLogoError] = useState(false);
  const [hoveredItemId, setHoveredItemId] = useState(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);

  const [profileForm, setProfileForm] = useState({
    fullName: "",
    email: "",
    currentPassword: "",
    newPassword: "",
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState(null);

  const profileContainerRef = useRef(null);

  useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  useEffect(() => {
    if (user) {
      setProfileForm({
        fullName: user.fullName || "",
        email: user.email || "",
        currentPassword: "",
        newPassword: "",
      });
    }
  }, [user, profileOpen]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (
        profileContainerRef.current &&
        !profileContainerRef.current.contains(e.target)
      ) {
        setProfileOpen(false);
        setEditMode(false);
        setProfileFeedback(null);
        setShowCurrentPassword(false);
        setShowNewPassword(false);
      }
    }
    if (profileOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [profileOpen]);

  const effectiveRole = user?.role || adminRole;

  const adminNavItems = [
    {
      id: "dashboard",
      group: "OVERVIEW",
      label:
        effectiveRole === "EDITOR"
          ? "Editorial Overview"
          : effectiveRole === "APPROVER"
            ? "Approver Overview"
            : "System Overview",
      icon: LayoutDashboard,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "approvals-mgmt",
      group: "WORKFLOW & REVIEW",
      label:
        effectiveRole === "APPROVER"
          ? "Pending Queue"
          : "Approval Queue",
      icon: ShieldCheck,
      badge: pendingReviewCount,
      badgeColor: "bg-gradient-to-r from-rose-500 to-amber-500 text-white",
      roles: ["SUPER_ADMIN", "APPROVER"],
    },
    {
      id: "my-submissions",
      group: "WORKFLOW & REVIEW",
      label: "My Submissions",
      icon: Clock,
      badge: returnedCount,
      badgeColor: "bg-amber-500 text-white",
      roles: ["EDITOR"],
    },
    {
      id: "news-mgmt",
      group: "CONTENT MODULES",
      label: effectiveRole === "APPROVER" ? "News Reviews" : "News Articles",
      icon: Newspaper,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "announcements-mgmt",
      group: "CONTENT MODULES",
      label:
        effectiveRole === "APPROVER"
          ? "Notice Reviews"
          : "Notices & Bids",
      icon: Megaphone,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "events-mgmt",
      group: "CONTENT MODULES",
      label: effectiveRole === "APPROVER" ? "Event Reviews" : "Public Events",
      icon: Calendar,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "initiatives-mgmt",
      group: "CONTENT MODULES",
      label:
        effectiveRole === "APPROVER"
          ? "Initiative Reviews"
          : "Zone Initiatives",
      icon: Sparkles,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "offices-mgmt",
      group: "ZONE DIRECTORY",
      label: "Zone Offices",
      icon: Building2,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "services-mgmt",
      group: "ZONE DIRECTORY",
      label: "Public Services",
      icon: Layers,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "tourism-mgmt",
      group: "ZONE DIRECTORY",
      label: "Tourism & Culture",
      icon: Compass,
      roles: ["SUPER_ADMIN", "EDITOR"],
    },
    {
      id: "documents-mgmt",
      group: "FILES & REPOSITORY",
      label: "Public Documents",
      icon: FileText,
      roles: ["SUPER_ADMIN", "EDITOR", "APPROVER"],
    },
    {
      id: "media-mgmt",
      group: "FILES & REPOSITORY",
      label: "Media Library",
      icon: ImageIcon,
      roles: ["SUPER_ADMIN", "EDITOR"],
    },
    {
      id: "feedback-mgmt",
      group: "GOVERNANCE & SYSTEM",
      label: "Citizen Feedback",
      icon: MessageSquare,
      badge: unreadFeedbackCount,
      badgeColor: "bg-gradient-to-r from-rose-500 to-amber-500 text-white",
      roles: ["SUPER_ADMIN"],
    },
    {
      id: "users-mgmt",
      group: "GOVERNANCE & SYSTEM",
      label: "Administrators",
      icon: Users,
      roles: ["SUPER_ADMIN"],
    },
    {
      id: "audit-mgmt",
      group: "GOVERNANCE & SYSTEM",
      label: effectiveRole === "APPROVER" ? "Review History" : "Audit Trail",
      icon: Clock,
      roles: ["SUPER_ADMIN", "APPROVER"],
    },
    {
      id: "settings-mgmt",
      group: "GOVERNANCE & SYSTEM",
      label: "System Settings",
      icon: Settings,
      roles: ["SUPER_ADMIN"],
    },
  ].filter((item) => item.roles.includes(effectiveRole));

  const adminNavGroups = Array.from(new Set(adminNavItems.map((i) => i.group)));

  const staffName =
    user?.fullName ||
    (effectiveRole === "SUPER_ADMIN"
      ? "Mr. Abel Adam"
      : effectiveRole === "EDITOR"
        ? "Abebe Tadesse"
        : "W/ro Tigist Lombo");

  const staffOffice =
    user?.office ||
    (effectiveRole === "SUPER_ADMIN"
      ? "Zone Communication Affairs"
      : "Editorial Office");

  const staffEmail = user?.email || "admin@hadiya.gov.et";
  const staffUsername = user?.username || "abel.adam";

  const staffInitials = staffName
    .split(" ")
    .filter((p) => !p.includes("/"))
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  const roleBadgeStyle =
    effectiveRole === "SUPER_ADMIN"
      ? "bg-amber-950 text-amber-300 border border-amber-400/50"
      : effectiveRole === "EDITOR"
        ? "bg-rose-950 text-rose-200 border border-rose-400/50"
        : "bg-emerald-950 text-emerald-200 border border-emerald-400/50";

  const roleLabel =
    effectiveRole === "SUPER_ADMIN"
      ? "SUPER ADMIN"
      : effectiveRole === "EDITOR"
        ? "EDITOR"
        : "APPROVER";

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileFeedback(null);

    try {
      const payload = {
        fullName: profileForm.fullName,
        email: profileForm.email,
      };
      if (profileForm.newPassword.trim()) {
        payload.currentPassword = profileForm.currentPassword;
        payload.newPassword = profileForm.newPassword;
      }

      await updateProfile(payload);
      setProfileFeedback({
        type: "success",
        text: "Profile updated successfully.",
      });
      setProfileForm((prev) => ({
        ...prev,
        currentPassword: "",
        newPassword: "",
      }));
      setShowCurrentPassword(false);
      setShowNewPassword(false);
      setTimeout(() => {
        setEditMode(false);
        setProfileFeedback(null);
      }, 1200);
    } catch (err) {
      setProfileFeedback({
        type: "error",
        text:
          err.response?.data?.message || "Could not update profile details.",
      });
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <motion.aside
      initial={{ opacity: 0, x: -12 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.28, ease: "easeOut" }}
      className="w-60 bg-gradient-to-b from-[#2A2624] via-[#211E1C] to-[#1A1816] text-stone-100 border-r border-stone-700/60 flex flex-col justify-between shrink-0 h-full relative select-none"
    >
      {/* 1. Header: Emblem & Administration Brand */}
      <div className="relative z-10 px-4 pt-4 pb-3.5 border-b border-stone-700/60">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-[#382A24] border border-amber-400/60 p-1.5 flex items-center justify-center shrink-0 shadow-sm">
              {logoUrl && !logoError ? (
                <img
                  src={getMediaUrl(logoUrl)}
                  alt="Hadiya Zone Emblem"
                  className="w-full h-full object-contain rounded-full"
                  onError={() => setLogoError(true)}
                />
              ) : (
                <Landmark className="w-4 h-4 text-amber-300" />
              )}
            </div>
            <div className="min-w-0">
              <span className="font-medium text-sm text-white truncate block">
                Hadiya Zone
              </span>
              <p className="text-[11px] text-stone-300 truncate font-normal">
                Administration Website
              </p>
            </div>
          </div>

          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="lg:hidden p-1.5 rounded-full text-stone-300 hover:text-white hover:bg-[#383330] cursor-pointer"
              aria-label="Close sidebar"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 2. Scrollable Navigation Groups */}
      <div
        onMouseLeave={() => setHoveredItemId(null)}
        className="relative z-10 flex-1 overflow-y-auto px-3 py-3.5 space-y-5 custom-scrollbar"
      >
        {adminNavGroups.map((groupName) => (
          <div key={groupName} className="space-y-1">
            <div className="px-3 pb-0.5 text-[10px] font-semibold uppercase tracking-widest text-stone-300">
              {groupName}
            </div>
            {adminNavItems
              .filter((item) => item.group === groupName)
              .map((item) => {
                const Icon = item.icon;
                const active = activeSection === item.id;
                const hovered = hoveredItemId === item.id && !active;
                return (
                  <button
                    type="button"
                    key={item.id}
                    onMouseEnter={() => setHoveredItemId(item.id)}
                    onClick={() => {
                      onSelectSection(item.id);
                      if (onCloseMobile) onCloseMobile();
                    }}
                    className={`w-full group px-3 py-2 rounded-full flex items-center justify-between gap-2 text-[13.5px] transition-colors duration-200 cursor-pointer text-left relative ${
                      active
                        ? "text-white font-medium"
                        : hovered
                          ? "text-white font-normal"
                          : "text-stone-200 font-normal"
                    }`}
                  >
                    {hovered && (
                      <motion.span
                        layoutId="hoverSidebarPill"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-[#312C29] border border-stone-600/40"
                      />
                    )}
                    {active && (
                      <motion.span
                        layoutId="activeSidebarPill"
                        transition={{ type: "spring", stiffness: 380, damping: 32 }}
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-[#7D131F] to-[#9E1C2B] ring-1 ring-amber-400/50 shadow-xs"
                      />
                    )}
                    <div className="flex items-center gap-2.5 min-w-0 relative z-10">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          active || hovered
                            ? "text-amber-300"
                            : "text-stone-300"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge > 0 ? (
                      <span
                        className={`relative z-10 px-2 py-0.5 rounded-full text-[10px] font-medium tracking-tight shrink-0 ${
                          item.badgeColor || "bg-rose-600 text-white"
                        }`}
                      >
                        {item.badge}
                      </span>
                    ) : (
                      active && (
                        <ChevronRight className="relative z-10 w-3.5 h-3.5 text-amber-300/80 shrink-0" />
                      )
                    )}
                  </button>
                );
              })}
          </div>
        ))}
      </div>

      {/* 3. Footer: Public Website Link + Floating Interactive Profile */}
      <div
        ref={profileContainerRef}
        className="relative z-10 p-3 border-t border-stone-700/60 space-y-2 bg-[#171513]"
      >
        <button
          type="button"
          onClick={onOpenPublicPortal}
          className="w-full px-3.5 py-2 rounded-2xl bg-[#2D2825] hover:bg-[#39332F] border border-stone-600/60 hover:border-amber-400/60 text-[13px] font-normal text-stone-100 hover:text-white flex items-center justify-between transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <ExternalLink className="w-3.5 h-3.5 text-amber-400" />
            <span>Public Website</span>
          </span>
        </button>

        {/* Clickable Profile Bar */}
        <button
          type="button"
          onClick={() => {
            setProfileOpen((prev) => !prev);
            setEditMode(false);
            setProfileFeedback(null);
            setShowCurrentPassword(false);
            setShowNewPassword(false);
          }}
          className={`w-full p-2 rounded-2xl border flex items-center justify-between gap-2 cursor-pointer transition text-left ${
            profileOpen
              ? "bg-[#3D2E22] border-amber-400/60"
              : "bg-[#2D2825] hover:bg-[#39332F] border-stone-600/60"
          }`}
          title="Account options"
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-rose-600 to-amber-500 flex items-center justify-center text-xs font-medium text-white shrink-0 shadow-sm">
              {staffInitials || "HZ"}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-medium text-white truncate">
                {staffName}
              </div>
              <div className="text-[11px] text-stone-300 truncate font-normal">
                {staffOffice}
              </div>
            </div>
          </div>

          <ChevronUp
            className={`w-4 h-4 text-stone-300 shrink-0 transition-transform duration-200 ${
              profileOpen ? "rotate-180 text-amber-300" : ""
            }`}
          />
        </button>

        {/* Animated Modern Floating Profile Popover */}
        <AnimatePresence>
          {profileOpen && (
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 8 }}
              transition={{ type: "spring", stiffness: 400, damping: 28 }}
              className="absolute bottom-full left-2.5 right-2.5 mb-2 lg:bottom-2 lg:left-full lg:right-auto lg:ml-3.5 lg:mb-0 lg:w-80 rounded-3xl bg-white border border-stone-200/90 shadow-2xl z-50 overflow-hidden text-stone-800"
            >
              {/* Popover Header */}
              <div className="p-4 bg-gradient-to-r from-[#FAF8F5] via-amber-50/40 to-[#FAF8F5] border-b border-stone-200/80 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-rose-600 to-amber-500 text-white flex items-center justify-center text-sm font-medium shrink-0 shadow-sm">
                    {staffInitials || "HZ"}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-stone-900 truncate">
                      {staffName}
                    </p>
                    <p className="text-xs text-stone-500 truncate font-normal">
                      {staffEmail}
                    </p>
                  </div>
                </div>
              </div>

              {!editMode ? (
                <div className="p-3 space-y-1">
                  <div className="px-3.5 py-2.5 rounded-2xl bg-[#F8F7F5] border border-stone-200/60 text-xs text-stone-600 space-y-1.5 mb-2">
                    <div className="flex justify-between">
                      <span className="text-stone-400">Username</span>
                      <span className="text-stone-800 font-medium">@{staffUsername}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-stone-400">Department</span>
                      <span className="text-stone-800 font-medium truncate max-w-[160px]">
                        {staffOffice}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setEditMode(true);
                      setProfileFeedback(null);
                    }}
                    className="w-full px-3.5 py-2.5 rounded-2xl hover:bg-amber-50/70 text-stone-700 hover:text-amber-900 text-sm font-medium flex items-center justify-between transition cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5">
                      <UserCog className="w-4 h-4 text-amber-600" />
                      <span>Update Profile</span>
                    </span>
                    <ChevronRight className="w-4 h-4 text-stone-400" />
                  </button>

                  <div className="pt-1 mt-1 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="w-full px-3.5 py-2.5 rounded-2xl hover:bg-rose-50 text-rose-600 text-sm font-medium flex items-center gap-2.5 transition cursor-pointer"
                    >
                      <LogOut className="w-4 h-4 text-rose-600" />
                      <span>Log Out</span>
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveProfile} className="p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-sm font-medium text-stone-900">
                      Update Profile
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setEditMode(false);
                        setProfileFeedback(null);
                      }}
                      className="text-xs text-stone-500 hover:text-stone-800 cursor-pointer"
                    >
                      Back
                    </button>
                  </div>

                  {profileFeedback && (
                    <div
                      className={`p-2.5 rounded-2xl border flex items-center gap-2 text-xs font-normal ${
                        profileFeedback.type === "success"
                          ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                          : "bg-rose-50 border-rose-200 text-rose-700"
                      }`}
                    >
                      {profileFeedback.type === "success" ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0" />
                      )}
                      <span>{profileFeedback.text}</span>
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profileForm.fullName}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, fullName: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-2xl border border-stone-200 focus:outline-none focus:border-amber-500 font-normal"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-stone-600 mb-1">
                      Official Email
                    </label>
                    <input
                      type="email"
                      required
                      value={profileForm.email}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, email: e.target.value })
                      }
                      className="w-full px-3.5 py-2 text-sm rounded-2xl border border-stone-200 focus:outline-none focus:border-amber-500 font-normal"
                    />
                  </div>

                  <div className="pt-1 border-t border-stone-100 space-y-2">
                    <p className="text-[11px] text-stone-400 font-normal">
                      Optional: Leave password fields empty to keep current password.
                    </p>
                    <div className="relative">
                      <input
                        type={showCurrentPassword ? "text" : "password"}
                        placeholder="Current password"
                        value={profileForm.currentPassword}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            currentPassword: e.target.value,
                          })
                        }
                        className="w-full pl-3.5 pr-10 py-2 text-sm rounded-2xl border border-stone-200 focus:outline-none focus:border-amber-500 font-normal"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword((prev) => !prev)}
                        aria-label={showCurrentPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                      >
                        {showCurrentPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    <div className="relative">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        placeholder="New password"
                        value={profileForm.newPassword}
                        onChange={(e) =>
                          setProfileForm({
                            ...profileForm,
                            newPassword: e.target.value,
                          })
                        }
                        className="w-full pl-3.5 pr-10 py-2 text-sm rounded-2xl border border-stone-200 focus:outline-none focus:border-amber-500 font-normal"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        aria-label={showNewPassword ? "Hide password" : "Show password"}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 cursor-pointer"
                      >
                        {showNewPassword ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        onLogout();
                      }}
                      className="text-xs font-medium text-rose-600 hover:text-rose-700 flex items-center gap-1 cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Log Out</span>
                    </button>

                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-4 py-2 rounded-full bg-gradient-to-r from-rose-600 to-amber-600 hover:from-rose-700 hover:to-amber-700 text-white text-xs font-medium flex items-center gap-1.5 transition cursor-pointer disabled:opacity-60"
                    >
                      {savingProfile && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      <span>Save Changes</span>
                    </button>
                  </div>
                </form>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.aside>
  );
}

export default AdminSidebar;
