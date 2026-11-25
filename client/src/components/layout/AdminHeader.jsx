import React from "react";
import { Menu, ExternalLink } from "lucide-react";
import { motion } from "framer-motion";

const SECTION_LABELS = {
  dashboard: "System Overview",
  "approvals-mgmt": "Approval Queue",
  "news-mgmt": "News Articles",
  "announcements-mgmt": "Notices & Bids",
  "events-mgmt": "Public Events",
  "initiatives-mgmt": "Zone Initiatives",
  "offices-mgmt": "Zone Offices",
  "services-mgmt": "Public Services",
  "tourism-mgmt": "Tourism & Culture",
  "documents-mgmt": "Public Documents",
  "media-mgmt": "Media Library",
  "users-mgmt": "Administrators",
  "roles-mgmt": "Roles & Access",
  "settings-mgmt": "Portal Settings",
  "feedback-mgmt": "Citizen Feedback",
  "audit-mgmt": "Audit Trail",
};

/**
 * Enterprise Admin Header (`AdminHeader.jsx`)
 * Flush warm-charcoal top bar touching the left sidebar seamlessly,
 * displaying the mobile navigation toggle and active section badge on the left
 * and the animated Live Public Website pill button on the right.
 */
export function AdminHeader({
  activeSection = "dashboard",
  onToggleSidebar = () => {},
  onOpenPublicPortal = () => {},
}) {
  const sectionTitle = SECTION_LABELS[activeSection] || "Administration";

  return (
    <header className="sticky top-0 z-20 w-full bg-gradient-to-r from-[#2A2624] via-[#211E1C] to-[#1A1816] border-b border-stone-700/40 px-3.5 sm:px-6 py-2.5 shrink-0 shadow-xs">
      <motion.div
        initial={{ opacity: 0, y: -6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="max-w-5xl mx-auto flex items-center justify-between gap-3 min-w-0"
      >
        {/* Left: Mobile Sidebar Toggle & Active Section Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            className="lg:hidden p-1.5 rounded-full border border-stone-500 bg-[#322C28] hover:bg-[#413934] text-white cursor-pointer transition shrink-0"
            aria-label="Open navigation sidebar"
          >
            <Menu className="w-4.5 h-4.5" />
          </button>

          <span className="text-sm sm:text-base font-medium text-white truncate">
            {sectionTitle}
          </span>
        </div>

        {/* Right: Animated Live Public Website Button */}
        <div className="flex items-center shrink-0">
          <motion.button
            type="button"
            onClick={onOpenPublicPortal}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-1.5 rounded-full bg-[#7D131F] hover:bg-[#961928] border border-amber-400/60 text-xs sm:text-sm font-medium text-white shadow-2xs transition cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="sm:hidden">Live Site</span>
            <span className="hidden sm:inline">Live Public Website</span>
          </motion.button>
        </div>
      </motion.div>
    </header>
  );
}

export default AdminHeader;
