const express = require("express");
const authController = require("../controllers/auth.controller");
const {
  authenticateToken,
  requireCsrfToken,
} = require("../middleware/auth.middleware");
const {
  loginRateLimiter,
  publicSubmissionRateLimiter,
} = require("../middleware/rateLimiter.middleware");

const router = express.Router();

router.get("/csrf", authController.issueCsrfToken);
router.post("/login", loginRateLimiter, authController.login);
router.post("/logout", authenticateToken, requireCsrfToken, authController.logout);
router.post(
  "/forgot-password",
  publicSubmissionRateLimiter,
  authController.requestPasswordReset,
);
router.get("/me", authenticateToken, authController.getCurrentUser);
router.put("/profile", authenticateToken, requireCsrfToken, authController.updateProfile);
router.put("/change-password", authenticateToken, requireCsrfToken, authController.changePassword);

module.exports = router;
