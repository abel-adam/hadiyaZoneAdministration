const express = require("express");
const vacancyController = require("../controllers/vacancy.controller");
const {
  authenticateToken,
  requirePermission,
} = require("../middleware/auth.middleware");
const {
  privateVacancyUpload,
  verifyUploadedFileSignature,
} = require("../middleware/upload.middleware");
const { publicSubmissionRateLimiter } = require("../middleware/rateLimiter.middleware");

const publicRouter = express.Router();
const adminRouter = express.Router();

// Public Vacancies & Applications
publicRouter.get("/vacancies", vacancyController.getPublicVacancies);
publicRouter.get("/vacancies/:slug", vacancyController.getPublicVacancyBySlug);
publicRouter.post(
  "/vacancies/apply",
  publicSubmissionRateLimiter,
  privateVacancyUpload.fields([
    { name: "cv", maxCount: 1 },
    { name: "credentials", maxCount: 1 },
  ]),
  verifyUploadedFileSignature("vacancy_attachment"),
  vacancyController.submitVacancyApplication,
);

// Admin HR Screening & Recruitment
adminRouter.get("/vacancies", authenticateToken, requirePermission("manage_vacancies"), vacancyController.getAdminVacancies);
adminRouter.post("/vacancies", authenticateToken, requirePermission("manage_vacancies"), vacancyController.createOrUpdateVacancy);
adminRouter.put("/vacancies/:id", authenticateToken, requirePermission("manage_vacancies"), vacancyController.createOrUpdateVacancy);
adminRouter.delete("/vacancies/:id", authenticateToken, requirePermission("manage_vacancies"), vacancyController.deleteVacancy);
adminRouter.get("/vacancies/applications", authenticateToken, requirePermission("manage_vacancies"), vacancyController.getAdminVacancyApplications);
adminRouter.patch("/vacancies/applications/:id/status", authenticateToken, requirePermission("manage_vacancies"), vacancyController.updateVacancyApplicationStatus);
adminRouter.get("/vacancies/applications/:id/files/:kind", authenticateToken, requirePermission("manage_vacancies"), vacancyController.downloadVacancyAttachment);

module.exports = { publicRoutes: publicRouter, adminRoutes: adminRouter };
