const multer = require("multer");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

// Public CMS upload directories (`server/uploads`)
const UPLOAD_ROOT = path.resolve(__dirname, "../../uploads");
const IMAGE_UPLOAD_DIR = path.join(UPLOAD_ROOT, "images");
const DOC_UPLOAD_DIR = path.join(UPLOAD_ROOT, "documents");

// Private upload directories for citizen e-service, vacancy & procurement bid attachments (never mounted publicly)
const PRIVATE_UPLOAD_ROOT = path.resolve(__dirname, "../../private_uploads");
const PRIVATE_SERVICE_DIR = path.join(PRIVATE_UPLOAD_ROOT, "service_requests");
const PRIVATE_VACANCY_DIR = path.join(PRIVATE_UPLOAD_ROOT, "vacancy_applications");
const PRIVATE_BID_DIR = path.join(PRIVATE_UPLOAD_ROOT, "bid_submissions");

fs.mkdirSync(IMAGE_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(DOC_UPLOAD_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_UPLOAD_ROOT, { recursive: true });
fs.mkdirSync(PRIVATE_SERVICE_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_VACANCY_DIR, { recursive: true });
fs.mkdirSync(PRIVATE_BID_DIR, { recursive: true });

const imageUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, IMAGE_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = [".jpg", ".jpeg", ".png", ".webp", ".gif"].includes(ext)
        ? ext
        : ".jpg";
      cb(
        null,
        `hz-img-${Date.now()}-${crypto.randomUUID().slice(0, 12)}${safeExt}`,
      );
    },
  }),
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/gif",
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = [".jpg", ".jpeg", ".png", ".webp", ".gif"];
    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid image file type. Only JPG, PNG, WebP, and GIF up to 5 MB are allowed.",
        ),
      );
    }
  },
});

const documentUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, DOC_UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = [".pdf", ".docx", ".xlsx"].includes(ext) ? ext : ".pdf";
      cb(
        null,
        `hz-doc-${Date.now()}-${crypto.randomUUID().slice(0, 12)}${safeExt}`,
      );
    },
  }),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = [".pdf", ".docx", ".xlsx"];
    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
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

const privateServiceUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRIVATE_SERVICE_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = [".pdf", ".jpg", ".jpeg", ".png", ".webp"].includes(ext)
        ? ext
        : ".pdf";
      cb(
        null,
        `hz-srv-${Date.now()}-${crypto.randomUUID().slice(0, 12)}${safeExt}`,
      );
    },
  }),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 3,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      "application/pdf",
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = [".pdf", ".jpg", ".jpeg", ".png", ".webp"];
    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid citizen attachment. Allowed formats: PDF, JPG, PNG, or WebP up to 8 MB each.",
        ),
      );
    }
  },
});

const privateVacancyUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRIVATE_VACANCY_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = [".pdf", ".docx", ".jpg", ".jpeg", ".png", ".webp"].includes(ext)
        ? ext
        : ".pdf";
      cb(
        null,
        `hz-vac-${Date.now()}-${crypto.randomUUID().slice(0, 12)}${safeExt}`,
      );
    },
  }),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 2,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = [".pdf", ".docx", ".jpg", ".jpeg", ".png", ".webp"];
    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid applicant file. Allowed formats: PDF, DOCX, JPG, PNG, or WebP up to 8 MB each.",
        ),
      );
    }
  },
});

const privateBidUpload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, PRIVATE_BID_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = [
        ".pdf",
        ".docx",
        ".xlsx",
        ".jpg",
        ".jpeg",
        ".png",
        ".webp",
      ].includes(ext)
        ? ext
        : ".pdf";
      cb(
        null,
        `hz-bid-${Date.now()}-${crypto.randomUUID().slice(0, 12)}${safeExt}`,
      );
    },
  }),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 2,
  },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = [
      "application/pdf",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
    ];
    const ext = path.extname(file.originalname).toLowerCase();
    const allowedExts = [".pdf", ".docx", ".xlsx", ".jpg", ".jpeg", ".png", ".webp"];
    if (allowedMimes.includes(file.mimetype) && allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          "Invalid tender proposal file. Allowed formats: PDF, DOCX, XLSX, JPG, PNG, or WebP up to 10 MB each.",
        ),
      );
    }
  },
});

function isSafeOoxmlPackage(filePath, ext) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile() || stat.size < 30 || stat.size > 12 * 1024 * 1024) return false;
    const raw = fs.readFileSync(filePath);
    // Reject OOXML macro payloads and verify OOXML manifest exists inside ZIP central entries
    if (raw.includes(Buffer.from("vbaProject.bin", "ascii"))) return false;
    if (!raw.includes(Buffer.from("[Content_Types].xml", "ascii"))) return false;
    if (ext === ".docx") return raw.includes(Buffer.from("word/", "ascii"));
    if (ext === ".xlsx") return raw.includes(Buffer.from("xl/", "ascii"));
    return true;
  } catch {
    return false;
  }
}

function hasValidFileSignature(filePath, expectedKind, ext) {
  let fd;
  try {
    fd = fs.openSync(filePath, "r");
    const buf = Buffer.alloc(16);
    const bytesRead = fs.readSync(fd, buf, 0, 16, 0);
    if (bytesRead < 4) return false;

    const isJpeg = buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    const isPng =
      bytesRead >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a;
    const isWebp =
      bytesRead >= 12 &&
      buf.subarray(0, 4).toString("ascii") === "RIFF" &&
      buf.subarray(8, 12).toString("ascii") === "WEBP";
    const isGif =
      bytesRead >= 6 &&
      (buf.subarray(0, 6).toString("ascii") === "GIF87a" ||
        buf.subarray(0, 6).toString("ascii") === "GIF89a");
    const isPdf =
      bytesRead >= 5 && buf.subarray(0, 5).toString("ascii") === "%PDF-";
    const isZip =
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07) &&
      (buf[3] === 0x04 || buf[3] === 0x06 || buf[3] === 0x08);

    if (expectedKind === "image") {
      if (ext === ".png") return isPng;
      if (ext === ".webp") return isWebp;
      if (ext === ".gif") return isGif;
      return isJpeg;
    }

    if (expectedKind === "document") {
      if (ext === ".pdf") return isPdf;
      if (ext === ".docx" || ext === ".xlsx") return isZip && isSafeOoxmlPackage(filePath, ext);
      return false;
    }

    if (expectedKind === "citizen_attachment") {
      if (ext === ".pdf") return isPdf;
      if (ext === ".png") return isPng;
      if (ext === ".webp") return isWebp;
      if (ext === ".jpg" || ext === ".jpeg") return isJpeg;
      return false;
    }

    if (expectedKind === "vacancy_attachment") {
      if (ext === ".pdf") return isPdf;
      if (ext === ".docx") return isZip && isSafeOoxmlPackage(filePath, ext);
      if (ext === ".png") return isPng;
      if (ext === ".webp") return isWebp;
      if (ext === ".jpg" || ext === ".jpeg") return isJpeg;
      return false;
    }

    if (expectedKind === "bid_attachment") {
      if (ext === ".pdf") return isPdf;
      if (ext === ".docx" || ext === ".xlsx") return isZip && isSafeOoxmlPackage(filePath, ext);
      if (ext === ".png") return isPng;
      if (ext === ".webp") return isWebp;
      if (ext === ".jpg" || ext === ".jpeg") return isJpeg;
      return false;
    }

    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

function unlinkSafe(targetPath) {
  try {
    if (targetPath && fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
  } catch {
    // Ignore cleanup errors
  }
}

/**
 * Post-Multer middleware verifying true magic bytes for single or multi-file uploads.
 */
function verifyUploadedFileSignature(expectedKind) {
  return (req, res, next) => {
    const files = [];
    if (req.file) files.push(req.file);
    if (Array.isArray(req.files)) {
      files.push(...req.files);
    } else if (req.files && typeof req.files === "object") {
      for (const group of Object.values(req.files)) {
        if (Array.isArray(group)) files.push(...group);
      }
    }
    if (files.length === 0) return next();

    for (const file of files) {
      const ext = path.extname(file.originalname).toLowerCase();
      if (!hasValidFileSignature(file.path, expectedKind, ext)) {
        files.forEach((f) => unlinkSafe(f.path));
        return res.status(400).json({
          success: false,
          message:
            expectedKind === "image"
              ? "Security check failed: uploaded file contents do not match a valid JPG, PNG, WebP, or GIF image."
              : expectedKind === "citizen_attachment"
                ? "Security check failed: uploaded citizen attachment does not match a valid PDF, JPG, PNG, or WebP file."
                : expectedKind === "vacancy_attachment"
                  ? "Security check failed: uploaded resume or credentials do not match a valid PDF, DOCX, JPG, PNG, or WebP file."
                  : expectedKind === "bid_attachment"
                    ? "Security check failed: uploaded bid proposal does not match a valid PDF, DOCX, XLSX, JPG, PNG, or WebP file."
                    : "Security check failed: uploaded file contents do not match a valid PDF, DOCX, or XLSX document.",
        });
      }
    }
    return next();
  };
}

function removeUploadedFileSafe(storedPath) {
  if (!storedPath || typeof storedPath !== "string") return false;
  const normalized = storedPath.replace(/^\/+uploads\/?/i, "").replace(/^\/+/, "");
  const candidate = path.resolve(UPLOAD_ROOT, normalized);
  if (!candidate.startsWith(UPLOAD_ROOT + path.sep)) {
    return false;
  }
  if (fs.existsSync(candidate)) {
    fs.unlinkSync(candidate);
    return true;
  }
  return false;
}

function resolvePrivateServiceFileSafe(storedPath) {
  if (!storedPath || typeof storedPath !== "string") return null;
  const candidate = path.resolve(PRIVATE_SERVICE_DIR, path.basename(storedPath));
  if (!candidate.startsWith(PRIVATE_SERVICE_DIR + path.sep)) {
    return null;
  }
  return candidate;
}

function resolvePrivateVacancyFileSafe(storedPath) {
  if (!storedPath || typeof storedPath !== "string") return null;
  const candidate = path.resolve(PRIVATE_VACANCY_DIR, path.basename(storedPath));
  if (!candidate.startsWith(PRIVATE_VACANCY_DIR + path.sep)) {
    return null;
  }
  return candidate;
}

function resolvePrivateBidFileSafe(storedPath) {
  if (!storedPath || typeof storedPath !== "string") return null;
  const candidate = path.resolve(PRIVATE_BID_DIR, path.basename(storedPath));
  if (!candidate.startsWith(PRIVATE_BID_DIR + path.sep)) {
    return null;
  }
  return candidate;
}

module.exports = {
  UPLOAD_ROOT,
  PRIVATE_UPLOAD_ROOT,
  PRIVATE_SERVICE_DIR,
  PRIVATE_VACANCY_DIR,
  PRIVATE_BID_DIR,
  IMAGE_UPLOAD_DIR,
  DOC_UPLOAD_DIR,
  imageUpload,
  documentUpload,
  privateServiceUpload,
  privateVacancyUpload,
  privateBidUpload,
  verifyUploadedFileSignature,
  removeUploadedFileSafe,
  resolvePrivateServiceFileSafe,
  resolvePrivateVacancyFileSafe,
  resolvePrivateBidFileSafe,
};
