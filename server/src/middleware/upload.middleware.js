const multer = require("multer");
const path = require("path");
const fs = require("fs");

// Resolve upload directories inside `server/uploads`
const UPLOAD_ROOT = path.resolve(__dirname, "../../uploads");
const IMAGE_UPLOAD_DIR = path.join(UPLOAD_ROOT, "images");
const DOC_UPLOAD_DIR = path.join(UPLOAD_ROOT, "documents");

// Ensure upload directories exist on startup
fs.mkdirSync(IMAGE_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(DOC_UPLOAD_DIR, { recursive: true });

/**
 * Image Upload Middleware
 * Allowed formats: JPG, JPEG, PNG, WebP (Max 5 MB)
 */
const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, IMAGE_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = [".jpg", ".jpeg", ".png", ".webp"].includes(ext)
        ? ext
        : ".jpg";
      cb(
        null,
        `hz-img-${Date.now()}-${Math.round(Math.random() * 1e5)}${safeExt}`,
      );
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB maximum
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid image file type. Only JPG, PNG, and WebP up to 5 MB are allowed.",
        ),
      );
    }
  },
});

/**
 * Public Document Upload Middleware
 * Allowed formats: PDF (default), DOCX, XLSX (Max 10 MB)
 */
const documentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, DOC_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = [".pdf", ".docx", ".xlsx"].includes(ext) ? ext : ".pdf";
      cb(
        null,
        `hz-doc-${Date.now()}-${Math.round(Math.random() * 1e5)}${safeExt}`,
      );
    },
  }),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB maximum
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];
    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid document format. Only PDF, DOCX, and XLSX up to 10 MB are allowed.",
        ),
      );
    }
  },
});

module.exports = {
  UPLOAD_ROOT,
  IMAGE_UPLOAD_DIR,
  DOC_UPLOAD_DIR,
  imageUpload,
  documentUpload,
};
