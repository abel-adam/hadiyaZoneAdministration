const { asyncHandler } = require("../middleware/error.middleware");
const appointmentService = require("../services/appointment.service");
const serviceRequestService = require("../services/serviceRequest.service");
const slaService = require("../services/slaEscalation.service");

const getAppointmentSlots = asyncHandler(async (req, res) => {
  const data = await appointmentService.getAppointmentSlots(req.query.departmentId, req.query.date);
  return res.json({ success: true, data });
});

const submitServiceRequest = asyncHandler(async (req, res) => {
  const data = await serviceRequestService.submitServiceRequest(req.body, req.files);
  return res.status(201).json({
    success: true,
    message: "Your e-service application has been registered.",
    data,
  });
});

const bookStandaloneAppointment = asyncHandler(async (req, res) => {
  const data = await appointmentService.bookStandaloneAppointment(req.body);
  return res.status(201).json({
    success: true,
    message: "Office visit appointment confirmed.",
    data,
  });
});

const blockCitizenSelfScheduling = (_req, res) => {
  return res.status(403).json({
    success: false,
    message:
      "Public appointment self-scheduling is disabled. Submit your service application online and a Department Officer will assign your visit date when required.",
  });
};

const assignAdminAppointment = asyncHandler(async (req, res) => {
  const data = await appointmentService.assignOfficerAppointment(req.body, req.user, req);
  return res.status(201).json({
    success: true,
    message: `Assigned office visit appointment ${data.confirmationCode} (${data.appointmentDate} • ${data.timeSlot}).`,
    data,
  });
});

const reschedulePublicAppointment = asyncHandler(async (req, res) => {
  const data = await appointmentService.reschedulePublicAppointment(req.params.code, req.body, req);
  return res.json({
    success: true,
    message: `Appointment rescheduled to ${data.appointmentDate} (${data.timeSlot}). New code: ${data.confirmationCode}.`,
    data,
  });
});

const cancelPublicAppointment = asyncHandler(async (req, res) => {
  const data = await appointmentService.cancelPublicAppointment(req.params.code, req.body, req);
  return res.json({
    success: true,
    message: `Appointment ${data.confirmationCode} cancelled and slot freed for other citizens.`,
    data,
  });
});

const trackPublicTicket = asyncHandler(async (req, res) => {
  // Public GET lookup must never read secrets from URL query strings (?verify=) or logs;
  // it always returns masked status metadata, while POST /api/public/track/lookup unlocks PII.
  const data = await serviceRequestService.trackPublicTicket(req.params.code, "");
  return res.json({ success: true, data });
});

const verifiedTrackLookup = asyncHandler(async (req, res) => {
  const code = req.body?.referenceCode || req.body?.code || "";
  const verification = req.body?.verification || req.body?.verify || "";
  const data = await serviceRequestService.trackPublicTicket(code, verification);
  return res.json({ success: true, data });
});

const recoverPublicTickets = asyncHandler(async (req, res) => {
  const data = await serviceRequestService.recoverPublicTickets(req.body);
  return res.json({ success: true, data });
});

const getAdminServiceRequests = asyncHandler(async (req, res) => {
  const result = await serviceRequestService.getAdminServiceRequests(req.query, req.user);
  return res.json({ success: true, ...result });
});

const updateServiceRequestStatus = asyncHandler(async (req, res) => {
  const result = await serviceRequestService.updateServiceRequestStatus(req.params.id, req.body, req.user, req);
  return res.json({ success: true, ...result });
});

const reassignServiceRequestDepartment = asyncHandler(async (req, res) => {
  const result = await serviceRequestService.reassignServiceRequestDepartment(
    req.params.id,
    req.body?.departmentId,
    req.user,
    req,
  );
  return res.json({ success: true, ...result });
});

const downloadServiceAttachment = asyncHandler(async (req, res) => {
  const fileInfo = await serviceRequestService.getDownloadableServiceAttachment(
    req.params.id,
    req.params.attachmentId,
    req.user,
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.download(fileInfo.resolvedPath, fileInfo.downloadName);
});

const getAdminAppointments = asyncHandler(async (req, res) => {
  const result = await appointmentService.getAdminAppointments(req.query, req.user);
  return res.json({ success: true, ...result });
});

const updateAppointmentStatus = asyncHandler(async (req, res) => {
  const result = await appointmentService.updateAppointmentStatus(req.params.id, req.body, req.user, req);
  return res.json({ success: true, ...result });
});

const postAppointmentResponse = asyncHandler(async (req, res) => {
  const data = await appointmentService.postAppointmentResponse(req.params.id, req.body, req.user, req);
  return res.status(201).json({
    success: true,
    message: "Appointment response recorded cleanly.",
    data,
  });
});

const getWoredaSlaScorecard = asyncHandler(async (req, res) => {
  const deptId = req.user.role === "DEPARTMENT_OFFICER" ? req.user.departmentId : null;
  const data = await slaService.getWoredaSlaScorecard({ departmentId: deptId });
  return res.json({ success: true, data });
});

const acknowledgeSlaEscalation = asyncHandler(async (req, res) => {
  const data = await slaService.acknowledgeEscalation(req.params.id, req.user, req);
  return res.json({ success: true, message: "Escalation acknowledged.", data });
});

const triggerSlaSync = asyncHandler(async (req, res) => {
  const data = await slaService.syncSlaEscalations();
  return res.json({ success: true, message: "SLA sync executed.", data });
});

const getOfficeScheduleSettings = asyncHandler(async (req, res) => {
  const data = await appointmentService.getOfficeScheduleSettings(req.query.departmentId, req.user);
  return res.json({ success: true, data });
});

const upsertOfficeSlotConfig = asyncHandler(async (req, res) => {
  const data = await appointmentService.upsertOfficeSlotConfig(req.body, req.user, req);
  return res.json({ success: true, message: "Time slot configuration saved.", data });
});

const createOfficeHolidayBlock = asyncHandler(async (req, res) => {
  const data = await appointmentService.createOfficeHolidayBlock(req.body, req.user, req);
  return res.status(201).json({ success: true, message: "Office holiday closure added.", data });
});

const deleteOfficeHolidayBlock = asyncHandler(async (req, res) => {
  const result = await appointmentService.deleteOfficeHolidayBlock(req.params.id, req.user, req);
  return res.json({ success: true, ...result });
});

module.exports = {
  DAILY_SLOT_CAPACITY: appointmentService.DEFAULT_SLOT_CAPACITY,
  blockCitizenSelfScheduling,
  assignAdminAppointment,
  getAppointmentSlots,
  submitServiceRequest,
  bookStandaloneAppointment,
  reschedulePublicAppointment,
  cancelPublicAppointment,
  trackPublicTicket,
  verifiedTrackLookup,
  recoverPublicTickets,
  getAdminServiceRequests,
  updateServiceRequestStatus,
  reassignServiceRequestDepartment,
  downloadServiceAttachment,
  getAdminAppointments,
  updateAppointmentStatus,
  postAppointmentResponse,
  getOfficeScheduleSettings,
  upsertOfficeSlotConfig,
  createOfficeHolidayBlock,
  deleteOfficeHolidayBlock,
  getWoredaSlaScorecard,
  acknowledgeSlaEscalation,
  triggerSlaSync,
};
