const express = require("express");
const adminController = require("../controllers/admin.controller");
const {
  authenticateToken,
  requirePermission,
  requireAnyPermission,
} = require("../middleware/auth.middleware");
const {
  imageUpload,
  documentUpload,
  verifyUploadedFileSignature,
} = require("../middleware/upload.middleware");

const router = express.Router();

// Media Library
router.get(
  "/media",
  authenticateToken,
  requireAnyPermission("manage_media", "create_content", "review_content"),
  adminController.getMediaLibrary,
);
router.post(
  "/media/image",
  authenticateToken,
  requirePermission("manage_media"),
  imageUpload.single("file"),
  verifyUploadedFileSignature("image"),
  adminController.uploadImageAsset,
);
router.post(
  "/media/document",
  authenticateToken,
  requirePermission("manage_media"),
  documentUpload.single("file"),
  verifyUploadedFileSignature("document"),
  adminController.uploadDocumentAsset,
);
router.patch(
  "/media/:id/gallery-visibility",
  authenticateToken,
  requirePermission("manage_media"),
  adminController.toggleMediaGalleryVisibility,
);
router.delete(
  "/media/:id",
  authenticateToken,
  requirePermission("manage_media"),
  adminController.deleteMediaAsset,
);

// Categories & CMS Contents
router.get("/categories", authenticateToken, adminController.getCategories);
router.get(
  "/contents",
  authenticateToken,
  requireAnyPermission("create_content", "edit_content", "review_content"),
  adminController.getAdminContents,
);
router.post("/contents", authenticateToken, requirePermission("create_content"), adminController.createContent);
router.put("/contents/:id", authenticateToken, requirePermission("edit_content"), adminController.updateContent);
router.delete("/contents/:id", authenticateToken, requirePermission("delete_content"), adminController.deleteContent);

// Editorial Peer Review & History
router.get(
  "/reviews",
  authenticateToken,
  requireAnyPermission("review_content", "publish_content", "view_audit_logs"),
  adminController.getContentReviews,
);
router.get(
  "/contents/:contentId/reviews",
  authenticateToken,
  requireAnyPermission("create_content", "review_content", "publish_content"),
  adminController.getContentReviews,
);
router.post(
  "/reviews/:contentId/decision",
  authenticateToken,
  requirePermission("publish_content"),
  adminController.submitReviewDecision,
);

module.exports = router;
