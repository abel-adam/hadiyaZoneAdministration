const express = require("express");
const procurementController = require("../controllers/procurement.controller");
const {
  authenticateToken,
  requirePermission,
} = require("../middleware/auth.middleware");
const {
  privateBidUpload,
  verifyUploadedFileSignature,
} = require("../middleware/upload.middleware");
const { publicSubmissionRateLimiter } = require("../middleware/rateLimiter.middleware");

const publicRouter = express.Router();
const adminRouter = express.Router();

// Public E-Procurement Tenders, Clarifications & Award Notices
publicRouter.get("/tenders", procurementController.getPublicTenders);
publicRouter.get("/tenders/awards", procurementController.getPublicTenderAwards);
publicRouter.get("/tenders/:slug", procurementController.getPublicTenderBySlug);
publicRouter.post(
  "/tenders/:tenderId/clarifications",
  publicSubmissionRateLimiter,
  procurementController.submitTenderClarification,
);
publicRouter.post(
  "/tenders/submit",
  publicSubmissionRateLimiter,
  privateBidUpload.fields([
    { name: "technicalProposal", maxCount: 1 },
    { name: "financialDocs", maxCount: 1 },
  ]),
  verifyUploadedFileSignature("bid_attachment"),
  procurementController.submitBidProposal,
);

// Admin Procurement Evaluation & Sealed Opening Gate
adminRouter.get("/tenders/submissions", authenticateToken, requirePermission("manage_procurement"), procurementController.getAdminBidSubmissions);
adminRouter.post("/tenders/:tenderId/open-bids", authenticateToken, requirePermission("manage_procurement"), procurementController.openTenderBids);
adminRouter.patch("/tenders/clarifications/:id", authenticateToken, requirePermission("manage_procurement"), procurementController.answerTenderClarification);
adminRouter.patch("/tenders/submissions/:id/status", authenticateToken, requirePermission("manage_procurement"), procurementController.updateBidSubmissionStatus);
adminRouter.get("/tenders/submissions/:id/files/:kind", authenticateToken, requirePermission("manage_procurement"), procurementController.downloadBidAttachment);

module.exports = { publicRoutes: publicRouter, adminRoutes: adminRouter };
