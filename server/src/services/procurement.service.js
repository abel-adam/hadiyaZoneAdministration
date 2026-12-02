const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { pool, withTransaction } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { AppError } = require("../middleware/error.middleware");
const { normalizeFaydaFin } = require("../middleware/validate.middleware");
const { formatDualCalendar } = require("../utils/ethiopianCalendar");
const { resolvePrivateBidFileSafe } = require("../middleware/upload.middleware");
const {
  BID_SUBMISSION_TRANSITIONS,
  assertValidTransition,
} = require("../utils/stateMachines");
const {
  ALLOWED_AWARD_STATUSES,
  ALLOWED_BID_SUBMISSION_STATUSES,
  ALLOWED_VENDOR_CATEGORIES,
  escapeSqlLike,
  isValidEmail,
  normalizePhoneLast9,
  parsePagination,
  parsePositiveInt,
  resolveLang,
} = require("../utils/validators");
const { queueStatusNotification } = require("./notification.service");
const {
  generateVerificationHash,
  registerVerificationRecord,
} = require("./verification.service");

function cleanupUploadedGroup(filesObj) {
  if (!filesObj || typeof filesObj !== "object") return;
  for (const group of Object.values(filesObj)) {
    if (!Array.isArray(group)) continue;
    for (const file of group) {
      try {
        if (file?.path && fs.existsSync(file.path)) fs.unlinkSync(file.path);
      } catch {
        // Ignore cleanup failure
      }
    }
  }
}

function localizedTenderSql(lang) {
  if (lang === "am" || lang === "hdy") {
    return `COALESCE(NULLIF(ct.title, ''), c.title) AS title,
            COALESCE(NULLIF(ct.summary, ''), c.summary) AS summary,
            COALESCE(NULLIF(ct.body, ''), c.body) AS body`;
  }
  return `c.title AS title, c.summary AS summary, c.body AS body`;
}

function isTenderClosed(row) {
  if (["CLOSED", "UNDER_EVALUATION", "AWARDED", "CANCELLED"].includes(row.award_status)) {
    return true;
  }
  const closingAt = row.bid_closing_at || row.expires_at;
  if (!closingAt) return false;
  return new Date(closingAt).getTime() < Date.now();
}

function isFinancialEnvelopeSealed(row) {
  if (!row.opened_at) return true;
  const gate = row.bid_opening_at || row.bid_closing_at || row.expires_at;
  if (gate && new Date(gate).getTime() > Date.now()) return true;
  return false;
}

async function getPublicTenders(query) {
  const lang = resolveLang(query.lang);
  const { departmentId, awardStatus, includeClosed, q } = query;
  const { limit, offset } = parsePagination(query, 50, 100);

  const params = [];
  const ctJoin =
    lang === "am" || lang === "hdy"
      ? `LEFT JOIN content_translations ct ON ct.content_id = c.id AND ct.lang_code = ?`
      : `LEFT JOIN content_translations ct ON 1 = 0`;
  if (lang === "am" || lang === "hdy") params.push(lang);

  let whereSql = `
    WHERE c.content_type = 'ANNOUNCEMENT'
      AND c.status = 'PUBLISHED'
      AND ad.announcement_kind = 'PROCUREMENT_BID'
  `;

  if (includeClosed !== "true") {
    whereSql += `
      AND (ad.award_status IS NULL OR ad.award_status IN ('OPEN', 'PUBLISHED', 'UNDER_EVALUATION'))
      AND (ad.bid_closing_at IS NULL OR ad.bid_closing_at >= UTC_TIMESTAMP())
      AND (ad.expires_at IS NULL OR ad.expires_at >= UTC_TIMESTAMP())
    `;
  }

  const parsedDept = parsePositiveInt(departmentId);
  if (parsedDept) {
    whereSql += ` AND c.department_id = ?`;
    params.push(parsedDept);
  }

  if (awardStatus && awardStatus !== "ALL") {
    if (!ALLOWED_AWARD_STATUSES.has(awardStatus)) {
      throw new AppError("Invalid tender status filter.", 400);
    }
    whereSql += ` AND COALESCE(ad.award_status, 'OPEN') = ?`;
    params.push(awardStatus);
  }

  if (typeof q === "string" && q.trim()) {
    const pattern = `%${escapeSqlLike(q.trim())}%`;
    whereSql += ` AND (c.title LIKE ? ESCAPE '\\\\' OR c.summary LIKE ? ESCAPE '\\\\' OR COALESCE(ad.bid_reference, '') LIKE ? ESCAPE '\\\\' OR COALESCE(ad.procurement_method, '') LIKE ? ESCAPE '\\\\' OR COALESCE(d.office_name, '') LIKE ? ESCAPE '\\\\')`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  const [rows] = await pool.execute(
    `SELECT c.id, ${localizedTenderSql(lang)}, c.slug, c.department_id, c.woreda_id,
            c.priority_level, c.is_featured, c.published_at, c.created_at,
            ad.announcement_kind, ad.expires_at, ad.bid_reference, ad.bid_closing_at,
            ad.bid_opening_at, ad.opened_at, ad.estimated_budget, ad.procurement_method,
            ad.awardee_name, ad.awarded_at, ad.qr_verification_hash,
            COALESCE(ad.award_status, 'OPEN') AS award_status,
            att.file_path AS attachment_url, att.file_type AS attachment_type,
            m.file_path AS image_url,
            d.office_name AS department_name, d.slug AS department_slug,
            d.phone AS department_phone, d.email AS department_email,
            w.name AS woreda_name,
            (SELECT COUNT(*) FROM bid_submissions bs WHERE bs.announcement_content_id = c.id) AS bid_count
     FROM contents c
     ${ctJoin}
     INNER JOIN announcement_details ad ON c.id = ad.content_id
     LEFT JOIN media_assets att ON ad.attachment_media_id = att.id
     LEFT JOIN media_assets m ON c.cover_media_id = m.id
     LEFT JOIN departments d ON c.department_id = d.id
     LEFT JOIN woredas w ON c.woreda_id = w.id
     ${whereSql}
     ORDER BY c.is_featured DESC, COALESCE(ad.bid_closing_at, c.published_at) ASC, c.created_at DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)],
  );

  return rows.map((row) => ({
    ...row,
    is_closed: isTenderClosed(row),
    dual_closing_at: row.bid_closing_at ? formatDualCalendar(row.bid_closing_at) : null,
    dual_opening_at: row.bid_opening_at ? formatDualCalendar(row.bid_opening_at) : null,
    dual_awarded_at: row.awarded_at ? formatDualCalendar(row.awarded_at) : null,
    verification_code: `HZ-VER-ANN-${String(row.id).padStart(4, "0")}`,
  }));
}

async function getPublicTenderBySlug(rawSlugInput, query = {}) {
  const rawKey = String(rawSlugInput || "").trim();
  const lang = resolveLang(query.lang);
  const parsedId = parsePositiveInt(rawKey);
  const ctJoin =
    lang === "am" || lang === "hdy"
      ? `LEFT JOIN content_translations ct ON ct.content_id = c.id AND ct.lang_code = ?`
      : `LEFT JOIN content_translations ct ON 1 = 0`;
  const params = lang === "am" || lang === "hdy" ? [lang] : [];
  if (parsedId) params.push(parsedId);
  else params.push(rawKey, rawKey);

  const [rows] = await pool.execute(
    `SELECT c.id, ${localizedTenderSql(lang)}, c.slug, c.department_id, c.woreda_id,
            c.priority_level, c.is_featured, c.published_at, c.created_at,
            ad.announcement_kind, ad.expires_at, ad.bid_reference, ad.bid_closing_at,
            ad.bid_opening_at, ad.opened_at, ad.estimated_budget, ad.procurement_method,
            ad.awardee_name, ad.awarded_at, ad.award_notes, ad.qr_verification_hash,
            COALESCE(ad.award_status, 'OPEN') AS award_status,
            att.file_path AS attachment_url,
            m.file_path AS image_url,
            d.office_name AS department_name, d.head_name AS department_head,
            d.address AS department_address, d.phone AS department_phone, d.email AS department_email,
            w.name AS woreda_name,
            (SELECT COUNT(*) FROM bid_submissions bs WHERE bs.announcement_content_id = c.id) AS bid_count
     FROM contents c
     ${ctJoin}
     INNER JOIN announcement_details ad ON c.id = ad.content_id
     LEFT JOIN media_assets att ON ad.attachment_media_id = att.id
     LEFT JOIN media_assets m ON c.cover_media_id = m.id
     LEFT JOIN departments d ON c.department_id = d.id
     LEFT JOIN woredas w ON c.woreda_id = w.id
     WHERE c.content_type = 'ANNOUNCEMENT'
       AND c.status = 'PUBLISHED'
       AND ad.announcement_kind = 'PROCUREMENT_BID'
       AND ${parsedId ? "c.id = ?" : "(c.slug = ? OR ad.bid_reference = ?)"}
     LIMIT 1`,
    params,
  );
  if (rows.length === 0) throw new AppError("Procurement tender not found.", 404);
  const tender = rows[0];

  const [clarifications] = await pool.execute(
    `SELECT tc.id, tc.company_name, tc.question_text, tc.answer_text, tc.created_at, tc.answered_at,
            u.full_name AS answered_by_name
     FROM tender_clarifications tc
     LEFT JOIN users u ON tc.answered_by = u.id
     WHERE tc.announcement_content_id = ? AND tc.is_published = TRUE
     ORDER BY tc.created_at DESC LIMIT 30`,
    [tender.id],
  );

  return {
    ...tender,
    is_closed: isTenderClosed(tender),
    dual_closing_at: tender.bid_closing_at ? formatDualCalendar(tender.bid_closing_at) : null,
    dual_opening_at: tender.bid_opening_at ? formatDualCalendar(tender.bid_opening_at) : null,
    verification_code: `HZ-VER-ANN-${String(tender.id).padStart(4, "0")}`,
    clarifications,
  };
}

async function getPublicTenderAwards() {
  const [rows] = await pool.execute(
    `SELECT c.id, c.title, c.slug, ad.bid_reference, ad.procurement_method,
            ad.estimated_budget, ad.awardee_name, ad.awarded_at, ad.award_notes,
            ad.qr_verification_hash, d.office_name AS department_name,
            bs.proposed_amount AS awarded_amount
     FROM contents c
     INNER JOIN announcement_details ad ON c.id = ad.content_id
     LEFT JOIN departments d ON c.department_id = d.id
     LEFT JOIN bid_submissions bs ON bs.announcement_content_id = c.id AND bs.status = 'AWARDED'
     WHERE c.content_type = 'ANNOUNCEMENT'
       AND c.status = 'PUBLISHED'
       AND ad.announcement_kind = 'PROCUREMENT_BID'
       AND ad.award_status = 'AWARDED'
     ORDER BY COALESCE(ad.awarded_at, c.updated_at) DESC
     LIMIT 25`,
  );
  return rows.map((r) => ({
    ...r,
    dual_awarded_at: r.awarded_at ? formatDualCalendar(r.awarded_at) : null,
    verification_code: `HZ-VER-ANN-${String(r.id).padStart(4, "0")}`,
  }));
}

async function submitTenderClarification(tenderIdInput, body) {
  const tenderId = parsePositiveInt(tenderIdInput);
  const { companyName, questionText } = body || {};
  const cleanQ = typeof questionText === "string" ? questionText.trim() : "";
  if (!tenderId || cleanQ.length < 10 || cleanQ.length > 2000) {
    throw new AppError("Tender ID and clarification question (10–2000 chars) are required.", 400);
  }
  const [tRows] = await pool.execute(
    `SELECT c.id FROM contents c INNER JOIN announcement_details ad ON c.id = ad.content_id
     WHERE c.id = ? AND c.status = 'PUBLISHED' AND ad.announcement_kind = 'PROCUREMENT_BID' LIMIT 1`,
    [tenderId],
  );
  if (tRows.length === 0) throw new AppError("Procurement tender not found.", 404);

  const [ins] = await pool.execute(
    `INSERT INTO tender_clarifications (announcement_content_id, company_name, question_text, is_published)
     VALUES (?, ?, ?, FALSE)`,
    [tenderId, companyName ? String(companyName).trim().slice(0, 180) : "Prospective Bidder", cleanQ],
  );
  return { id: ins.insertId, message: "Clarification question submitted to the Procurement Committee." };
}

async function answerTenderClarification(clarificationIdInput, body, user, req) {
  const id = parsePositiveInt(clarificationIdInput);
  const { answerText, isPublished = true } = body || {};
  const cleanA = typeof answerText === "string" ? answerText.trim() : "";
  if (!id || cleanA.length < 5) {
    throw new AppError("Clarification ID and official response are required.", 400);
  }

  const [rows] = await pool.execute(
    `SELECT tc.*, c.department_id FROM tender_clarifications tc
     INNER JOIN contents c ON tc.announcement_content_id = c.id
     WHERE tc.id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Clarification record not found.", 404);
  if (user.role === "DEPARTMENT_OFFICER" && Number(rows[0].department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: clarification belongs to another department.", 403);
  }

  await pool.execute(
    `UPDATE tender_clarifications
     SET answer_text = ?, answered_by = ?, is_published = ?, answered_at = NOW()
     WHERE id = ?`,
    [cleanA, user.id, isPublished ? 1 : 0, id],
  );

  await logAudit({
    userId: user.id,
    action: "Published Tender Clarification / Corrigendum",
    targetType: "PROCUREMENT_CLARIFICATION",
    targetId: id,
    targetTitle: `Clarification #${id}`,
    req,
  });
  return { id, isPublished: Boolean(isPublished) };
}

async function submitBidProposal(body, filesObj = {}) {
  const technicalFile = Array.isArray(filesObj.technicalProposal) ? filesObj.technicalProposal[0] : null;
  const financialFile = Array.isArray(filesObj.financialDocs) ? filesObj.financialDocs[0] : null;

  try {
    const {
      tenderId,
      companyName,
      tinNumber,
      tradeLicenseNo,
      tradeLicenseExpiry,
      taxClearanceRef,
      taxClearanceExpiry,
      vendorCategory,
      contactPerson,
      contactEmail,
      contactPhone,
      faydaFin,
      woredaId,
      proposedAmount,
      bidSecurityRef,
      deliveryTimeline,
      technicalSummary,
    } = body || {};

    const parsedTenderId = parsePositiveInt(tenderId);
    const cleanCompany = typeof companyName === "string" ? companyName.trim() : "";
    const cleanTin = typeof tinNumber === "string" ? tinNumber.trim().toUpperCase() : "";
    const cleanLicense = typeof tradeLicenseNo === "string" ? tradeLicenseNo.trim() : "";
    const cleanTaxRef = typeof taxClearanceRef === "string" ? taxClearanceRef.trim() : "";
    const cleanSecurityRef = typeof bidSecurityRef === "string" ? bidSecurityRef.trim() : "";
    const cleanContact = typeof contactPerson === "string" ? contactPerson.trim() : "";
    const cleanEmail = typeof contactEmail === "string" ? contactEmail.trim().toLowerCase() : "";
    const cleanPhone = typeof contactPhone === "string" ? contactPhone.trim() : "";
    const cleanAmount = typeof proposedAmount === "string" || typeof proposedAmount === "number"
      ? String(proposedAmount).trim()
      : "";
    const cleanSummary = typeof technicalSummary === "string" ? technicalSummary.trim() : "";
    const resolvedVendorCat = ALLOWED_VENDOR_CATEGORIES.has(String(vendorCategory || "").toUpperCase())
      ? String(vendorCategory).toUpperCase()
      : "WORKS_CONSTRUCTION";

    if (
      !parsedTenderId ||
      !cleanCompany ||
      !cleanTin ||
      !cleanLicense ||
      !cleanContact ||
      !cleanPhone ||
      !cleanAmount ||
      cleanSummary.length < 20
    ) {
      throw new AppError(
        "Tender selection, company name, TIN, trade license, contact person, phone, proposed amount, and technical summary (20+ chars) are required.",
        400,
      );
    }

    if (!isValidEmail(cleanEmail)) {
      throw new AppError("Please provide a valid company contact email address.", 400);
    }
    if (!technicalFile) {
      throw new AppError("Please attach your Technical Proposal & Compliance Bundle (PDF or DOCX).", 400);
    }
    if (!financialFile) {
      throw new AppError("Please attach your Sealed Financial Offer (PDF or XLSX).", 400);
    }

    const todayIso = new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString().slice(0, 10);
    let cleanLicenseExpiry = null;
    if (tradeLicenseExpiry) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(tradeLicenseExpiry).trim())) {
        throw new AppError("Trade license expiry must be YYYY-MM-DD.", 400);
      }
      cleanLicenseExpiry = String(tradeLicenseExpiry).trim();
      if (cleanLicenseExpiry < todayIso) {
        throw new AppError("Expired trade license detected. A renewed valid trade license is required.", 400);
      }
    }

    let cleanTaxExpiry = null;
    if (taxClearanceExpiry) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(taxClearanceExpiry).trim())) {
        throw new AppError("Tax clearance expiry must be YYYY-MM-DD.", 400);
      }
      cleanTaxExpiry = String(taxClearanceExpiry).trim();
      if (cleanTaxExpiry < todayIso) {
        throw new AppError("Expired tax clearance certificate cannot be submitted.", 400);
      }
    }

    const numericCleaned = Number(String(cleanAmount).replace(/[^0-9.]/g, ""));
    const numericAmount = Number.isFinite(numericCleaned) && numericCleaned > 0
      ? Number(numericCleaned.toFixed(2))
      : null;

    const { fin: cleanFaydaFin, status: faydaStatus } = normalizeFaydaFin(faydaFin);

    const [tenderRows] = await pool.execute(
      `SELECT c.id, c.title, c.department_id, ad.bid_reference, ad.bid_closing_at, ad.bid_opening_at, ad.expires_at,
              COALESCE(ad.award_status, 'OPEN') AS award_status, d.office_name
       FROM contents c
       INNER JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN departments d ON c.department_id = d.id
       WHERE c.id = ?
         AND c.content_type = 'ANNOUNCEMENT'
         AND c.status = 'PUBLISHED'
         AND ad.announcement_kind = 'PROCUREMENT_BID'
       LIMIT 1`,
      [parsedTenderId],
    );
    if (tenderRows.length === 0) {
      throw new AppError("Selected procurement tender was not found or is not published.", 404);
    }

    const tender = tenderRows[0];
    if (
      !["OPEN", "PUBLISHED"].includes(tender.award_status) ||
      (tender.bid_closing_at && new Date(tender.bid_closing_at).getTime() < Date.now()) ||
      (tender.expires_at && new Date(tender.expires_at).getTime() < Date.now())
    ) {
      throw new AppError("Online bidding for this tender is closed or the server deadline has passed.", 409);
    }

    const [dupRows] = await pool.execute(
      `SELECT reference_code FROM bid_submissions WHERE announcement_content_id = ? AND tin_number = ? LIMIT 1`,
      [parsedTenderId, cleanTin],
    );
    if (dupRows.length > 0) {
      throw new AppError(
        `A bid submission for TIN "${cleanTin}" is already registered on this tender (Tracking Code: ${dupRows[0].reference_code}).`,
        409,
        { existingReferenceCode: dupRows[0].reference_code },
      );
    }

    let resolvedWoredaId = null;
    if (woredaId) {
      const parsedW = parsePositiveInt(woredaId);
      if (parsedW) {
        const [wRows] = await pool.execute(`SELECT id FROM woredas WHERE id = ? LIMIT 1`, [parsedW]);
        if (wRows.length > 0) resolvedWoredaId = parsedW;
      }
    }

    const referenceCode = `HZ-BID-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
    const qrHash = generateVerificationHash(referenceCode, cleanTin, Date.now());
    const phoneLast9 = normalizePhoneLast9(cleanPhone);

    const insertedId = await withTransaction(async (conn) => {
      const [ins] = await conn.execute(
        `INSERT INTO bid_submissions
          (reference_code, announcement_content_id, company_name, tin_number, trade_license_no,
           trade_license_expiry, tax_clearance_ref, tax_clearance_expiry,
           vendor_category, contact_person, contact_email, contact_phone, phone_last9, fayda_fin, fayda_verification_status,
           woreda_id, proposed_amount, proposed_amount_numeric, bid_security_ref, delivery_timeline, technical_summary,
           technical_original_name, technical_stored_name, technical_mime_type, technical_size,
           financial_original_name, financial_stored_name, financial_mime_type, financial_size,
           qr_verification_hash, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')`,
        [
          referenceCode,
          parsedTenderId,
          cleanCompany.slice(0, 200),
          cleanTin.slice(0, 60),
          cleanLicense.slice(0, 80),
          cleanLicenseExpiry,
          cleanTaxRef ? cleanTaxRef.slice(0, 120) : null,
          cleanTaxExpiry,
          resolvedVendorCat,
          cleanContact.slice(0, 150),
          cleanEmail.slice(0, 150),
          cleanPhone.slice(0, 40),
          phoneLast9,
          cleanFaydaFin,
          faydaStatus,
          resolvedWoredaId,
          cleanAmount.slice(0, 100),
          numericAmount,
          cleanSecurityRef ? cleanSecurityRef.slice(0, 120) : null,
          deliveryTimeline ? String(deliveryTimeline).trim().slice(0, 120) : null,
          cleanSummary.slice(0, 4000),
          String(technicalFile.originalname).slice(0, 255),
          technicalFile.filename,
          technicalFile.mimetype,
          technicalFile.size,
          financialFile ? String(financialFile.originalname).slice(0, 255) : null,
          financialFile ? financialFile.filename : null,
          financialFile ? financialFile.mimetype : null,
          financialFile ? financialFile.size : null,
          qrHash,
        ],
      );

      await registerVerificationRecord(conn, {
        verificationCode: referenceCode,
        entityType: "BID_RECEIPT",
        entityId: ins.insertId,
        referenceCode,
        title: `${tender.title} — Sealed Bid Receipt`,
        departmentId: tender.department_id,
        documentHash: qrHash,
        status: "VALID",
        metadata: { tenderId: parsedTenderId, bidReference: tender.bid_reference },
      });

      await queueStatusNotification(conn, {
        referenceCode,
        entityType: "BID_SUBMISSION",
        status: "SUBMITTED",
        phone: cleanPhone,
        email: cleanEmail,
        preferEmailFallback: true,
      });

      return ins.insertId;
    });

    return {
      id: insertedId,
      referenceCode,
      qrVerificationHash: qrHash,
      tenderTitle: tender.title,
      bidReference: tender.bid_reference,
      officeName: tender.office_name || "Hadiya Zone Procurement Committee",
      status: "SUBMITTED",
      dualSubmittedAt: formatDualCalendar(new Date()),
    };
  } catch (error) {
    cleanupUploadedGroup(filesObj);
    if (error?.code === "ER_DUP_ENTRY" || error?.errno === 1062) {
      throw new AppError("A bid from this TIN number has already been logged for this tender.", 409);
    }
    throw error;
  }
}

async function openTenderBids(tenderIdInput, user, req) {
  const tenderId = parsePositiveInt(tenderIdInput);
  if (!tenderId) throw new AppError("Invalid tender ID.", 400);

  const [rows] = await pool.execute(
    `SELECT c.id, c.title, c.department_id, ad.bid_reference, ad.bid_closing_at, ad.bid_opening_at, ad.opened_at, ad.award_status
     FROM contents c
     INNER JOIN announcement_details ad ON c.id = ad.content_id
     WHERE c.id = ? AND c.content_type = 'ANNOUNCEMENT' AND ad.announcement_kind = 'PROCUREMENT_BID'
     LIMIT 1`,
    [tenderId],
  );
  if (rows.length === 0) throw new AppError("Procurement tender not found.", 404);
  const tender = rows[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(tender.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: this tender belongs to another department.", 403);
  }

  const openingGate = tender.bid_opening_at || tender.bid_closing_at;
  if (openingGate && new Date(openingGate).getTime() > Date.now()) {
    throw new AppError(
      `Sealed bids cannot be unsealed prior to official bid opening time (${new Date(openingGate).toISOString()}).`,
      403,
    );
  }

  if (tender.opened_at) {
    return {
      tenderId,
      alreadyOpened: true,
      openedAt: tender.opened_at,
      message: "Sealed financial bids for this tender are already open.",
    };
  }

  await withTransaction(async (conn) => {
    const [locked] = await conn.execute(
      `SELECT opened_at, award_status FROM announcement_details WHERE content_id = ? FOR UPDATE`,
      [tenderId],
    );
    if (locked[0]?.opened_at) return;

    await conn.execute(
      `UPDATE announcement_details
       SET opened_at = UTC_TIMESTAMP(), opened_by = ?, award_status = 'UNDER_EVALUATION'
       WHERE content_id = ?`,
      [user.id, tenderId],
    );
    await conn.execute(
      `UPDATE bid_submissions
       SET opened_at = UTC_TIMESTAMP(),
           status = CASE WHEN status = 'SUBMITTED' THEN 'UNDER_EVALUATION' ELSE status END
       WHERE announcement_content_id = ?`,
      [tenderId],
    );
  });

  await logAudit({
    userId: user.id,
    action: "Formally Opened Sealed Procurement Bids",
    targetType: "PROCUREMENT_TENDER",
    targetId: tenderId,
    targetTitle: tender.bid_reference ? `${tender.bid_reference} - ${tender.title}` : tender.title,
    req,
  });

  return {
    tenderId,
    alreadyOpened: false,
    message: "Sealed bids unsealed and transitioned to UNDER_EVALUATION.",
  };
}

async function getAdminBidSubmissions(query, user) {
  const { tenderId, status } = query;
  const { page, limit, offset } = parsePagination(query, 100, 200);
  const isOfficer = user.role === "DEPARTMENT_OFFICER";
  if (isOfficer && !user.departmentId) {
    return { data: [], clarifications: [], meta: { total: 0, page, limit, totalPages: 1 } };
  }

  let whereSql = ` WHERE 1 = 1`;
  const params = [];
  if (isOfficer) {
    whereSql += ` AND c.department_id = ?`;
    params.push(user.departmentId);
  }

  const parsedTenderId = parsePositiveInt(tenderId);
  if (parsedTenderId) {
    whereSql += ` AND bs.announcement_content_id = ?`;
    params.push(parsedTenderId);
  }

  if (status && status !== "ALL") {
    if (!ALLOWED_BID_SUBMISSION_STATUSES.has(status)) {
      throw new AppError("Invalid bid submission status filter.", 400);
    }
    whereSql += ` AND bs.status = ?`;
    params.push(status);
  }

  const [[{ total }]] = await pool.execute(
    `SELECT COUNT(*) AS total FROM bid_submissions bs INNER JOIN contents c ON bs.announcement_content_id = c.id ${whereSql}`,
    params,
  );

  const [rows] = await pool.execute(
    `SELECT bs.*, c.title AS tender_title, c.department_id,
            ad.bid_reference, ad.estimated_budget, ad.award_status AS tender_award_status,
            ad.bid_closing_at, ad.bid_opening_at, ad.opened_at AS tender_opened_at,
            d.office_name AS department_name, w.name AS woreda_name,
            u.full_name AS evaluator_name
     FROM bid_submissions bs
     INNER JOIN contents c ON bs.announcement_content_id = c.id
     LEFT JOIN announcement_details ad ON c.id = ad.content_id
     LEFT JOIN departments d ON c.department_id = d.id
     LEFT JOIN woredas w ON bs.woreda_id = w.id
     LEFT JOIN users u ON bs.evaluated_by = u.id
     ${whereSql}
     ORDER BY bs.submitted_at DESC
     LIMIT ? OFFSET ?`,
    [...params, String(limit), String(offset)],
  );

  const maskedRows = rows.map((r) => {
    const sealed = isFinancialEnvelopeSealed({
      opened_at: r.tender_opened_at || r.opened_at,
      bid_opening_at: r.bid_opening_at,
      bid_closing_at: r.bid_closing_at,
    });
    return {
      ...r,
      is_financial_sealed: sealed,
      proposed_amount: sealed ? "SEALED_UNTIL_OPENING" : r.proposed_amount,
      proposed_amount_numeric: sealed ? null : r.proposed_amount_numeric,
      dual_closing_at: r.bid_closing_at ? formatDualCalendar(r.bid_closing_at) : null,
      dual_opening_at: r.bid_opening_at ? formatDualCalendar(r.bid_opening_at) : null,
    };
  });

  const clarificationWhere = isOfficer ? "WHERE c.department_id = ?" : "";
  const clarificationParams = isOfficer ? [user.departmentId] : [];
  const [[clarifications], [tenders]] = await Promise.all([
    pool.execute(
      `SELECT tc.*, c.title AS tender_title, ad.bid_reference
       FROM tender_clarifications tc
       INNER JOIN contents c ON tc.announcement_content_id = c.id
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       ${clarificationWhere}
       ORDER BY tc.is_published ASC, tc.created_at DESC
       LIMIT 200`,
      clarificationParams,
    ),
    pool.execute(
      `SELECT c.id, c.title, ad.bid_reference, ad.bid_closing_at, ad.bid_opening_at,
              ad.opened_at, ad.award_status
       FROM contents c
       INNER JOIN announcement_details ad ON c.id = ad.content_id
       WHERE c.content_type = 'ANNOUNCEMENT'
         AND c.status = 'PUBLISHED'
         AND ad.announcement_kind = 'PROCUREMENT_BID'
         ${isOfficer ? "AND c.department_id = ?" : ""}
       ORDER BY COALESCE(ad.bid_closing_at, c.created_at) DESC`,
      clarificationParams,
    ),
  ]);

  return {
    data: maskedRows,
    clarifications,
    tenders: tenders.map((t) => ({
      ...t,
      is_financial_sealed: isFinancialEnvelopeSealed(t),
    })),
    meta: {
      total: Number(total),
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
    },
  };
}

async function updateBidSubmissionStatus(idInput, body, user, req) {
  const id = parsePositiveInt(idInput);
  if (!id) throw new AppError("Invalid bid submission ID.", 400);

  const { status, evaluatorRemarks, syncTenderAward, awardNotes } = body || {};
  if (!ALLOWED_BID_SUBMISSION_STATUSES.has(status)) {
    throw new AppError("Invalid bid evaluation status.", 400);
  }

  const [rows] = await pool.execute(
    `SELECT bs.id, bs.reference_code, bs.announcement_content_id, bs.company_name, bs.status,
            bs.contact_phone, bs.contact_email,
            c.title AS tender_title, c.department_id,
            ad.bid_closing_at, ad.bid_opening_at, ad.opened_at AS tender_opened_at, ad.award_status, ad.qr_verification_hash
     FROM bid_submissions bs
     INNER JOIN contents c ON bs.announcement_content_id = c.id
     INNER JOIN announcement_details ad ON c.id = ad.content_id
     WHERE bs.id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Bid submission not found.", 404);
  const row = rows[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(row.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: this tender belongs to another department.", 403);
  }

  assertValidTransition(BID_SUBMISSION_TRANSITIONS, row.status, status, "bid submission");

  if (["SHORTLISTED", "AWARDED"].includes(status)) {
    const sealed = isFinancialEnvelopeSealed({
      opened_at: row.tender_opened_at,
      bid_opening_at: row.bid_opening_at,
      bid_closing_at: row.bid_closing_at,
    });
    if (sealed) {
      throw new AppError("Financial offers must be formally unsealed via 'Open Bids' before shortlisting or awarding.", 403);
    }
  }

  await withTransaction(async (conn) => {
    const [lockedTender] = await conn.execute(
      `SELECT award_status, awardee_name FROM announcement_details WHERE content_id = ? FOR UPDATE`,
      [row.announcement_content_id],
    );

    if (status === "AWARDED" && lockedTender[0]?.award_status === "AWARDED") {
      throw new AppError(
        `This tender has already been awarded to ${lockedTender[0].awardee_name}.`,
        409,
      );
    }

    await conn.execute(
      `UPDATE bid_submissions
       SET status = ?,
           evaluator_remarks = COALESCE(?, evaluator_remarks),
           evaluated_by = ?
       WHERE id = ?`,
      [
        status,
        evaluatorRemarks !== undefined ? String(evaluatorRemarks || "").trim() || null : null,
        user.id,
        id,
      ],
    );

    if (status === "AWARDED" && syncTenderAward !== false) {
      await conn.execute(
        `UPDATE announcement_details
         SET award_status = 'AWARDED',
             awardee_name = ?,
             awarded_at = NOW(),
             award_notes = COALESCE(?, award_notes)
         WHERE content_id = ?`,
        [
          row.company_name,
          awardNotes ? String(awardNotes).trim().slice(0, 2000) : evaluatorRemarks || null,
          row.announcement_content_id,
        ],
      );

      await conn.execute(
        `UPDATE bid_submissions
         SET status = 'NOT_SELECTED'
         WHERE announcement_content_id = ? AND id <> ? AND status NOT IN ('DISQUALIFIED', 'AWARDED')`,
        [row.announcement_content_id, id],
      );

      await registerVerificationRecord(conn, {
        verificationCode: `HZ-VER-ANN-${String(row.announcement_content_id).padStart(4, "0")}`,
        entityType: "TENDER_AWARD",
        entityId: row.announcement_content_id,
        referenceCode: row.reference_code,
        title: `Award Notice: ${row.tender_title} -> ${row.company_name}`,
        departmentId: row.department_id,
        documentHash: row.qr_verification_hash || generateVerificationHash(row.announcement_content_id, row.company_name, Date.now()),
        status: "VALID",
        metadata: { awardee: row.company_name, winningBidRef: row.reference_code },
      });
    } else if (status === "UNDER_EVALUATION" && syncTenderAward) {
      await conn.execute(
        `UPDATE announcement_details
         SET award_status = 'UNDER_EVALUATION'
         WHERE content_id = ? AND COALESCE(award_status, 'OPEN') IN ('OPEN', 'PUBLISHED', 'CLOSED')`,
        [row.announcement_content_id],
      );
    }

    await queueStatusNotification(conn, {
      referenceCode: row.reference_code,
      entityType: "BID_SUBMISSION",
      status,
      phone: row.contact_phone,
      email: row.contact_email,
      preferEmailFallback: true,
    });
  });

  await logAudit({
    userId: user.id,
    action: `Updated Procurement Bid Submission to ${status}`,
    targetType: "BID_SUBMISSION",
    targetId: id,
    targetTitle: `${row.reference_code} (${row.company_name})`,
    req,
  });

  return { message: `Bid submission ${row.reference_code} updated to ${status}.` };
}

async function getDownloadableBidAttachment(idInput, kindInput, user, req) {
  const id = parsePositiveInt(idInput);
  const kind = String(kindInput || "").toLowerCase();
  if (!id || !["technical", "financial"].includes(kind)) {
    throw new AppError("Invalid bid file download parameters.", 400);
  }

  const [rows] = await pool.execute(
    `SELECT bs.*, c.department_id, ad.bid_closing_at, ad.bid_opening_at, ad.opened_at AS tender_opened_at
     FROM bid_submissions bs
     INNER JOIN contents c ON bs.announcement_content_id = c.id
     INNER JOIN announcement_details ad ON c.id = ad.content_id
     WHERE bs.id = ? LIMIT 1`,
    [id],
  );
  if (rows.length === 0) throw new AppError("Bid submission not found.", 404);
  const bid = rows[0];

  if (user.role === "DEPARTMENT_OFFICER" && Number(bid.department_id) !== Number(user.departmentId)) {
    throw new AppError("Access denied: bid submission belongs to another department.", 403);
  }

  if (kind === "financial") {
    const sealed = isFinancialEnvelopeSealed({
      opened_at: bid.tender_opened_at || bid.opened_at,
      bid_opening_at: bid.bid_opening_at,
      bid_closing_at: bid.bid_closing_at,
    });
    if (sealed) {
      throw new AppError(
        "Sealed-Bid Lock Active: Financial Offer documents are strictly encrypted/locked until tender opening time and formal 'Open Bids' authorization.",
        403,
      );
    }
  }

  const storedName = kind === "technical" ? bid.technical_stored_name : bid.financial_stored_name;
  const originalName = kind === "technical" ? bid.technical_original_name : bid.financial_original_name;

  if (!storedName) throw new AppError(`No ${kind} file attached to this bid.`, 404);

  const resolvedPath = resolvePrivateBidFileSafe(storedName);
  if (!resolvedPath || !fs.existsSync(resolvedPath)) {
    throw new AppError("Stored bid file is missing on server.", 404);
  }

  await logAudit({
    userId: user.id,
    action: `Downloaded Tender ${kind.toUpperCase()} Proposal`,
    targetType: "BID_SUBMISSION",
    targetId: id,
    targetTitle: `${bid.reference_code} (${bid.company_name})`,
    req,
  });

  return {
    resolvedPath,
    downloadName: path.basename(originalName || storedName),
  };
}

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
  getDownloadableBidAttachment,
};
