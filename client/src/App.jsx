import React, { useState, useEffect, useCallback } from "react";
import { AuthProvider, useAuth } from "./context/AuthContext";
import AdminHeader from "./components/layout/AdminHeader";
import AdminSidebar from "./components/layout/AdminSidebar";
import { portalApi } from "./services/api";

// Developer 1 (Track 1) Admin Governance Pages
import AdminLoginPage from "./pages/admin/AdminLoginPage";
import DashboardOverview from "./pages/admin/DashboardOverview";
import ApprovalsQueuePage from "./pages/admin/ApprovalsQueuePage";
import UsersAndRolesPage from "./pages/admin/UsersAndRolesPage";
import PortalSettingsPage from "./pages/admin/PortalSettingsPage";
import FeedbackAndAuditPage from "./pages/admin/FeedbackAndAuditPage";

// Developer 2 (Track 2) Admin Content Studio & Directory Pages
import ContentManagementPage from "./pages/admin/ContentManagementPage";
import DirectoryAndMediaPage from "./pages/admin/DirectoryAndMediaPage";

const SECTION_ALIASES = {
  overview: "dashboard",
  dashboard: "dashboard",
  approvals: "approvals-mgmt",
  "approvals-queue": "approvals-mgmt",
  users: "users-mgmt",
  roles: "roles-mgmt",
  settings: "settings-mgmt",
  "portal-settings": "settings-mgmt",
  feedback: "feedback-mgmt",
  audit: "audit-mgmt",
  "audit-logs": "audit-mgmt",
  news: "news-mgmt",
  announcements: "announcements-mgmt",
  events: "events-mgmt",
  initiatives: "initiatives-mgmt",
  offices: "offices-mgmt",
  services: "services-mgmt",
  tourism: "tourism-mgmt",
  documents: "documents-mgmt",
  media: "media-mgmt",
};

function AdminPortalShell() {
  const { user, isAuthenticated, logout } = useAuth();
  const [activeSection, setActiveSection] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = useState(0);
  const [portalSettings, setPortalSettings] = useState(null);

  const fetchPortalSettings = useCallback(async () => {
    try {
      const res = await portalApi.getPortalSettings();
      if (res.data?.data) {
        setPortalSettings(res.data.data);
      }
    } catch (err) {
      console.warn("Could not load portal settings for admin shell:", err);
    }
  }, []);

  const handleSettingsUpdated = useCallback((newLogoOrSettings) => {
    if (typeof newLogoOrSettings === "string") {
      setPortalSettings((prev) => ({
        ...(prev || {}),
        logo_url: newLogoOrSettings,
      }));
    } else if (newLogoOrSettings && typeof newLogoOrSettings === "object") {
      setPortalSettings((prev) => ({
        ...(prev || {}),
        ...newLogoOrSettings,
      }));
    }
    fetchPortalSettings();
  }, [fetchPortalSettings]);

  useEffect(() => {
    if (isAuthenticated) {
      fetchPortalSettings();
    }
  }, [isAuthenticated, fetchPortalSettings]);

  const navigateToSection = (section) => {
    setActiveSection(SECTION_ALIASES[section] || section);
    setSidebarOpen(false);
  };

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    let cancelled = false;

    Promise.allSettled([
      portalApi.getAdminContents({ status: "PENDING_REVIEW" }),
      user.role === "SUPER_ADMIN"
        ? portalApi.getFeedbackList({ status: "NEW" })
        : Promise.resolve({ data: { data: [] } }),
    ]).then(([contentsRes, feedbackRes]) => {
      if (cancelled) return;
      if (contentsRes.status === "fulfilled") {
        const list = contentsRes.value.data?.data || [];
        setPendingReviewCount(
          list.filter((c) => c.status === "PENDING_REVIEW").length,
        );
      }
      if (feedbackRes.status === "fulfilled") {
        const fb = feedbackRes.value.data?.data || [];
        setUnreadFeedbackCount(fb.filter((f) => f.status === "NEW").length);
      }
    });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user, activeSection]);

  // If not logged in, show the centralized Login & Forgot Password page
  if (!isAuthenticated || !user) {
    return (
      <AdminLoginPage onLoginSuccess={() => setActiveSection("dashboard")} />
    );
  }

  const renderActiveAdminView = () => {
    switch (activeSection) {
      case "dashboard":
        return <DashboardOverview onNavigateTab={navigateToSection} />;

      case "approvals-mgmt":
        return <ApprovalsQueuePage />;

      // Content Modules (News, Announcements, Public Events, Zone Initiatives)
      case "news-mgmt":
        return <ContentManagementPage contentType="NEWS" />;

      case "announcements-mgmt":
        return <ContentManagementPage contentType="ANNOUNCEMENT" />;

      case "events-mgmt":
        return <ContentManagementPage contentType="EVENT" />;

      case "initiatives-mgmt":
        return <ContentManagementPage contentType="INITIATIVE" />;

      // Zone Directory & Files/Repository Modules
      case "offices-mgmt":
        return <DirectoryAndMediaPage activeModule="offices" />;

      case "services-mgmt":
        return <DirectoryAndMediaPage activeModule="services" />;

      case "tourism-mgmt":
        return <DirectoryAndMediaPage activeModule="tourism" />;

      case "documents-mgmt":
        return <DirectoryAndMediaPage activeModule="documents" />;

      case "media-mgmt":
        return <DirectoryAndMediaPage activeModule="media" />;

      // Governance & System Modules
      case "users-mgmt":
      case "roles-mgmt":
        return <UsersAndRolesPage />;

      case "settings-mgmt":
        return <PortalSettingsPage onSettingsUpdated={handleSettingsUpdated} />;

      case "feedback-mgmt":
        return <FeedbackAndAuditPage initialView="FEEDBACK" />;

      case "audit-mgmt":
        return <FeedbackAndAuditPage initialView="AUDIT" />;

      default:
        return <DashboardOverview onNavigateTab={navigateToSection} />;
    }
  };

  return (
    <div className="h-screen bg-[#F4F5F7] flex flex-col font-sans overflow-hidden">
      <AdminHeader
        user={user}
        logoUrl={portalSettings?.logo_url}
        portalName={portalSettings?.portal_name}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        onLogout={logout}
        onOpenPublicPortal={() =>
          window.open("http://localhost:5000/api/public/home", "_blank")
        }
      />
      <div className="flex flex-1 overflow-hidden relative">
        <div className="hidden lg:block h-full shrink-0">
          <AdminSidebar
            user={user}
            activeSection={activeSection}
            onSelectSection={navigateToSection}
            pendingReviewCount={pendingReviewCount}
            unreadFeedbackCount={unreadFeedbackCount}
          />
        </div>
        {sidebarOpen && (
          <div className="lg:hidden fixed inset-0 z-40 flex">
            <div
              className="fixed inset-0 bg-black/50"
              onClick={() => setSidebarOpen(false)}
            />
            <div className="relative z-50 h-full">
              <AdminSidebar
                user={user}
                activeSection={activeSection}
                onSelectSection={navigateToSection}
                pendingReviewCount={pendingReviewCount}
                unreadFeedbackCount={unreadFeedbackCount}
              />
            </div>
          </div>
        )}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {renderActiveAdminView()}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AdminPortalShell />
    </AuthProvider>
  );
}
