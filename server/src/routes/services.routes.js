const express = require("express");
const serviceRequestController = require("../controllers/serviceRequest.controller");
const {
  authenticateToken,
  requirePermission,
  requireAnyPermission,
} = require("../middleware/auth.middleware");
const {
  privateServiceUpload,
  verifyUploadedFileSignature,
} = require("../middleware/upload.middleware");
const {
  publicSubmissionRateLimiter,
  publicLookupRateLimiter,
} = require("../middleware/rateLimiter.middleware");

const publicRouter = express.Router();
const adminRouter = express.Router();

// Public Tracker & Self-Service Appointments / Service Requests
publicRouter.post("/track/recover", publicSubmissionRateLimiter, serviceRequestController.recoverPublicTickets);
publicRouter.post("/track/lookup", publicLookupRateLimiter, serviceRequestController.verifiedTrackLookup);
publicRouter.get("/track/:code", publicLookupRateLimiter, serviceRequestController.trackPublicTicket);

publicRouter.get("/appointments/slots", serviceRequestController.blockCitizenSelfScheduling);
publicRouter.post("/appointments", publicSubmissionRateLimiter, serviceRequestController.blockCitizenSelfScheduling);
publicRouter.post("/appointments/:code/cancel", publicSubmissionRateLimiter, serviceRequestController.cancelPublicAppointment);
publicRouter.post("/appointments/:code/reschedule", publicSubmissionRateLimiter, serviceRequestController.blockCitizenSelfScheduling);

publicRouter.post(
  "/service-requests",
  publicSubmissionRateLimiter,
  privateServiceUpload.array("attachments", 3),
  verifyUploadedFileSignature("citizen_attachment"),
  serviceRequestController.submitServiceRequest,
);

// Admin E-Services & Appointments Management
adminRouter.get(
  "/service-requests",
  authenticateToken,
  requirePermission("manage_service_requests"),
  serviceRequestController.getAdminServiceRequests,
);
adminRouter.patch(
  "/service-requests/:id/status",
  authenticateToken,
  requirePermission("manage_service_requests"),
  serviceRequestController.updateServiceRequestStatus,
);
adminRouter.patch(
  "/service-requests/:id/reassign",
  authenticateToken,
  requireAnyPermission("manage_service_requests", "manage_users"),
  serviceRequestController.reassignServiceRequestDepartment,
);
adminRouter.get(
  "/service-requests/:id/attachments/:attachmentId",
  authenticateToken,
  requirePermission("manage_service_requests"),
  serviceRequestController.downloadServiceAttachment,
);

adminRouter.get(
  "/appointments",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.getAdminAppointments,
);
adminRouter.get(
  "/appointments/slots",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.getAppointmentSlots,
);
adminRouter.post(
  "/appointments",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.assignAdminAppointment,
);
adminRouter.patch(
  "/appointments/:id/status",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.updateAppointmentStatus,
);
adminRouter.post(
  "/appointments/:id/responses",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.postAppointmentResponse,
);
adminRouter.get(
  "/appointments/schedule-settings",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.getOfficeScheduleSettings,
);
adminRouter.put(
  "/appointments/slot-configs",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.upsertOfficeSlotConfig,
);
adminRouter.post(
  "/appointments/holidays",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.createOfficeHolidayBlock,
);
adminRouter.delete(
  "/appointments/holidays/:id",
  authenticateToken,
  requirePermission("manage_appointments"),
  serviceRequestController.deleteOfficeHolidayBlock,
);

// SLA Auto-Escalation & Woreda Scorecard
adminRouter.get(
  "/sla/scorecard",
  authenticateToken,
  requireAnyPermission("manage_service_requests", "manage_users", "view_audit_logs", "respond_feedback"),
  serviceRequestController.getWoredaSlaScorecard,
);
adminRouter.patch(
  "/sla/escalations/:id/acknowledge",
  authenticateToken,
  requireAnyPermission("manage_service_requests", "manage_users", "respond_feedback"),
  serviceRequestController.acknowledgeSlaEscalation,
);
adminRouter.post(
  "/sla/sync",
  authenticateToken,
  requireAnyPermission("manage_service_requests", "manage_users"),
  serviceRequestController.triggerSlaSync,
);

module.exports = { publicRoutes: publicRouter, adminRoutes: adminRouter };
