/**
 * ============================================================================
 * HADIYA ZONE ADMINISTRATION PORTAL — MODULAR EXPRESS ENTRY POINT (`server/server.js`)
 * ============================================================================
 */
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
require("dotenv").config();

const { verifyDatabaseConnection } = require("./src/config/db");
const { UPLOAD_ROOT } = require("./src/middleware/upload.middleware");
const apiRoutes = require("./src/routes/api.routes");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Security & Global Middleware
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  }),
);
app.use(cors());
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// Serve uploaded images & PDFs statically from `server/uploads`
app.use("/uploads", express.static(UPLOAD_ROOT));

// Root Server Welcome Route (`GET http://localhost:5000/`)
app.get("/", (_req, res) => {
  return res.redirect("/api");
});

// Mount Modular API Routes under `/api`
app.use("/api", apiRoutes);

// Centralized Multer & Server Error Handler
app.use((err, _req, res, _next) => {
  return res.status(400).json({
    success: false,
    message: err.message || "An unexpected server error occurred.",
  });
});

// Verify MySQL connection first, then start HTTP server
verifyDatabaseConnection().then(() => {
  app.listen(PORT, () => {
    console.log(
      `🚀 Hadiya Zone Administration API running on http://localhost:${PORT}`,
    );
  });
});
