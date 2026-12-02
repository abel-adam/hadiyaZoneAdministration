const express = require("express");
const { pool } = require("../config/db");
const { requireCsrfToken } = require("../middleware/auth.middleware");

const publicRoutes = require("./public.routes");
const authRoutes = require("./auth.routes");
const servicesRoutes = require("./services.routes");
const vacanciesRoutes = require("./vacancies.routes");
const procurementRoutes = require("./procurement.routes");
const adminContentRoutes = require("./adminContent.routes");
const adminGovernanceRoutes = require("./adminGovernance.routes");

const router = express.Router();

// API Root Health & Readiness Directory
router.get("/", async (_req, res) => {
  const dbName = process.env.DB_NAME || "hadiyaZoneAdministration";
  const isProd = process.env.NODE_ENV === "production";
  try {
    await pool.query("SELECT 1");
    if (isProd) {
      return res.json({ success: true, status: "up" });
    }
    return res.json({
      success: true,
      service: "Hadiya Zone Administration Official Portal API",
      status: `Online & Connected to MySQL (${dbName})`,
      database: dbName,
      publicEndpoints: {
        home: "GET /api/public/home",
        offices: "GET /api/public/offices",
        woredas: "GET /api/public/woredas",
        services: "GET /api/public/services",
        vacancies: "GET /api/public/vacancies",
        tenders: "GET /api/public/tenders",
        tenderAwards: "GET /api/public/tenders/awards",
        verifyDocument: "GET /api/public/verify/:code",
        track: "GET /api/public/track/:code",
        verifiedTrackLookup: "POST /api/public/track/lookup",
        feedback: "POST /api/public/feedback",
        serviceRequests: "POST /api/public/service-requests",
      },
      authEndpoints: {
        login: "POST /api/auth/login",
        logout: "POST /api/auth/logout",
        csrf: "GET /api/auth/csrf",
        forgotPassword: "POST /api/auth/forgot-password",
        me: "GET /api/auth/me",
        changePassword: "PUT /api/auth/change-password",
      },
    });
  } catch (err) {
    if (isProd) {
      return res.status(503).json({ success: false, status: "down" });
    }
    return res.status(503).json({
      success: false,
      service: "Hadiya Zone Administration Official Portal API",
      status: `Degraded — MySQL connection failed (${dbName})`,
      database: dbName,
      error: err.message,
    });
  }
});

// Explicit prefix mounting guarantees CSRF double-submit verification covers
// every /admin mutation and prevents accidental route collisions across domains.
router.use("/auth", authRoutes);

router.use("/public", publicRoutes);
router.use("/public", servicesRoutes.publicRoutes);
router.use("/public", vacanciesRoutes.publicRoutes);
router.use("/public", procurementRoutes.publicRoutes);

router.use("/admin", requireCsrfToken);
router.use("/admin", servicesRoutes.adminRoutes);
router.use("/admin", vacanciesRoutes.adminRoutes);
router.use("/admin", procurementRoutes.adminRoutes);
router.use("/admin", adminContentRoutes);
router.use("/admin", adminGovernanceRoutes);

module.exports = router;
