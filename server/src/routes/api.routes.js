const express = require("express");
const router = express.Router();

const authController = require("../controllers/auth.controller");
const adminController = require("../controllers/admin.controller");
const publicController = require("../controllers/public.controller");
const {
  authenticateToken,
  requireRole,
} = require("../middleware/auth.middleware");
const {
  imageUpload,
  documentUpload,
} = require("../middleware/upload.middleware");
const { loginRateLimiter } = require("../middleware/rateLimiter.middleware");

// ============================================================================
// 0. API ROOT HEALTH & DIRECTORY (`GET /api`)
// ============================================================================
router.get("/", (_req, res) => {
  return res.json({
    success: true,
    service: "Hadiya Zone Administration Official Portal API",
    status: "Online & Connected to MySQL (hadiyaZoneAdministration)",
    publicEndpoints: {
      home: "GET /api/public/home",
      offices: "GET /api/public/offices",
      contents: "GET /api/public/contents?type=NEWS",
      feedback: "POST /api/public/feedback",
    },
    authEndpoints: {
      login: "POST /api/auth/login",
      me: "GET /api/auth/me",
      changePassword: "PUT /api/auth/change-password",
    },
  });
});

// ============================================================================
// 1. CENTRALIZED AUTHENTICATION ROUTES
// ============================================================================
router.post("/auth/login", loginRateLimiter, authController.login);
router.get("/auth/me", authenticateToken, authController.getCurrentUser);
router.put("/auth/profile", authenticateToken, authController.updateProfile);
router.put(
  "/auth/change-password",
  authenticateToken,
  authController.changePassword,
);

// ============================================================================
// 2. PUBLIC PORTAL ROUTES (Unauthenticated — PUBLISHED content only)
// ============================================================================
router.get("/public/home", publicController.getHomeData);
router.get("/public/settings", publicController.getPortalSettings);
router.get("/public/news", publicController.getNews);
router.get("/public/announcements", publicController.getAnnouncements);
router.get("/public/events", publicController.getEvents);
router.get("/public/services", publicController.getServices);
router.get("/public/tourism", publicController.getTourism);
router.get("/public/documents", publicController.getDocuments);
router.get("/public/initiatives", publicController.getInitiatives);
router.get("/public/gallery", publicController.getGallery);
router.get("/public/search", publicController.globalSearch);
router.get("/public/contents", publicController.getPublicContents);
router.get("/public/contents/:slug", publicController.getPublicContentBySlug);
router.get("/public/offices", publicController.getPublicOffices);
router.post("/public/feedback", publicController.submitCitizenFeedback);

// ============================================================================
// 3. PROTECTED ADMIN ROUTES (JWT + Role-Based Access Control)
// ============================================================================

// Media Library (SUPER_ADMIN & EDITOR)
router.get("/admin/media", authenticateToken, adminController.getMediaLibrary);
router.post(
  "/admin/media/image",
  authenticateToken,
  requireRole("SUPER_ADMIN", "EDITOR"),
  imageUpload.single("file"),
  adminController.uploadImageAsset,
);
router.post(
  "/admin/media/document",
  authenticateToken,
  requireRole("SUPER_ADMIN", "EDITOR"),
  documentUpload.single("file"),
  adminController.uploadDocumentAsset,
);
router.delete(
  "/admin/media/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN", "EDITOR"),
  adminController.deleteMediaAsset,
);

// Categories
router.get("/public/categories", adminController.getCategories);
router.get(
  "/admin/categories",
  authenticateToken,
  adminController.getCategories,
);

// Content Management (SUPER_ADMIN, EDITOR, APPROVER)
router.get(
  "/admin/contents",
  authenticateToken,
  adminController.getAdminContents,
);
router.post(
  "/admin/contents",
  authenticateToken,
  requireRole("SUPER_ADMIN", "EDITOR", "APPROVER"),
  adminController.createContent,
);
router.put(
  "/admin/contents/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN", "EDITOR", "APPROVER"),
  adminController.updateContent,
);
router.delete(
  "/admin/contents/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.deleteContent,
);

// Approver Review & Publication Decision (APPROVER & SUPER_ADMIN)
router.post(
  "/admin/reviews/:contentId/decision",
  authenticateToken,
  requireRole("APPROVER", "SUPER_ADMIN"),
  adminController.submitReviewDecision,
);

// Government Offices Directory
router.get("/admin/offices", authenticateToken, adminController.getOffices);
router.post(
  "/admin/offices",
  authenticateToken,
  requireRole("SUPER_ADMIN", "EDITOR"),
  adminController.createOffice,
);
router.put(
  "/admin/offices/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN", "EDITOR"),
  adminController.updateOffice,
);
router.delete(
  "/admin/offices/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.deleteOffice,
);

// Super Admin User Management (`SUPER_ADMIN` exclusively)
router.get(
  "/admin/users",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.getUsers,
);
router.post(
  "/admin/users",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.createUser,
);
router.put(
  "/admin/users/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.updateUser,
);
router.delete(
  "/admin/users/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.deleteUser,
);

// Citizen Feedback Management (`SUPER_ADMIN` exclusively)
router.get(
  "/admin/feedback",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.getFeedbackList,
);
router.put(
  "/admin/feedback/:id",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.updateFeedbackStatus,
);

// Audit Logs & Simplified Portal Settings
router.get(
  "/admin/audit-logs",
  authenticateToken,
  requireRole("SUPER_ADMIN", "APPROVER"),
  adminController.getAuditLogs,
);
router.get(
  "/admin/settings",
  authenticateToken,
  adminController.getPortalSettings,
);
router.put(
  "/admin/settings",
  authenticateToken,
  requireRole("SUPER_ADMIN"),
  adminController.updatePortalSettings,
);

module.exports = router;
