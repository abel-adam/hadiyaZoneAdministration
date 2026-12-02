const { asyncHandler } = require("../middleware/error.middleware");
const vacancyService = require("../services/vacancy.service");

const getPublicVacancies = asyncHandler(async (req, res) => {
  const data = await vacancyService.getPublicVacancies(req.query);
  return res.json({ success: true, data });
});

const getPublicVacancyBySlug = asyncHandler(async (req, res) => {
  const data = await vacancyService.getPublicVacancyBySlug(req.params.slug, req.query);
  return res.json({ success: true, data });
});

const submitVacancyApplication = asyncHandler(async (req, res) => {
  const data = await vacancyService.submitVacancyApplication(req.body, req.files);
  return res.status(201).json({
    success: true,
    message: "Your online job application has been submitted cleanly.",
    data,
  });
});

const getAdminVacancies = asyncHandler(async (req, res) => {
  const data = await vacancyService.getAdminVacancies(req.user);
  return res.json({ success: true, data });
});

const createOrUpdateVacancy = asyncHandler(async (req, res) => {
  const result = await vacancyService.createOrUpdateVacancy(req.params.id, req.body, req.user, req);
  return res.status(req.params.id ? 200 : 201).json({ success: true, ...result });
});

const deleteVacancy = asyncHandler(async (req, res) => {
  const result = await vacancyService.deleteVacancy(req.params.id, req.user, req);
  return res.json({ success: true, ...result });
});

const getAdminVacancyApplications = asyncHandler(async (req, res) => {
  const result = await vacancyService.getAdminVacancyApplications(req.query, req.user);
  return res.json({ success: true, ...result });
});

const updateVacancyApplicationStatus = asyncHandler(async (req, res) => {
  const result = await vacancyService.updateVacancyApplicationStatus(req.params.id, req.body, req.user, req);
  return res.json({ success: true, ...result });
});

const downloadVacancyAttachment = asyncHandler(async (req, res) => {
  const fileInfo = await vacancyService.getDownloadableVacancyAttachment(req.params.id, req.params.kind, req.user);
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.download(fileInfo.resolvedPath, fileInfo.downloadName);
});

module.exports = {
  getPublicVacancies,
  getPublicVacancyBySlug,
  submitVacancyApplication,
  getAdminVacancies,
  createOrUpdateVacancy,
  deleteVacancy,
  getAdminVacancyApplications,
  updateVacancyApplicationStatus,
  downloadVacancyAttachment,
};
