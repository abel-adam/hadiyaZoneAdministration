const { asyncHandler } = require("../middleware/error.middleware");
const aboutService = require("../services/about.service");

const getPublicAboutSections = asyncHandler(async (req, res) => {
  const data = await aboutService.getPublicAboutSections(req.query.lang);
  return res.json({ success: true, data });
});

const getAdminAboutSections = asyncHandler(async (_req, res) => {
  const data = await aboutService.getAdminAboutSections();
  return res.json({ success: true, data });
});

const createAboutSection = asyncHandler(async (req, res) => {
  const data = await aboutService.createAboutSection(req.body, req.user, req);
  return res.status(201).json({
    success: true,
    message: "About section created successfully.",
    data,
  });
});

const updateAboutSection = asyncHandler(async (req, res) => {
  const data = await aboutService.updateAboutSection(
    req.params.id,
    req.body,
    req.user,
    req,
  );
  return res.json({
    success: true,
    message: "About section updated successfully.",
    data,
  });
});

const deleteAboutSection = asyncHandler(async (req, res) => {
  const result = await aboutService.deleteAboutSection(
    req.params.id,
    req.user,
    req,
  );
  return res.json({ success: true, ...result });
});

module.exports = {
  getPublicAboutSections,
  getAdminAboutSections,
  createAboutSection,
  updateAboutSection,
  deleteAboutSection,
};
