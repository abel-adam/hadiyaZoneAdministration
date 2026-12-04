// client/src/App.jsx
import React, { useState, useEffect, useCallback, Suspense, lazy } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  useLocation,
  useNavigate,
  Navigate,
} from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { PortalDataProvider, usePortalData } from "./context/PortalDataContext";
import ErrorBoundary from "./components/common/ErrorBoundary";
import AdminHeader from "./components/layout/AdminHeader";
import AdminSidebar from "./components/layout/AdminSidebar";
import { portalApi } from "./services/api";
import { hasPerm, hasAnyPerm } from "./utils/adminPermissions";

function DepartmentOnlyNotice({ title, description, onBack }) {
  return (
    <div className="rounded-3xl border border-amber-200 bg-white p-8 shadow-xs text-center max-w-xl mx-auto my-8 space-y-3">
      <p className="text-[11px] font-bold uppercase tracking-wider text-[#971A28]">
        Government Separation of Duties (Least Privilege)
      </p>
      <h2 className="text-xl font-extrabold text-stone-900">{title}</h2>
      <p className="text-xs text-stone-600 leading-relaxed">{description}</p>
      <div className="pt-2">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full bg-[#181B20] px-5 py-2 text-xs font-bold text-[#E5A124] hover:bg-black cursor-pointer"
        >
          Back to System Overview
        </button>
      </div>
    </div>
  );
}

// Lazy-loaded Admin Governance & Content Studio Pages
const AdminLoginPage = lazy(() => import("./pages/admin/AdminLoginPage"));
const DashboardOverview = lazy(() => import("./pages/admin/DashboardOverview"));
const ApprovalsQueuePage = lazy(() => import("./pages/admin/ApprovalsQueuePage"));
const UsersAndRolesPage = lazy(() => import("./pages/admin/UsersAndRolesPage"));
const PortalSettingsPage = lazy(() => import("./pages/admin/PortalSettingsPage"));
const FeedbackAndAuditPage = lazy(() => import("./pages/admin/FeedbackAndAuditPage"));
const ContentManagementPage = lazy(() => import("./pages/admin/ContentManagementPage"));
const DirectoryAndMediaPage = lazy(() => import("./pages/admin/DirectoryAndMediaPage"));
const ServiceRequestsPage = lazy(() => import("./pages/admin/ServiceRequestsPage"));
const VacanciesManagementPage = lazy(() => import("./pages/admin/VacanciesManagementPage"));
const ProcurementSubmissionsPage = lazy(() => import("./pages/admin/ProcurementSubmissionsPage"));
const AboutManagementPage = lazy(() => import("./pages/admin/AboutManagementPage"));

// Public Portal Layout & Pages (Home eagerly loaded; secondary routes lazy-loaded)
import Navbar from "./components/layout/Navbar";
import Footer from "./components/layout/Footer";
import HomePage from "./pages/public/HomePage";
const AboutPage = lazy(() => import("./pages/public/AboutPage"));
const InitiativesPage = lazy(() => import("./pages/public/InitiativesPage"));
const NewsPage = lazy(() => import("./pages/public/NewsPage"));
const NewsDetailPage = lazy(() => import("./pages/public/NewsDetailPage"));
const OfficesPage = lazy(() => import("./pages/public/OfficesPage"));
const OfficeDetailPage = lazy(() => import("./pages/public/OfficeDetailPage"));
const ServicesPage = lazy(() => import("./pages/public/ServicesPage"));
const VacanciesPage = lazy(() => import("./pages/public/VacanciesPage"));
const ProcurementPage = lazy(() => import("./pages/public/ProcurementPage"));
const WoredasPage = lazy(() => import("./pages/public/WoredasPage"));
const TrackStatusPage = lazy(() => import("./pages/public/TrackStatusPage"));
const VerifyDocumentPage = lazy(() => import("./pages/public/VerifyDocumentPage"));
const TourismPage = lazy(() => import("./pages/public/TourismPage"));
const DocumentsPage = lazy(() => import("./pages/public/DocumentsPage"));
const GalleryPage = lazy(() => import("./pages/public/GalleryPage"));
const SearchPage = lazy(() => import("./pages/public/SearchPage"));
const ContactPage = lazy(() => import("./pages/public/ContactPage"));
const PrivacyPage = lazy(() => import("./pages/public/PrivacyPage"));

function PageLoaderFallback() {
  return (
    <div className="flex min-h-[45vh] items-center justify-center p-8 text-xs font-medium text-stone-500">
      Loading view...
    </div>
  );
}

const SECTION_ALIASES = {
  overview: "dashboard",
  dashboard: "dashboard",
  approvals: "approvals-mgmt",
  "approvals-queue": "approvals-mgmt",
  "approvals-mgmt": "approvals-mgmt",
  "my-submissions": "my-submissions",
  submissions: "my-submissions",
  users: "users-mgmt",
  "users-mgmt": "users-mgmt",
  resets: "resets-mgmt",
  "password-resets": "resets-mgmt",
  "resets-mgmt": "resets-mgmt",
  roles: "roles-mgmt",
  "roles-mgmt": "roles-mgmt",
  settings: "settings-mgmt",
  "system-settings": "settings-mgmt",
  "website-settings": "settings-mgmt",
  "portal-settings": "settings-mgmt",
  "settings-mgmt": "settings-mgmt",
  feedback: "feedback-mgmt",
  "feedback-mgmt": "feedback-mgmt",
  audit: "audit-mgmt",
  "audit-logs": "audit-mgmt",
  "audit-mgmt": "audit-mgmt",
  news: "news-mgmt",
  "news-mgmt": "news-mgmt",
  announcements: "announcements-mgmt",
  "announcements-mgmt": "announcements-mgmt",
  events: "events-mgmt",
  "events-mgmt": "events-mgmt",
  initiatives: "initiatives-mgmt",
  "initiatives-mgmt": "initiatives-mgmt",
  about: "about-mgmt",
  "about-mgmt": "about-mgmt",
  offices: "offices-mgmt",
  "offices-mgmt": "offices-mgmt",
  woredas: "woredas-mgmt",
  "woredas-mgmt": "woredas-mgmt",
  "service-requests": "service-requests-mgmt",
  "service-requests-mgmt": "service-requests-mgmt",
  requests: "service-requests-mgmt",
  appointments: "appointments-mgmt",
  "appointments-mgmt": "appointments-mgmt",
  vacancies: "vacancies-mgmt",
  "vacancies-mgmt": "vacancies-mgmt",
  procurement: "procurement-mgmt",
  tenders: "procurement-mgmt",
  "procurement-mgmt": "procurement-mgmt",
  services: "services-mgmt",
  "services-mgmt": "services-mgmt",
  tourism: "tourism-mgmt",
  "tourism-mgmt": "tourism-mgmt",
  documents: "documents-mgmt",
  "documents-mgmt": "documents-mgmt",
  media: "media-mgmt",
  "media-mgmt": "media-mgmt",
};

const SECTION_URL_PATHS = {
  dashboard: "dashboard",
  "approvals-mgmt": "approvals",
  "my-submissions": "my-submissions",
  "service-requests-mgmt": "service-requests",
  "appointments-mgmt": "appointments",
  "vacancies-mgmt": "vacancies",
  "procurement-mgmt": "procurement",
  "users-mgmt": "users",
  "resets-mgmt": "resets",
  "roles-mgmt": "roles",
  "settings-mgmt": "settings",
  "feedback-mgmt": "feedback",
  "audit-mgmt": "audit",
  "news-mgmt": "news",
  "announcements-mgmt": "announcements",
  "events-mgmt": "events",
  "initiatives-mgmt": "initiatives",
  "about-mgmt": "about",
  "offices-mgmt": "offices",
  "woredas-mgmt": "woredas",
  "services-mgmt": "services",
  "tourism-mgmt": "tourism",
  "documents-mgmt": "documents",
  "media-mgmt": "media",
};

function resolveSectionFromPathname(pathname) {
  const parts = pathname.replace(/^\/admin\/?/, "").split("/").filter(Boolean);
  if (parts.length === 0) return "dashboard";
  if (parts[0] === "login") return "dashboard";
  const candidate = parts[parts.length - 1];
  return SECTION_ALIASES[candidate] || "dashboard";
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [pathname]);
  return null;
}

function AdminPortalShell() {
  const { user, sessionReady, isAuthenticated, logout } = useAuth();
  const { data: portalData, refreshHomeData, updateSettingsLocal } = usePortalData();
  const location = useLocation();
  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState(() =>
    resolveSectionFromPathname(location.pathname),
  );
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);
  const [returnedCount, setReturnedCount] = useState(0);
  const [unreadFeedbackCount, setUnreadFeedbackCount] = useState(0);
  const [overviewStats, setOverviewStats] = useState(null);
  const portalSettings = portalData?.settings || {};

  useEffect(() => {
    const resolved = resolveSectionFromPathname(location.pathname);
    setActiveSection(resolved);
  }, [location.pathname]);

  const handleSettingsUpdated = useCallback(
    (newLogoOrSettings) => {
      updateSettingsLocal(newLogoOrSettings);
      refreshHomeData();
    },
    [updateSettingsLocal, refreshHomeData],
  );

  const navigateToSection = (section) => {
    const targetSection = SECTION_ALIASES[section] || section;
    setActiveSection(targetSection);
    const pathSegment = SECTION_URL_PATHS[targetSection] || "dashboard";
    navigate(`/admin/${pathSegment}`);
    setSidebarOpen(false);
  };

  const handleLogout = async () => {
    await logout();
    navigate("/admin/login", { replace: true });
  };

  const refreshOverviewStats = useCallback(() => {
    if (!isAuthenticated || !user) return () => {};
    let cancelled = false;

    portalApi
      .getAdminOverviewStats()
      .then((res) => {
        if (cancelled) return;
        const stats = res.data?.data;
        if (!stats) return;
        setOverviewStats(stats);
        setPendingReviewCount(Number(stats.contentStats?.pendingReview || 0));
        setReturnedCount(
          Number(stats.contentStats?.myReturned ?? stats.contentStats?.returned ?? 0),
        );
        setUnreadFeedbackCount(Number(stats.feedback?.unread || 0));
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (!isAuthenticated || !user) return;
    const cancel = refreshOverviewStats();

    const onStatsUpdated = () => refreshOverviewStats();
    window.addEventListener("hadiya:stats-updated", onStatsUpdated);
    window.addEventListener("focus", onStatsUpdated);
    const intervalId = window.setInterval(onStatsUpdated, 45000);

    return () => {
      cancel();
      window.removeEventListener("hadiya:stats-updated", onStatsUpdated);
      window.removeEventListener("focus", onStatsUpdated);
      window.clearInterval(intervalId);
    };
  }, [isAuthenticated, user, refreshOverviewStats]);

  if (!sessionReady) {
    return <PageLoaderFallback />;
  }

  if (!isAuthenticated || !user) {
    return (
      <Suspense fallback={<PageLoaderFallback />}>
        <AdminLoginPage
          onLoginSuccess={() => {
            const cleanPath = location.pathname.replace(/\/+$/, "");
            const hasIntendedAdminRoute =
              cleanPath.startsWith("/admin/") && cleanPath !== "/admin/login";
            const targetPath = hasIntendedAdminRoute ? cleanPath : "/admin/dashboard";
            setActiveSection(resolveSectionFromPathname(targetPath));
            navigate(targetPath, { replace: true });
          }}
        />
      </Suspense>
    );
  }

  const renderActiveAdminView = () => {
    const role = user.role;
    switch (activeSection) {
      case "dashboard":
        return <DashboardOverview onNavigateTab={navigateToSection} />;
      case "approvals-mgmt":
        return hasAnyPerm(user, "review_content", "publish_content") ? (
          <ApprovalsQueuePage />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Publication Approval Queue (Communication Approvers Only)"
            description="Public articles, directives, and tender notices follow strict Zone Communication Affairs Maker-Checker governance: Editors draft and submit, while independent Approvers review and publish."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "my-submissions":
        return hasAnyPerm(user, "create_content", "edit_content", "submit_content") ? (
          <ContentManagementPage
            contentType="NEWS"
            mySubmissionsMode
            onNavigateTab={navigateToSection}
          />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Editorial Submissions (Communication Team Only)"
            description="Drafting and tracking personal editorial submissions belongs to Zone Communication Affairs staff."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "news-mgmt":
      case "announcements-mgmt":
      case "events-mgmt":
      case "initiatives-mgmt": {
        const typeMap = {
          "news-mgmt": "NEWS",
          "announcements-mgmt": "ANNOUNCEMENT",
          "events-mgmt": "EVENT",
          "initiatives-mgmt": "INITIATIVE",
        };
        if (hasAnyPerm(user, "create_content", "edit_content", "review_content")) {
          return <ContentManagementPage contentType={typeMap[activeSection]} />;
        }
        if (role === "SUPER_ADMIN") {
          return (
            <DepartmentOnlyNotice
              title="Zone Communication Affairs Content Studio"
              description="Authoring, editing, and publishing news, announcements, events, and initiatives belong strictly to Zone Communication Affairs (Editors & Approvers). IT Super Admin monitors analytics on the System Overview."
              onBack={() => navigateToSection("dashboard")}
            />
          );
        }
        return <DashboardOverview onNavigateTab={navigateToSection} />;
      }
      case "about-mgmt":
        return hasAnyPerm(
          user,
          "create_content",
          "edit_content",
          "publish_content",
          "manage_settings",
        ) ? (
          <AboutManagementPage />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "offices-mgmt":
        return hasAnyPerm(user, "manage_offices", "create_content", "edit_content", "review_content") ? (
          <DirectoryAndMediaPage activeModule="offices" />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "woredas-mgmt":
        return hasPerm(user, "manage_woredas") ? (
          <DirectoryAndMediaPage activeModule="woredas" />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "service-requests-mgmt":
        return hasPerm(user, "manage_service_requests") ? (
          <ServiceRequestsPage initialTab="REQUESTS" />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Citizen E-Service Desk (Department Officers Only)"
            description="E-Service applications are automatically routed to the owning department when submitted and processed by its assigned Department Officer."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "appointments-mgmt":
        return hasPerm(user, "manage_appointments") ? (
          <ServiceRequestsPage initialTab="APPOINTMENTS" />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Office Appointments Desk (Department Officers Only)"
            description="Checking in visitors and updating office appointment statuses belongs to responsible Department Officers. As Super Administrator, you monitor live appointment volume and schedules from the Overview Dashboard."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "vacancies-mgmt":
        return hasPerm(user, "manage_vacancies") ? (
          <VacanciesManagementPage />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Vacancies & Candidate Screening (Department Officers Only)"
            description="To preserve recruitment integrity, candidate CV downloads, shortlisting, and panel interview scheduling are restricted to responsible Department Officers. Aggregate recruitment metrics remain visible on the Overview Dashboard."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "procurement-mgmt":
        return hasPerm(user, "manage_procurement") ? (
          <ProcurementSubmissionsPage />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="E-Procurement Sealed Bid Vault (Department Officers Only)"
            description="To protect tender confidentiality and prevent conflict of interest, sealed proposal downloads and bid scoring are restricted to responsible Department Evaluation Officers. Aggregate tender counts remain visible on the Overview Dashboard."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "services-mgmt":
        return hasAnyPerm(user, "create_content", "edit_content", "review_content") ? (
          <DirectoryAndMediaPage activeModule="services" />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Public Service Catalog (Communication & Content Team)"
            description="Service charter publication follows Editor submission and Approver sign-off. IT Super Admin manages Zone Offices, Woredas, Users, Roles, and System Settings."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "tourism-mgmt":
        return hasAnyPerm(user, "create_content", "edit_content", "review_content") ? (
          <DirectoryAndMediaPage activeModule="tourism" />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Tourism & Culture Guide (Communication & Content Team)"
            description="Tourism & culture listings follow Communication Affairs review and publication."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "documents-mgmt":
        return hasAnyPerm(user, "create_content", "edit_content", "review_content") ? (
          <DirectoryAndMediaPage activeModule="documents" />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Official Public Documents (Communication & Content Team)"
            description="Official directives, forms, and public PDF documents are authored by Communication Affairs and published via Peer Review."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "media-mgmt":
        return hasPerm(user, "manage_media") ? (
          <DirectoryAndMediaPage activeModule="media" />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Public Media Library (Communication Media Team)"
            description="News, gallery photos, and downloadable PDF media uploads are managed by Zone Communication Affairs. Portal logos and hero banners can be updated in System Settings."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "users-mgmt":
        return hasPerm(user, "manage_users") ? (
          <UsersAndRolesPage initialTab="USERS" />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "resets-mgmt":
        return hasPerm(user, "manage_users") ? (
          <UsersAndRolesPage initialTab="RESETS" />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "roles-mgmt":
        return hasPerm(user, "manage_roles") ? (
          <UsersAndRolesPage initialTab="ROLES" />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "settings-mgmt":
        return hasPerm(user, "manage_settings") ? (
          <PortalSettingsPage onSettingsUpdated={handleSettingsUpdated} />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "feedback-mgmt":
        return hasAnyPerm(user, "manage_feedback", "respond_feedback") ? (
          <FeedbackAndAuditPage initialView="FEEDBACK" />
        ) : role === "SUPER_ADMIN" ? (
          <DepartmentOnlyNotice
            title="Citizen Feedback & SLA Desk (Department Officers Only)"
            description="Citizen feedback is automatically routed to the selected department (or Zone Communication Affairs for general inquiries) so responsible Department Officers handle replies directly."
            onBack={() => navigateToSection("dashboard")}
          />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      case "audit-mgmt":
        return hasAnyPerm(user, "view_audit_logs", "review_content") ? (
          <FeedbackAndAuditPage initialView="AUDIT" />
        ) : (
          <DashboardOverview onNavigateTab={navigateToSection} />
        );
      default:
        return <DashboardOverview onNavigateTab={navigateToSection} />;
    }
  };

  const sidebarActionCounts = {
    pendingServiceReqCount: Number(overviewStats?.serviceRequests?.pending || 0),
    todayApptsCount: Number(overviewStats?.appointments?.todayCount || 0),
    unscreenedAppsCount: Number(overviewStats?.vacancies?.unscreenedApps || 0),
    unreviewedBidsCount: Number(overviewStats?.procurement?.unreviewedBids || 0),
    pendingResetCount: Number(overviewStats?.users?.pendingPasswordResets || 0),
    openFeedbackCount: Number(overviewStats?.feedback?.open || 0),
    overdueFeedbackCount: Number(overviewStats?.feedback?.overdueSla || 0),
  };

  return (
    <div className="admin-shell h-screen w-screen bg-[#F8F7F5] flex font-sans overflow-hidden font-normal print:h-auto print:overflow-visible print:bg-white">
      {/* 1. Flush Desktop Left Sidebar touching AdminHeader */}
      <div className="print:hidden hidden lg:block h-full shrink-0 z-30">
        <AdminSidebar
          user={user}
          activeSection={activeSection}
          onSelectSection={navigateToSection}
          pendingReviewCount={pendingReviewCount}
          returnedCount={returnedCount}
          unreadFeedbackCount={unreadFeedbackCount}
          actionCounts={sidebarActionCounts}
          logoUrl={portalSettings?.logo_url}
          portalName={portalSettings?.portal_name}
          onLogout={handleLogout}
          onOpenPublicPortal={() => window.open("/", "_blank")}
        />
      </div>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="print:hidden lg:hidden fixed inset-0 z-50 flex">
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
              returnedCount={returnedCount}
              unreadFeedbackCount={unreadFeedbackCount}
              actionCounts={sidebarActionCounts}
              logoUrl={portalSettings?.logo_url}
              portalName={portalSettings?.portal_name}
              onLogout={handleLogout}
              onCloseMobile={() => setSidebarOpen(false)}
              onOpenPublicPortal={() => window.open("/", "_blank")}
            />
          </div>
        </div>
      )}

      {/* 2. Right Pane: Displaying from top to bottom beside the left bar */}
      <div className="flex-1 flex flex-col h-screen min-w-0 overflow-hidden bg-[#F8F7F5] print:h-auto print:overflow-visible print:bg-white">
        {/* Top Navigation Bar */}
        <AdminHeader
          user={user}
          activeSection={activeSection}
          onNavigateSection={navigateToSection}
          logoUrl={portalSettings?.logo_url}
          portalName={portalSettings?.portal_name}
          pendingReviewCount={pendingReviewCount}
          returnedCount={returnedCount}
          unreadFeedbackCount={unreadFeedbackCount}
          overviewStats={overviewStats}
          onToggleSidebar={() => setSidebarOpen((open) => !open)}
          onLogout={handleLogout}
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
                <Suspense fallback={<PageLoaderFallback />}>
                  {renderActiveAdminView()}
                </Suspense>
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
        <Suspense fallback={<PageLoaderFallback />}>
          <AnimatePresence mode="wait">
            <Routes location={location} key={location.pathname}>
              <Route path="/" element={<HomePage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/initiatives" element={<InitiativesPage />} />
              <Route path="/news" element={<NewsPage />} />
              <Route path="/news/:id" element={<NewsDetailPage />} />
              <Route path="/events" element={<NewsPage />} />
              <Route path="/announcements" element={<Navigate to="/procurement" replace />} />
              <Route path="/procurement" element={<ProcurementPage />} />
              <Route path="/tenders" element={<ProcurementPage />} />
              <Route path="/vacancies" element={<VacanciesPage />} />
              <Route path="/vacancies/:slug" element={<VacanciesPage />} />
              <Route path="/offices" element={<OfficesPage />} />
              <Route path="/offices/:id" element={<OfficeDetailPage />} />
              <Route path="/services" element={<ServicesPage />} />
              <Route path="/woredas" element={<WoredasPage />} />
              <Route path="/track" element={<TrackStatusPage />} />
              <Route path="/track/:code" element={<TrackStatusPage />} />
              <Route path="/track-status" element={<TrackStatusPage />} />
              <Route path="/verify" element={<VerifyDocumentPage />} />
              <Route path="/verify/:code" element={<VerifyDocumentPage />} />
              <Route path="/tourism" element={<TourismPage />} />
              <Route path="/documents" element={<DocumentsPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AnimatePresence>
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <LanguageProvider>
          <AuthProvider>
            <PortalDataProvider>
              <Routes>
                <Route path="/admin/*" element={<AdminPortalShell />} />
                <Route path="/*" element={<PublicPortalShell />} />
              </Routes>
            </PortalDataProvider>
          </AuthProvider>
        </LanguageProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
