import React from "react";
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
} from "lucide-react";

/**
 * Role-Filtered Admin Sidebar Navigation (`client/src/components/layout/AdminSidebar.jsx`)
 * Dynamically filters navigation groups and items based on `adminRole`
 * ('SUPER_ADMIN' | 'EDITOR' | 'APPROVER') and includes "Zone Initiatives".
 */
export function AdminSidebar({
  adminRole = "SUPER_ADMIN",
  activeSection = "dashboard",
  onSelectSection = () => {},
  pendingReviewCount = 0,
  returnedCount = 0,
  unreadFeedbackCount = 0,
  user = null,
  isCompactNav = false,
}) {
  const effectiveRole = user?.role || adminRole;

  const adminNavItems = [
    {
      id: "dashboard",
      group: "OVERVIEW",
      label:
        effectiveRole === "EDITOR"
          ? "Editor Overview"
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
          ? "Pending Review Queue"
          : "Approval Queue",
      icon: ShieldCheck,
      badge: pendingReviewCount,
      roles: ["SUPER_ADMIN", "APPROVER"],
    },
    {
      id: "my-submissions",
      group: "WORKFLOW & REVIEW",
      label: "My Submissions",
      icon: Clock,
      badge: returnedCount,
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
      label: effectiveRole === "APPROVER" ? "Notice Reviews" : "Announcements",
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
      label: "Government Offices",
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
      label: effectiveRole === "APPROVER" ? "Review History" : "Audit Logs",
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
      ? "Ato Bereket Ergano"
      : effectiveRole === "EDITOR"
        ? "Abebe Tadesse"
        : "W/ro Tigist Lombo");

  const staffOffice =
    user?.office ||
    (effectiveRole === "SUPER_ADMIN"
      ? "ICT Directorate"
      : "Communication Office");

  const staffInitials = staffName
    .split(" ")
    .filter((p) => !p.includes("/"))
    .slice(0, 2)
    .map((n) => n[0])
    .join("")
    .toUpperCase();

  return (
    <aside
      className={`${
        isCompactNav
          ? "w-full bg-[#141416] text-white border-b border-zinc-800 px-3 py-2.5 flex overflow-x-auto gap-1.5 shrink-0"
          : "w-64 bg-[#141416] text-zinc-300 border-r border-zinc-800 flex flex-col justify-between shrink-0 h-full overflow-hidden"
      }`}
    >
      {isCompactNav ? (
        adminNavItems.map((item) => {
          const Icon = item.icon;
          const active = activeSection === item.id;
          return (
            <button
              type="button"
              key={item.id}
              onClick={() => onSelectSection(item.id)}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-all ${
                active
                  ? "bg-[#E89C30] text-[#141416]"
                  : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    active
                      ? "bg-[#141416] text-[#E89C30]"
                      : "bg-[#E89C30] text-[#141416]"
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })
      ) : (
        <>
          <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
            {adminNavGroups.map((groupName) => (
              <div key={groupName} className="space-y-1">
                <div className="px-3 text-[10px] font-extrabold uppercase tracking-widest text-zinc-500">
                  {groupName}
                </div>
                {adminNavItems
                  .filter((item) => item.group === groupName)
                  .map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => onSelectSection(item.id)}
                        className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-2 text-xs font-bold transition-all cursor-pointer ${
                          active
                            ? "bg-[#E89C30] text-[#141416] shadow-sm font-extrabold"
                            : "text-zinc-400 hover:bg-zinc-800/80 hover:text-white"
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              active ? "text-[#141416]" : "text-zinc-500"
                            }`}
                          />
                          <span className="truncate">{item.label}</span>
                        </span>
                        {item.badge > 0 && (
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                              active
                                ? "bg-[#141416] text-[#E89C30]"
                                : "bg-[#B4232D] text-white"
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>

          {/* Sticky Bottom Staff Profile Card */}
          <div className="p-3.5 border-t border-zinc-800/90 bg-[#0e0e11] shrink-0">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-zinc-800 border border-zinc-700 flex items-center justify-center text-xs font-extrabold text-[#E89C30] shrink-0">
                {staffInitials || "HZ"}
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-xs font-extrabold text-white truncate">
                  {staffName}
                </div>
                <div className="text-[11px] text-zinc-400 truncate">
                  {staffOffice}
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </aside>
  );
}

export default AdminSidebar;
