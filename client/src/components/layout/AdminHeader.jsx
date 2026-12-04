import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Menu,
  ExternalLink,
  Bell,
  Search,
  X,
  ArrowRight,
  AlertTriangle,
  ShieldAlert,
  Clock,
  FileCheck2,
  CalendarClock,
  Briefcase,
  Gavel,
  MessageSquare,
} from "lucide-react";
import { motion } from "framer-motion";
import { hasPerm, hasAnyPerm } from "../../utils/adminPermissions";

const getSectionTitle = (activeSection, user) => {
  const role = user?.role;
  if (activeSection === "dashboard") {
    if (role === "COMMUNICATION_OFFICER") return "Communication Affairs Overview";
    if (role === "DEPARTMENT_OFFICER") return "Department Desk Overview";
    return "System Overview";
  }

  const roleAwareLabels = {
    "approvals-mgmt": "Peer Review Queue",
    "my-submissions": "My Submissions",
    "service-requests-mgmt": "E-Service Requests",
    "appointments-mgmt": "Office Appointments",
    "vacancies-mgmt": "Vacancies & Careers",
    "procurement-mgmt": "Online Bid Submissions",
    "news-mgmt": "News Articles",
    "announcements-mgmt": "Notices & Bids",
    "events-mgmt": "Public Events",
    "initiatives-mgmt": "Zone Initiatives",
    "about-mgmt": "About Page Studio",
    "offices-mgmt": "Zone Offices",
    "woredas-mgmt": "Woredas",
    "services-mgmt": "Public Services",
    "tourism-mgmt": "Tourism & Culture",
    "documents-mgmt": "Public Documents",
    "media-mgmt": "Media Library",
    "users-mgmt": "Administrators",
    "resets-mgmt": "Password Reset Tickets",
    "roles-mgmt": "Roles & Access",
    "settings-mgmt": "System Settings",
    "feedback-mgmt": "Citizen Feedback",
    "audit-mgmt": role === "COMMUNICATION_OFFICER" ? "Review History" : "Audit Trail",
  };

  return roleAwareLabels[activeSection] || "Administration";
};

const QUICK_JUMP_DESTINATIONS = [
  { id: "dashboard", label: "Overview Dashboard", keywords: "home stats overview kpi", roles: ["SUPER_ADMIN", "COMMUNICATION_OFFICER", "DEPARTMENT_OFFICER"] },
  { id: "service-requests-mgmt", label: "E-Service Requests", keywords: "hz-srv service ticket request citizen", prefix: "HZ-SRV", requiredPerms: ["manage_service_requests"] },
  { id: "appointments-mgmt", label: "Office Appointments", keywords: "hz-apt visit appointment calendar slot", prefix: "HZ-APT", requiredPerms: ["manage_appointments"] },
  { id: "vacancies-mgmt", label: "Vacancies & Careers", keywords: "hz-job vacancy recruitment applicant candidate interview", prefix: "HZ-JOB", requiredPerms: ["manage_vacancies"] },
  { id: "procurement-mgmt", label: "Online Bid Submissions", keywords: "hz-bid procurement tender bid contractor cpo", prefix: "HZ-BID", requiredPerms: ["manage_procurement"] },
  { id: "feedback-mgmt", label: "Citizen Feedback & SLA", keywords: "hz-fdb feedback complaint sla overdue reply", prefix: "HZ-FDB", requiredPerms: ["manage_feedback", "respond_feedback"] },
  { id: "approvals-mgmt", label: "Peer Review Queue", keywords: "review approve pending publish", requiredPerms: ["review_content", "publish_content"] },
  { id: "my-submissions", label: "My Submissions", keywords: "returned drafts submitted", requiredPerms: ["create_content", "edit_content", "submit_content"] },
  { id: "news-mgmt", label: "News Articles", keywords: "news press cms", requiredPerms: ["create_content", "edit_content", "review_content"] },
  { id: "announcements-mgmt", label: "Notices & Tenders", keywords: "announcement directive tender bid notice", requiredPerms: ["create_content", "edit_content", "review_content"] },
  { id: "events-mgmt", label: "Public Events", keywords: "event calendar schedule meeting", requiredPerms: ["create_content", "edit_content", "review_content"] },
  { id: "initiatives-mgmt", label: "Zone Initiatives", keywords: "project development budget", requiredPerms: ["create_content", "edit_content", "review_content"] },
  { id: "about-mgmt", label: "About Page Studio", keywords: "about history vision mission multilingual", requiredPerms: ["create_content", "edit_content", "publish_content", "manage_settings"] },
  { id: "offices-mgmt", label: "Zone Offices", keywords: "department office directory", requiredPerms: ["manage_offices", "create_content", "edit_content", "review_content"] },
  { id: "woredas-mgmt", label: "Woredas", keywords: "district woreda", requiredPerms: ["manage_woredas"] },
  { id: "services-mgmt", label: "Public Services", keywords: "charter catalog fee", requiredPerms: ["create_content", "edit_content", "review_content"] },
  { id: "users-mgmt", label: "Administrators", keywords: "user staff account", requiredPerms: ["manage_users"] },
  { id: "resets-mgmt", label: "Password Resets", keywords: "password reset ticket forgot unlock", requiredPerms: ["manage_users"] },
  { id: "roles-mgmt", label: "Roles & Access", keywords: "permission rbac role", requiredPerms: ["manage_roles"] },
  { id: "audit-mgmt", label: "Audit Trail", keywords: "log security trail history", requiredPerms: ["view_audit_logs", "review_content"] },
  { id: "settings-mgmt", label: "System Settings", keywords: "logo portal config", requiredPerms: ["manage_settings"] },
];

/**
 * Enterprise Admin Header (`AdminHeader.jsx`)
 * Flush warm-charcoal top bar touching the left sidebar seamlessly,
 * with Ctrl+K Quick-Jump, operational Alerts Bell, and Live Site action.
 */
export function AdminHeader({
  user = null,
  activeSection = "dashboard",
  onToggleSidebar = () => {},
  onOpenPublicPortal = () => {},
  onNavigateSection = () => {},
  pendingReviewCount = 0,
  returnedCount = 0,
  unreadFeedbackCount = 0,
  overviewStats = null,
}) {
  const effectiveRole = user?.role || "SUPER_ADMIN";
  const effectiveUser = user || { role: effectiveRole };
  const sectionTitle = getSectionTitle(activeSection, effectiveUser);

  const [alertsOpen, setAlertsOpen] = useState(false);
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const alertsRef = useRef(null);
  const quickInputRef = useRef(null);

  const alertsStorageKey = `hadiya_seen_alerts_${effectiveUser?.id || effectiveRole}`;
  const [seenAlertKeys, setSeenAlertKeys] = useState(() => {
    try {
      const raw = localStorage.getItem(
        `hadiya_seen_alerts_${effectiveUser?.id || effectiveRole}`
      );
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(alertsStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setSeenAlertKeys(Array.isArray(parsed) ? parsed : []);
    } catch {
      setSeenAlertKeys([]);
    }
  }, [alertsStorageKey]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setQuickJumpOpen((prev) => !prev);
        setAlertsOpen(false);
      } else if (e.key === "Escape") {
        setQuickJumpOpen(false);
        setAlertsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    if (quickJumpOpen) {
      setTimeout(() => quickInputRef.current?.focus(), 40);
    } else {
      setQuickQuery("");
    }
  }, [quickJumpOpen]);

  useEffect(() => {
    const onClickOutside = (e) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target)) {
        setAlertsOpen(false);
      }
    };
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  const alerts = useMemo(() => {
    const list = [];
    const overdueSla = Number(overviewStats?.feedback?.overdueSla || 0);
    const pendingResets = Number(overviewStats?.users?.pendingPasswordResets || 0);
    const pendingSvc = Number(overviewStats?.serviceRequests?.pending || 0);
    const todayAppts = Number(overviewStats?.appointments?.todayCount || 0);
    const unscreenedApps = Number(overviewStats?.vacancies?.unscreenedApps || 0);
    const unreviewedBids = Number(overviewStats?.procurement?.unreviewedBids || 0);
    const unreadFb = Number(overviewStats?.feedback?.unread ?? unreadFeedbackCount ?? 0);
    const pendingReviews = Number(overviewStats?.contentStats?.pendingReview ?? pendingReviewCount ?? 0);
    const pendingReturns = Number(overviewStats?.contentStats?.returned ?? returnedCount ?? 0);

    const canFeedback = hasAnyPerm(effectiveUser, "manage_feedback", "respond_feedback");
    const canSvc = hasPerm(effectiveUser, "manage_service_requests");
    const canAppts = hasPerm(effectiveUser, "manage_appointments");
    const canVac = hasPerm(effectiveUser, "manage_vacancies");
    const canProc = hasPerm(effectiveUser, "manage_procurement");

    if (overdueSla > 0 && canFeedback) {
      list.push({
        id: "overdue-sla",
        title: `${overdueSla} Overdue 72h Feedback SLA`,
        desc: "Citizen inquiries waiting past 72h target response.",
        section: "feedback-mgmt",
        tone: "bg-rose-50 text-rose-800 border-rose-200",
        icon: AlertTriangle,
      });
    }
    if (pendingResets > 0 && effectiveRole === "SUPER_ADMIN") {
      list.push({
        id: "pwd-resets",
        title: `${pendingResets} Pending Password Reset${pendingResets > 1 ? "s" : ""}`,
        desc: "Staff reset requests awaiting review.",
        section: "resets-mgmt",
        tone: "bg-amber-50 text-amber-900 border-amber-200",
        icon: ShieldAlert,
      });
    }
    if (overdueSla > 0 && effectiveRole === "SUPER_ADMIN" && !canFeedback) {
      list.push({
        id: "zone-sla-breach",
        title: `${overdueSla} Overdue 72h Zone SLA`,
        desc: "Active escalated cases flagged on the Woreda Scorecard.",
        section: "dashboard",
        tone: "bg-rose-50 text-rose-800 border-rose-200",
        icon: AlertTriangle,
      });
    }
    if (pendingReviews > 0 && hasAnyPerm(effectiveUser, "review_content", "publish_content")) {
      list.push({
        id: "approvals",
        title: `${pendingReviews} Pending Approval${pendingReviews > 1 ? "s" : ""}`,
        desc: "Submissions awaiting review sign-off.",
        section: "approvals-mgmt",
        tone: "bg-amber-50 text-amber-900 border-amber-200",
        icon: Clock,
      });
    }
    if (
      pendingReturns > 0 &&
      hasAnyPerm(effectiveUser, "create_content", "edit_content", "submit_content")
    ) {
      list.push({
        id: "returned-subs",
        title: `${pendingReturns} Returned Submission${pendingReturns > 1 ? "s" : ""}`,
        desc: "Content returned for revision.",
        section: "my-submissions",
        tone: "bg-amber-50 text-amber-900 border-amber-200",
        icon: Clock,
      });
    }
    if (pendingSvc > 0 && canSvc) {
      list.push({
        id: "pending-srv",
        title: `${pendingSvc} Active E-Service Queue`,
        desc: "New or verifying citizen service filings.",
        section: "service-requests-mgmt",
        tone: "bg-stone-50 text-stone-800 border-stone-200",
        icon: FileCheck2,
      });
    }
    if (todayAppts > 0 && canAppts) {
      list.push({
        id: "today-apt",
        title: `${todayAppts} Office Visit${todayAppts > 1 ? "s" : ""} Today`,
        desc: "Booked visitors awaiting desk check-in today.",
        section: "appointments-mgmt",
        tone: "bg-stone-50 text-stone-800 border-stone-200",
        icon: CalendarClock,
      });
    }
    if (unscreenedApps > 0 && canVac) {
      list.push({
        id: "jobs-screen",
        title: `${unscreenedApps} Candidate${unscreenedApps > 1 ? "s" : ""} Awaiting Screening`,
        desc: "Submitted civil service job applications.",
        section: "vacancies-mgmt",
        tone: "bg-stone-50 text-stone-800 border-stone-200",
        icon: Briefcase,
      });
    }
    if (unreviewedBids > 0 && canProc) {
      list.push({
        id: "bids-eval",
        title: `${unreviewedBids} Sealed Bid${unreviewedBids > 1 ? "s" : ""} Awaiting Evaluation`,
        desc: "Vendor tender proposals queued for review.",
        section: "procurement-mgmt",
        tone: "bg-stone-50 text-stone-800 border-stone-200",
        icon: Gavel,
      });
    }
    if (unreadFb > 0 && canFeedback) {
      list.push({
        id: "unread-fb",
        title: `${unreadFb} Unread Citizen Feedback`,
        desc: "Newly submitted messages requiring response.",
        section: "feedback-mgmt",
        tone: "bg-stone-50 text-stone-800 border-stone-200",
        icon: MessageSquare,
      });
    }
    return list;
  }, [overviewStats, effectiveRole, effectiveUser, pendingReviewCount, returnedCount, unreadFeedbackCount]);

  const getAlertSignature = (a) => `${a.id}:${a.title}`;

  const unreadAlertsCount = useMemo(
    () => alerts.filter((a) => !seenAlertKeys.includes(getAlertSignature(a))).length,
    [alerts, seenAlertKeys]
  );

  const markAlertsAsSeen = useCallback(() => {
    if (alerts.length === 0) return;
    const activeKeys = alerts.map(getAlertSignature);
    setSeenAlertKeys((prev) => {
      const next = Array.from(new Set([...prev, ...activeKeys]));
      try {
        localStorage.setItem(alertsStorageKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }, [alerts, alertsStorageKey]);

  const roleDestinations = useMemo(
    () =>
      QUICK_JUMP_DESTINATIONS.filter((d) => {
        if (d.requiredPerms) {
          return hasAnyPerm(effectiveUser, ...d.requiredPerms);
        }
        return d.roles.includes(effectiveRole);
      }),
    [effectiveRole, effectiveUser]
  );

  const filteredDestinations = useMemo(() => {
    const q = quickQuery.trim().toLowerCase();
    if (!q) return roleDestinations.slice(0, 8);
    const upper = q.toUpperCase();
    return roleDestinations.filter(
      (d) =>
        d.label.toLowerCase().includes(q) ||
        d.keywords.includes(q) ||
        (d.prefix && upper.startsWith(d.prefix.slice(0, Math.min(6, upper.length))))
    );
  }, [quickQuery, roleDestinations]);

  return (
    <>
      <header className="print:hidden sticky top-0 z-20 w-full bg-gradient-to-r from-[#2A2624] via-[#211E1C] to-[#1A1816] border-b border-stone-700/40 px-3.5 sm:px-6 py-2.5 shrink-0 shadow-xs">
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

          {/* Right: Quick-Jump, Operational Alerts Bell, Live Site */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setQuickJumpOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-full border border-stone-600/70 bg-[#2E2926] px-3 py-1.5 text-xs text-stone-200 hover:border-amber-400/60 hover:text-white transition cursor-pointer"
              title="Quick Jump & Ticket Prefix Lookup (Ctrl+K)"
            >
              <Search className="w-3.5 h-3.5 text-amber-400" />
              <span>Quick Jump</span>
              <kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-stone-300">
                Ctrl+K
              </kbd>
            </button>

            <div ref={alertsRef} className="relative">
              <button
                type="button"
                onClick={() => {
                  markAlertsAsSeen();
                  setAlertsOpen((o) => !o);
                }}
                className="relative inline-flex items-center justify-center rounded-full border border-stone-600/70 bg-[#2E2926] p-2 text-stone-200 hover:border-amber-400/60 hover:text-white transition cursor-pointer"
                aria-label="Operational alerts"
              >
                <Bell className="w-4 h-4" />
                {unreadAlertsCount > 0 && (
                  <span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-[#B11E2E] px-1 text-[10px] font-extrabold text-white">
                    {unreadAlertsCount}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] rounded-2xl border border-stone-200 bg-white p-3 shadow-2xl z-50">
                  <div className="mb-2 flex items-center justify-between border-b border-stone-100 pb-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-stone-700">
                      Operational Alerts
                    </span>
                    <span className="text-[11px] font-semibold text-stone-400">
                      {alerts.length} active
                    </span>
                  </div>
                  {alerts.length === 0 ? (
                    <p className="py-5 text-center text-xs text-stone-500">
                      All service queues and SLAs are currently clear.
                    </p>
                  ) : (
                    <div className="max-h-72 space-y-2 overflow-y-auto">
                      {alerts.map((a) => {
                        const Icon = a.icon;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              markAlertsAsSeen();
                              setAlertsOpen(false);
                              onNavigateSection(a.section);
                            }}
                            className={`w-full rounded-xl border p-2.5 text-left transition hover:shadow-xs cursor-pointer ${a.tone}`}
                          >
                            <div className="flex items-start gap-2">
                              <Icon size={15} className="mt-0.5 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-extrabold leading-tight">{a.title}</p>
                                <p className="mt-0.5 text-[11px] opacity-85">{a.desc}</p>
                              </div>
                              <ArrowRight size={13} className="mt-0.5 shrink-0 opacity-60" />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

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

      {/* Ctrl+K Quick-Jump Modal */}
      {quickJumpOpen && (
        <div
          onClick={() => setQuickJumpOpen(false)}
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 pt-20 p-4 backdrop-blur-[2px]"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl"
          >
            <div className="flex items-center gap-2 border-b border-stone-200 px-4 py-3">
              <Search size={16} className="text-[#971A28]" />
              <input
                ref={quickInputRef}
                type="text"
                value={quickQuery}
                onChange={(e) => setQuickQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && filteredDestinations[0]) {
                    onNavigateSection(filteredDestinations[0].id);
                    setQuickJumpOpen(false);
                  }
                }}
                placeholder={
                  effectiveRole === "DEPARTMENT_OFFICER"
                    ? "Jump to module or type ticket prefix (HZ-SRV, HZ-JOB, HZ-BID, HZ-FDB)..."
                    : effectiveRole === "COMMUNICATION_OFFICER"
                      ? "Jump to News, Notices, Approvals, Services, Documents, or Media..."
                      : "Jump to Users, Password Resets, Offices, Woredas, Audit, or Settings..."
                }
                className="flex-1 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setQuickJumpOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="max-h-80 overflow-y-auto divide-y divide-stone-100">
              {filteredDestinations.length === 0 ? (
                <p className="p-6 text-center text-xs text-stone-500">
                  No matching workspace found for "{quickQuery}".
                </p>
              ) : (
                filteredDestinations.map((dest) => (
                  <button
                    key={dest.id}
                    type="button"
                    onClick={() => {
                      onNavigateSection(dest.id);
                      setQuickJumpOpen(false);
                    }}
                    className="flex w-full items-center justify-between px-4 py-3 text-left text-xs hover:bg-amber-50/60 transition cursor-pointer"
                  >
                    <div>
                      <p className="font-bold text-[#141517]">{dest.label}</p>
                      {dest.prefix && (
                        <p className="text-[11px] text-stone-500">
                          Reference prefix: <span className="font-mono font-semibold text-[#971A28]">{dest.prefix}-*</span>
                        </p>
                      )}
                    </div>
                    <ArrowRight size={14} className="text-stone-400" />
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default AdminHeader;
