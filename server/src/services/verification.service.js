const crypto = require("crypto");
const { pool } = require("../config/db");
const { formatDualCalendar } = require("../utils/ethiopianCalendar");

function generateVerificationHash(...parts) {
  return crypto
    .createHash("sha256")
    .update(parts.map((p) => String(p ?? "")).join(":"))
    .digest("hex")
    .slice(0, 24)
    .toUpperCase();
}

async function registerVerificationRecord(
  connOrPool,
  {
    verificationCode,
    entityType,
    entityId,
    referenceCode = null,
    title,
    departmentId = null,
    documentHash,
    status = "VALID",
    issuedAt = null,
    expiresAt = null,
    metadata = null,
  },
) {
  const exec = connOrPool || pool;
  await exec.execute(
    `INSERT INTO document_verifications
       (verification_code, entity_type, entity_id, reference_code, title,
        issuing_department_id, document_hash, status, issued_at, expires_at, metadata)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, NOW()), ?, ?)
     ON DUPLICATE KEY UPDATE
       verification_code = VALUES(verification_code),
       reference_code = VALUES(reference_code),
       title = VALUES(title),
       issuing_department_id = VALUES(issuing_department_id),
       document_hash = VALUES(document_hash),
       status = VALUES(status),
       expires_at = VALUES(expires_at),
       metadata = VALUES(metadata)`,
    [
      verificationCode,
      entityType,
      entityId,
      referenceCode,
      String(title || "Official Hadiya Zone Record").slice(0, 255),
      departmentId || null,
      documentHash,
      status,
      issuedAt,
      expiresAt,
      metadata ? JSON.stringify(metadata) : null,
    ],
  );
}

async function setVerificationStatus(connOrPool, entityType, entityId, status) {
  const exec = connOrPool || pool;
  await exec.execute(
    `UPDATE document_verifications SET status = ? WHERE entity_type = ? AND entity_id = ?`,
    [status, entityType, entityId],
  );
}

/**
 * Public QR Document Authenticity Lookup (`GET /api/public/verify/:code`)
 * Confirms genuine Hadiya Zone record/hash without leaking private citizen PII.
 */
async function verifyDocumentByCode(rawInput) {
  const cleanCode = String(rawInput || "").trim().toUpperCase();
  if (!cleanCode || cleanCode.length < 4 || cleanCode.length > 60) {
    return null;
  }

  const [rows] = await pool.execute(
    `SELECT dv.*, d.office_name AS issuing_office_name, d.address AS issuing_office_address,
            d.phone AS issuing_office_phone, d.email AS issuing_office_email
     FROM document_verifications dv
     LEFT JOIN departments d ON dv.issuing_department_id = d.id
     WHERE dv.verification_code = ? OR dv.reference_code = ? OR dv.document_hash = ?
     ORDER BY dv.issued_at DESC
     LIMIT 1`,
    [cleanCode, cleanCode, cleanCode],
  );

  if (rows.length === 0) return null;
  const row = rows[0];

  const isExpired =
    row.expires_at && new Date(row.expires_at).getTime() < Date.now();
  const effectiveStatus =
    row.status === "VALID" && isExpired ? "EXPIRED" : row.status;

  let parsedMeta = null;
  if (row.metadata) {
    try {
      parsedMeta =
        typeof row.metadata === "string"
          ? JSON.parse(row.metadata)
          : row.metadata;
    } catch {
      parsedMeta = null;
    }
  }

  return {
    authentic: effectiveStatus === "VALID",
    verificationCode: row.verification_code,
    referenceCode: row.reference_code,
    entityType: row.entity_type,
    title: row.title,
    documentHash: row.document_hash,
    status: effectiveStatus,
    issuingOffice: row.issuing_office_name || "Hadiya Zone Administration",
    issuingOfficeAddress:
      row.issuing_office_address || "Main Administration Plaza, Hosaena",
    issuingOfficePhone: row.issuing_office_phone || null,
    issuedAt: row.issued_at,
    issuedAtDual: formatDualCalendar(row.issued_at),
    expiresAt: row.expires_at,
    expiresAtDual: row.expires_at ? formatDualCalendar(row.expires_at) : null,
    metadata: parsedMeta,
    scopeNotice:
      "Confirms this portal issued the recorded reference code and SHA-256 checksum. Does not constitute live national Fayda identity verification or physical legal notarization.",
  };
}

async function listPublicVerifiedDocuments(limit = 30) {
  const [rows] = await pool.execute(
    `SELECT dv.verification_code, dv.entity_type, dv.reference_code, dv.title,
            dv.document_hash, dv.status, dv.issued_at, dv.expires_at,
            d.office_name AS issuing_office_name
     FROM document_verifications dv
     LEFT JOIN departments d ON dv.issuing_department_id = d.id
     WHERE dv.entity_type IN ('CONTENT_DOCUMENT', 'ANNOUNCEMENT_NOTICE', 'TENDER_AWARD')
       AND dv.status = 'VALID'
     ORDER BY dv.issued_at DESC
     LIMIT ?`,
    [String(Math.min(Math.max(1, Number(limit) || 30), 100))],
  );
  return rows.map((r) => ({
    ...r,
    issuedAtDual: formatDualCalendar(r.issued_at),
    expiresAtDual: r.expires_at ? formatDualCalendar(r.expires_at) : null,
  }));
}

module.exports = {
  generateVerificationHash,
  registerVerificationRecord,
  setVerificationStatus,
  verifyDocumentByCode,
  listPublicVerifiedDocuments,
};
