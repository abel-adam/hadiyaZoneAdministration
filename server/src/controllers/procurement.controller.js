const { asyncHandler } = require("../middleware/error.middleware");
const procurementService = require("../services/procurement.service");

const getPublicTenders = asyncHandler(async (req, res) => {
  const data = await procurementService.getPublicTenders(req.query);
  return res.json({ success: true, data });
});

const getPublicTenderBySlug = asyncHandler(async (req, res) => {
  const data = await procurementService.getPublicTenderBySlug(req.params.slug, req.query);
  return res.json({ success: true, data });
});

const getPublicTenderAwards = asyncHandler(async (_req, res) => {
  const data = await procurementService.getPublicTenderAwards();
  return res.json({ success: true, data });
});

const submitTenderClarification = asyncHandler(async (req, res) => {
  const data = await procurementService.submitTenderClarification(req.params.tenderId, req.body);
  return res.status(201).json({ success: true, ...data });
});

const answerTenderClarification = asyncHandler(async (req, res) => {
  const data = await procurementService.answerTenderClarification(req.params.id, req.body, req.user, req);
  return res.json({ success: true, data });
});

const submitBidProposal = asyncHandler(async (req, res) => {
  const data = await procurementService.submitBidProposal(req.body, req.files);
  return res.status(201).json({
    success: true,
    message: "Your sealed procurement bid proposal has been recorded.",
    data,
  });
});

const openTenderBids = asyncHandler(async (req, res) => {
  const result = await procurementService.openTenderBids(req.params.tenderId, req.user, req);
  return res.json({ success: true, ...result });
});

const getAdminBidSubmissions = asyncHandler(async (req, res) => {
  const result = await procurementService.getAdminBidSubmissions(req.query, req.user);
  return res.json({ success: true, ...result });
});

const updateBidSubmissionStatus = asyncHandler(async (req, res) => {
  const result = await procurementService.updateBidSubmissionStatus(req.params.id, req.body, req.user, req);
  return res.json({ success: true, ...result });
});

const downloadBidAttachment = asyncHandler(async (req, res) => {
  const fileInfo = await procurementService.getDownloadableBidAttachment(
    req.params.id,
    req.params.kind,
    req.user,
    req,
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  return res.download(fileInfo.resolvedPath, fileInfo.downloadName);
});

module.exports = {
  getPublicTenders,
  getPublicTenderBySlug,
  getPublicTenderAwards,
  submitTenderClarification,
  answerTenderClarification,
  submitBidProposal,
  openTenderBids,
  getAdminBidSubmissions,
  updateBidSubmissionStatus,
  downloadBidAttachment,
};
