const { asyncHandler, AppError } = require("../middleware/error.middleware");
const verificationService = require("../services/verification.service");

const verifyDocumentByCode = asyncHandler(async (req, res) => {
  const data = await verificationService.verifyDocumentByCode(req.params.code);
  if (!data) {
    throw new AppError(
      "No official Hadiya Zone document or confirmation record matches that verification code or QR hash.",
      404,
    );
  }
  return res.json({ success: true, data });
});

const listPublicVerifiedDocuments = asyncHandler(async (req, res) => {
  const data = await verificationService.listPublicVerifiedDocuments(req.query.limit);
  return res.json({ success: true, data });
});

module.exports = {
  verifyDocumentByCode,
  listPublicVerifiedDocuments,
};
