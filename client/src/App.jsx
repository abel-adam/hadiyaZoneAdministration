// client/src/App.jsx
import React, { useState, useEffect, useCallback } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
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

// Public Portal Layout & Pages
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import HomePage from "./pages/public/HomePage";
import AboutPage from "./pages/public/AboutPage";
import InitiativesPage from "./pages/public/InitiativesPage";
import NewsPage from "./pages/public/NewsPage";
import NewsDetailPage from "./pages/public/NewsDetailPage";
import OfficesPage from "./pages/public/OfficesPage";
import OfficeDetailPage from "./pages/public/OfficeDetailPage";
import ServicesPage from "./pages/public/ServicesPage";
import TourismPage from "./pages/public/TourismPage";
import DocumentsPage from "./pages/public/DocumentsPage";
import GalleryPage from "./pages/public/GalleryPage";
import SearchPage from "./pages/public/SearchPage";
import ContactPage from "./pages/public/ContactPage";

const SECTION_ALIASES = {
  overview: "dashboard",
  dashboard: "dashboard",
  approvals: "approvals-mgmt",
  "approvals-queue": "approvals-mgmt",
  users: "users-mgmt",
  roles: "roles-mgmt",
  settings: "settings-mgmt",
  "system-settings": "settings-mgmt",
  "website-settings": "settings-mgmt",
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

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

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

  const handleSettingsUpdated = useCallback(
    (newLogoOrSettings) => {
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
    },
    [fetchPortalSettings],
  );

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
      case "my-submissions":
        return <ContentManagementPage contentType="NEWS" mySubmissionsMode />;
      case "news-mgmt":
        return <ContentManagementPage contentType="NEWS" />;
      case "announcements-mgmt":
        return <ContentManagementPage contentType="ANNOUNCEMENT" />;
      case "events-mgmt":
        return <ContentManagementPage contentType="EVENT" />;
      case "initiatives-mgmt":
        return <ContentManagementPage contentType="INITIATIVE" />;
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
    <div className="admin-shell h-screen w-screen bg-[#F8F7F5] flex font-sans overflow-hidden font-normal">
      {/* 1. Flush Desktop Left Sidebar touching AdminHeader */}
      <div className="hidden lg:block h-full shrink-0 z-30">
        <AdminSidebar
          user={user}
          activeSection={activeSection}
          onSelectSection={navigateToSection}
          pendingReviewCount={pendingReviewCount}
          unreadFeedbackCount={unreadFeedbackCount}
          logoUrl={portalSettings?.logo_url}
          portalName={portalSettings?.portal_name}
          onLogout={logout}
          onOpenPublicPortal={() => window.open("/", "_blank")}
        />
      </div>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 transition-opacity"
            onClick={() => setSidebarOpen(false)}
          />
          <div className="relative z-50 h-full w-60 max-w-[85vw] shadow-2xl">
            <AdminSidebar
              user={user}
              activeSection={activeSection}
              onSelectSection={navigateToSection}
              pendingReviewCount={pendingReviewCount}
              unreadFeedbackCount={unreadFeedbackCount}
              logoUrl={portalSettings?.logo_url}
              portalName={portalSettings?.portal_name}
              onLogout={logout}
              onCloseMobile={() => setSidebarOpen(false)}
              onOpenPublicPortal={() => window.open("/", "_blank")}
            />
          </div>
        </div>
      )}

      {/* 2. Right Pane: Displaying from top to bottom beside the left bar */}
      <div className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden bg-[#F8F7F5]">
        {/* Top Navigation Bar */}
        <AdminHeader
          user={user}
          activeSection={activeSection}
          onNavigateSection={navigateToSection}
          logoUrl={portalSettings?.logo_url}
          portalName={portalSettings?.portal_name}
          pendingReviewCount={pendingReviewCount}
          unreadFeedbackCount={unreadFeedbackCount}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onLogout={logout}
          onOpenPublicPortal={() => window.open("/", "_blank")}
        />

        {/* Scrollable Main Content Area (narrower max-w-5xl, starts close to top) */}
        <main className="flex-1 overflow-y-auto pt-2 sm:pt-2.5 px-4 sm:px-6 pb-8 min-w-0">
          <div className="max-w-5xl mx-auto w-full">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeSection}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2, ease: "easeOut" }}
              >
                {renderActiveAdminView()}
              </motion.div>
            </AnimatePresence>
          </div>
        </main>
      </div>
    </div>
  );
}

function PublicPortalShell() {
  const location = useLocation();

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FA] font-sans">
      <ScrollToTop />
      <Navbar />
      <main className="flex-1">
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            <Route path="/" element={<HomePage />} />
            <Route path="/about" element={<AboutPage />} />
            <Route path="/initiatives" element={<InitiativesPage />} />
            <Route path="/news" element={<NewsPage />} />
            <Route path="/news/:id" element={<NewsDetailPage />} />
            <Route path="/events" element={<NewsPage />} />
            <Route path="/announcements" element={<NewsPage />} />
            <Route path="/offices" element={<OfficesPage />} />
            <Route path="/offices/:id" element={<OfficeDetailPage />} />
            <Route path="/services" element={<ServicesPage />} />
            <Route path="/tourism" element={<TourismPage />} />
            <Route path="/documents" element={<DocumentsPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/contact" element={<ContactPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/admin/*" element={<AdminPortalShell />} />
          <Route path="/*" element={<PublicPortalShell />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
