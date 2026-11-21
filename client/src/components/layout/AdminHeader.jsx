import React, { useState } from "react";
import { Landmark, ExternalLink, LogOut, Menu } from "lucide-react";
import { getMediaUrl } from "../../services/api";

/**
 * Admin CMS Top Header Bar (`client/src/components/layout/AdminHeader.jsx`)
 * Displays the official portal logo/emblem, active administrator role badge ('SUPER_ADMIN', 'EDITOR', 'APPROVER'),
 * role-contextual subtitle, Live Portal link, and Sign Out button.
 */
export function AdminHeader({
  adminRole = "SUPER_ADMIN",
  user = null,
  logoUrl = "",
  portalName = "Hadiya Zone CMS",
  onOpenPublicPortal = () => {},
  onViewLivePortal = null,
  onToggleSidebar = null,
  onLogout = () => {},
  isMobile = false,
}) {
  const [logoError, setLogoError] = useState(false);

  React.useEffect(() => {
    setLogoError(false);
  }, [logoUrl]);

  const effectiveRole = user?.role || adminRole;

  const roleBadgeClass =
    effectiveRole === "SUPER_ADMIN"
      ? "bg-[#E89C30] text-[#141416]"
      : effectiveRole === "EDITOR"
        ? "bg-sky-500/20 text-sky-300 border border-sky-400/30"
        : "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30";

  const roleLabel =
    effectiveRole === "SUPER_ADMIN"
      ? "SUPER ADMIN"
      : effectiveRole === "EDITOR"
        ? "CONTENT EDITOR"
        : "CONTENT APPROVER";

  const roleSubtitle =
    effectiveRole === "SUPER_ADMIN"
      ? "System Administration, Users & Portal Configuration"
      : effectiveRole === "EDITOR"
        ? `Editorial Workspace • ${user?.office || "Communication Affairs Office"}`
        : "Quality Assurance & Publication Authority";

  const handleOpenPortal = onViewLivePortal || onOpenPublicPortal;

  return (
    <header
      className={`bg-[#141416] text-white border-b border-zinc-800 ${
        isMobile ? "px-4 py-3" : "px-6 py-4"
      } flex flex-wrap items-center justify-between gap-3 shrink-0 z-30 min-h-[96px]`}
    >
      {/* Left Brand & Active Role Badge */}
      <div className="flex items-center gap-4">
        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-200 cursor-pointer"
            aria-label="Toggle navigation"
          >
            <Menu className="w-5 h-5" />
          </button>
        )}
        <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full bg-zinc-900 flex items-center justify-center text-white font-black shadow-xl shrink-0 overflow-hidden border-2 border-zinc-700/80 p-1">
          {logoUrl && !logoError ? (
            <img
              src={getMediaUrl(logoUrl)}
              alt="Hadiya Zone Emblem"
              className="w-full h-full object-contain"
              onError={() => setLogoError(true)}
            />
          ) : (
            <Landmark className="w-10 h-10 sm:w-12 sm:h-12 text-zinc-300" />
          )}
        </div>
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="font-extrabold text-base sm:text-lg tracking-tight text-white">
              Hadiya Zone CMS
            </span>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold uppercase tracking-wider ${roleBadgeClass}`}
            >
              {roleLabel}
            </span>
          </div>
          {!isMobile && (
            <p className="text-xs text-zinc-400 mt-1">{roleSubtitle}</p>
          )}
        </div>
      </div>

      {/* Right Actions: Live Portal + Sign Out */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleOpenPortal}
          className="px-3 py-1.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-bold text-zinc-200 flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <ExternalLink className="w-3.5 h-3.5 text-[#E89C30]" />
          {!isMobile && "Live Portal"}
        </button>

        <button
          type="button"
          onClick={onLogout}
          className="px-3 py-1.5 rounded-xl bg-zinc-900 hover:bg-red-950/80 border border-zinc-700 hover:border-red-800 text-xs font-bold text-zinc-300 hover:text-red-200 flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          {!isMobile && "Sign Out"}
        </button>
      </div>
    </header>
  );
}

export default AdminHeader;
