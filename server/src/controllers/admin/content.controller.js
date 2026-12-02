const { asyncHandler } = require("../../middleware/error.middleware");
const contentService = require("../../services/content.service");

const getAdminContents = asyncHandler(async (req, res) => {
  const result = await contentService.getAdminContents(req.query, req.user);
  return res.json({ success: true, ...result });
});

const createContent = asyncHandler(async (req, res) => {
  const data = await contentService.createContent(req.body, req.user, req);
  return res.status(201).json({ success: true, data });
});

const updateContent = asyncHandler(async (req, res) => {
  const result = await contentService.updateContent(req.params.id, req.body, req.user, req);
  return res.json({ success: true, ...result });
});

const deleteContent = asyncHandler(async (req, res) => {
  const result = await contentService.deleteContent(req.params.id, req.user, req);
  return res.json({ success: true, ...result });
});

module.exports = {
  getAdminContents,
  createContent,
  updateContent,
  deleteContent,
};
