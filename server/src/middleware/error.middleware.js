/**
 * Centralized Error Types, Async Wrapper & Production-Safe Express Error Middleware
 */

class AppError extends Error {
  constructor(message, statusCode = 400, extra = undefined) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.extra = extra;
  }
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function errorHandler(err, _req, res, _next) {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "Uploaded file exceeds the maximum allowed size limit.",
    });
  }

  if (err?.message && err.message.startsWith("CORS policy")) {
    return res.status(403).json({
      success: false,
      message: err.message,
    });
  }

  const statusCode = Number(err?.statusCode) || 500;
  const isProd = process.env.NODE_ENV === "production";

  if (statusCode >= 500 && !isProd) {
    console.error("Unhandled Server Error:", err);
  }

  return res.status(statusCode).json({
    success: false,
    message:
      isProd && statusCode >= 500
        ? "An unexpected server error occurred."
        : err?.message || "An unexpected server error occurred.",
    ...(err?.extra && typeof err.extra === "object" ? err.extra : {}),
  });
}

module.exports = {
  AppError,
  asyncHandler,
  errorHandler,
};
