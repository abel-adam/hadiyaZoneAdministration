const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
require("dotenv").config();

const { pool, verifyDatabaseConnection } = require("./src/config/db");
const { UPLOAD_ROOT } = require("./src/middleware/upload.middleware");
const { errorHandler } = require("./src/middleware/error.middleware");
const apiRoutes = require("./src/routes/api.routes");
const docsRoutes = require("./src/routes/docs.routes");
const { syncSlaEscalations } = require("./src/services/slaEscalation.service");
const { processNotificationOutbox } = require("./src/services/notification.service");

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Only trust reverse-proxy headers when explicitly deployed behind a known proxy
const rawTrustProxy = process.env.TRUST_PROXY;
app.set(
  "trust proxy",
  rawTrustProxy === "1"
    ? 1
    : rawTrustProxy && rawTrustProxy !== "false"
      ? rawTrustProxy
      : false,
);

const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((o) => o.trim())
  .filter(Boolean);

if (process.env.NODE_ENV !== "production") {
  for (const devOrigin of ["http://localhost:5173", "http://127.0.0.1:5173"]) {
    if (!allowedOrigins.includes(devOrigin)) {
      allowedOrigins.push(devOrigin);
    }
  }
}

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
        fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
        imgSrc: ["'self'", "data:", "blob:", "https:"],
        connectSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
    },
  }),
);
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error("CORS policy: origin not permitted."));
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));

// Serve public CMS media/documents cleanly (`private_uploads/` is never mounted statically)
app.use(
  "/uploads",
  express.static(UPLOAD_ROOT, {
    setHeaders: (res) => {
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  }),
);

app.get("/", (_req, res) => {
  return res.redirect("/api");
});

app.use(docsRoutes);
app.use("/api", apiRoutes);

// Standardized JSON 404 for unknown API paths (avoids Express default HTML 404)
app.use("/api", (req, res) => {
  return res.status(404).json({
    success: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized Multer, CORS, AppError & Production-Safe Error Handler
app.use(errorHandler);

let httpServer = null;
let backgroundSchedulerTimer = null;

function startBackgroundJobs() {
  const intervalMs = Math.max(
    60 * 1000,
    Number(process.env.SLA_SYNC_INTERVAL_MS) || 5 * 60 * 1000,
  );
  const runCycle = () => {
    syncSlaEscalations().catch((err) => {
      console.error("[SLA Clock Job] Sync error:", err.message);
    });
    processNotificationOutbox().catch((err) => {
      console.error("[Notification Outbox] Dispatch error:", err.message);
    });
  };

  runCycle();
  backgroundSchedulerTimer = setInterval(runCycle, intervalMs);
  if (typeof backgroundSchedulerTimer.unref === "function") {
    backgroundSchedulerTimer.unref();
  }
}

async function shutdown(signal) {
  console.log(`\nReceived ${signal}. Gracefully shutting down HTTP server and MySQL pool...`);
  try {
    if (backgroundSchedulerTimer) {
      clearInterval(backgroundSchedulerTimer);
      backgroundSchedulerTimer = null;
    }
    if (httpServer) {
      await new Promise((resolve) => httpServer.close(resolve));
    }
    await pool.end();
    console.log("Clean shutdown completed.");
    process.exit(0);
  } catch (err) {
    console.error("Shutdown error:", err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  verifyDatabaseConnection().then(() => {
    httpServer = app.listen(PORT, () => {
      console.log(
        `🚀 Hadiya Zone Administration API running on http://localhost:${PORT}`,
      );
      startBackgroundJobs();
    });
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
  });
}

module.exports = { app };
