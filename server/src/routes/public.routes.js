const express = require("express");
const publicController = require("../controllers/public.controller");
const aboutController = require("../controllers/about.controller");
const woredaController = require("../controllers/woreda.controller");
const verificationController = require("../controllers/verification.controller");
const {
  publicSubmissionRateLimiter,
  publicLookupRateLimiter,
} = require("../middleware/rateLimiter.middleware");

const router = express.Router();

router.get("/home", publicController.getHomeData);
router.get("/about", aboutController.getPublicAboutSections);
router.get("/settings", publicController.getPortalSettings);
router.get("/news", publicController.getNews);
router.get("/announcements", publicController.getAnnouncements);
router.get("/events", publicController.getEvents);
router.get("/services", publicController.getServices);
router.get("/tourism", publicController.getTourism);
router.get("/documents", publicController.getDocuments);
router.get("/initiatives", publicController.getInitiatives);
router.get("/gallery", publicController.getGallery);
router.get("/search", publicController.globalSearch);
router.get("/contents", publicController.getPublicContents);
router.get("/contents/:slug", publicController.getPublicContentBySlug);
router.get("/offices", publicController.getPublicOffices);
router.get("/woredas", woredaController.getPublicWoredas);
router.get("/woredas/:slug", woredaController.getPublicWoredaBySlug);
router.get("/categories", publicController.getPublicCategories);

router.post(
  "/feedback",
  publicSubmissionRateLimiter,
  publicController.submitCitizenFeedback,
);

// Verified Official Document Vault (QR Authenticity)
router.get("/verify", publicLookupRateLimiter, verificationController.listPublicVerifiedDocuments);
router.get("/verify/:code", publicLookupRateLimiter, verificationController.verifyDocumentByCode);

module.exports = router;
