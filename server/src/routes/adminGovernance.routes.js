const express = require("express");
const adminController = require("../controllers/admin.controller");
const aboutController = require("../controllers/about.controller");
const woredaController = require("../controllers/woreda.controller");
const {
  authenticateToken,
  requirePermission,
  requireAnyPermission,
} = require("../middleware/auth.middleware");
const {
  imageUpload,
  verifyUploadedFileSignature,
} = require("../middleware/upload.middleware");

const router = express.Router();

// Government Offices Directory
router.get("/offices", authenticateToken, adminController.getOffices);
router.post("/offices", authenticateToken, requirePermission("manage_offices"), adminController.createOffice);
router.put("/offices/:id", authenticateToken, requirePermission("manage_offices"), adminController.updateOffice);
router.delete("/offices/:id", authenticateToken, requirePermission("manage_offices"), adminController.deleteOffice);

// Woredas & Municipalities Directory
router.get("/woredas", authenticateToken, woredaController.getAdminWoredas);
router.post("/woredas", authenticateToken, requirePermission("manage_woredas"), woredaController.createOrUpdateWoreda);
router.put("/woredas/:id", authenticateToken, requirePermission("manage_woredas"), woredaController.createOrUpdateWoreda);

// Users, Roles & Password Resets
router.get("/users", authenticateToken, requirePermission("manage_users"), adminController.getUsers);
router.post("/users", authenticateToken, requirePermission("manage_users"), adminController.createUser);
router.put("/users/:id", authenticateToken, requirePermission("manage_users"), adminController.updateUser);
router.post("/users/bulk-delete", authenticateToken, requirePermission("manage_users"), adminController.bulkDeleteUsers);
router.delete("/users/:id", authenticateToken, requirePermission("manage_users"), adminController.deleteUser);

router.get("/roles", authenticateToken, requirePermission("manage_roles"), adminController.getRolesAndPermissions);
router.put("/roles/:id/permissions", authenticateToken, requirePermission("manage_roles"), adminController.updateRolePermissions);

router.get("/password-resets", authenticateToken, requirePermission("manage_users"), adminController.getPasswordResetRequests);
router.patch("/password-resets/:id", authenticateToken, requirePermission("manage_users"), adminController.resolvePasswordResetRequest);

// Citizen Feedback Management & Responses
router.get(
  "/feedback",
  authenticateToken,
  requireAnyPermission("manage_feedback", "respond_feedback"),
  adminController.getFeedbackList,
);
router.put(
  "/feedback/:id",
  authenticateToken,
  requireAnyPermission("manage_feedback", "respond_feedback"),
  adminController.updateFeedbackStatus,
);
router.post(
  "/feedback/:id/responses",
  authenticateToken,
  requireAnyPermission("manage_feedback", "respond_feedback"),
  adminController.postFeedbackResponse,
);
router.patch(
  "/feedback/:id/reassign",
  authenticateToken,
  requireAnyPermission("respond_feedback", "manage_feedback", "manage_users"),
  adminController.reassignFeedbackDepartment,
);

// Executive Overview Telemetry & Audit Logs
router.get("/overview-stats", authenticateToken, adminController.getAdminOverviewStats);
router.get(
  "/audit-logs",
  authenticateToken,
  requireAnyPermission("view_audit_logs", "review_content"),
  adminController.getAuditLogs,
);

// Portal Settings
router.get(
  "/settings",
  authenticateToken,
  requireAnyPermission("manage_settings", "create_content", "edit_content", "review_content", "manage_service_requests"),
  adminController.getPortalSettings,
);
router.put("/settings", authenticateToken, requirePermission("manage_settings"), adminController.updatePortalSettings);
router.post(
  "/settings/upload-image",
  authenticateToken,
  requirePermission("manage_settings"),
  imageUpload.single("file"),
  verifyUploadedFileSignature("image"),
  adminController.uploadImageAsset,
);
router.post("/settings/hero-images", authenticateToken, requirePermission("manage_settings"), adminController.addHeroImages);
router.delete("/settings/hero-images/:mediaId", authenticateToken, requirePermission("manage_settings"), adminController.deleteHeroImage);

// About Page Sections (Admin-managed & Multilingual)
router.get(
  "/about",
  authenticateToken,
  requireAnyPermission("manage_settings", "create_content", "edit_content", "publish_content"),
  aboutController.getAdminAboutSections,
);
router.post(
  "/about",
  authenticateToken,
  requireAnyPermission("manage_settings", "create_content", "edit_content", "publish_content"),
  aboutController.createAboutSection,
);
router.put(
  "/about/:id",
  authenticateToken,
  requireAnyPermission("manage_settings", "create_content", "edit_content", "publish_content"),
  aboutController.updateAboutSection,
);
router.delete(
  "/about/:id",
  authenticateToken,
  requireAnyPermission("manage_settings", "create_content", "edit_content", "publish_content"),
  aboutController.deleteAboutSection,
);
router.post(
  "/about/upload-image",
  authenticateToken,
  requireAnyPermission("manage_settings", "manage_media", "create_content"),
  imageUpload.single("file"),
  verifyUploadedFileSignature("image"),
  adminController.uploadImageAsset,
);

module.exports = router;
