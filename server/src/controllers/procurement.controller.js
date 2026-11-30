const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { pool, withTransaction } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { resolvePrivateBidFileSafe } = require("../middleware/upload.middleware");
const {
  ALLOWED_AWARD_STATUSES,
  ALLOWED_BID_SUBMISSION_STATUSES,
  ALLOWED_VENDOR_CATEGORIES,
  escapeSqlLike,
  isValidEmail,
  parsePagination,
  parsePositiveInt,
  resolveLang,
  sendServerError,
} = require("../utils/validators");

function cleanupUploadedGroup(filesObj) {
  if (!filesObj || typeof filesObj !== "object") return;
  for (const group of Object.values(filesObj)) {
    if (!Array.isArray(group)) continue;
    for (const file of group) {
      try {
        if (file?.path && fs.existsSync(file.path)) {
          fs.unlinkSync(file.path);
        }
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
  if (row.award_status === "AWARDED" || row.award_status === "CANCELLED") {
    return true;
  }
  const closingAt = row.bid_closing_at || row.expires_at;
  if (!closingAt) return false;
  return new Date(closingAt).getTime() < Date.now();
}

async function getPublicTenders(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { departmentId, awardStatus, includeClosed, q } = req.query;
    const { limit, offset } = parsePagination(req.query, 50, 100);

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
        AND (ad.award_status IS NULL OR ad.award_status IN ('OPEN', 'EVALUATING'))
        AND (ad.bid_closing_at IS NULL OR ad.bid_closing_at >= NOW())
        AND (ad.expires_at IS NULL OR ad.expires_at >= NOW())
      `;
    }

    const parsedDept = parsePositiveInt(departmentId);
    if (parsedDept) {
      whereSql += ` AND c.department_id = ?`;
      params.push(parsedDept);
    }

    if (awardStatus && awardStatus !== "ALL") {
      if (!ALLOWED_AWARD_STATUSES.has(awardStatus)) {
        return res.status(400).json({ success: false, message: "Invalid tender status filter." });
      }
      whereSql += ` AND COALESCE(ad.award_status, 'OPEN') = ?`;
      params.push(awardStatus);
    }

    if (typeof q === "string" && q.trim()) {
      const pattern = `%${escapeSqlLike(q.trim())}%`;
      whereSql += ` AND (c.title LIKE ? OR c.summary LIKE ? OR COALESCE(ad.bid_reference, '') LIKE ? OR COALESCE(ad.procurement_method, '') LIKE ? OR COALESCE(d.office_name, '') LIKE ?)`;
      params.push(pattern, pattern, pattern, pattern, pattern);
    }

    const [rows] = await pool.execute(
      `SELECT c.id, ${localizedTenderSql(lang)}, c.slug, c.department_id, c.woreda_id,
              c.priority_level, c.is_featured, c.published_at, c.created_at,
              ad.announcement_kind, ad.expires_at, ad.bid_reference, ad.bid_closing_at,
              ad.estimated_budget, ad.procurement_method, ad.awardee_name,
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

    const enriched = rows.map((row) => ({
      ...row,
      is_closed: isTenderClosed(row),
    }));

    return res.json({ success: true, data: enriched });
  } catch (error) {
    return sendServerError(res, "Failed to load procurement tenders.", error);
  }
}

async function getPublicTenderBySlug(req, res) {
  try {
    const rawKey = String(req.params.slug || "").trim();
    const lang = resolveLang(req.query.lang);
    const parsedId = parsePositiveInt(rawKey);
    const ctJoin =
      lang === "am" || lang === "hdy"
        ? `LEFT JOIN content_translations ct ON ct.content_id = c.id AND ct.lang_code = ?`
        : `LEFT JOIN content_translations ct ON 1 = 0`;
    const params = lang === "am" || lang === "hdy" ? [lang] : [];
    if (parsedId) {
      params.push(parsedId);
    } else {
      params.push(rawKey, rawKey);
    }

    const [rows] = await pool.execute(
      `SELECT c.id, ${localizedTenderSql(lang)}, c.slug, c.department_id, c.woreda_id,
              c.priority_level, c.is_featured, c.published_at, c.created_at,
              ad.announcement_kind, ad.expires_at, ad.bid_reference, ad.bid_closing_at,
              ad.estimated_budget, ad.procurement_method, ad.awardee_name,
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

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Procurement tender not found." });
    }

    const tender = rows[0];
    return res.json({
      success: true,
      data: {
        ...tender,
        is_closed: isTenderClosed(tender),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load procurement tender details.", error);
  }
}

async function submitBidProposal(req, res) {
  const filesObj = req.files && typeof req.files === "object" ? req.files : {};
  const technicalFile = Array.isArray(filesObj.technicalProposal)
    ? filesObj.technicalProposal[0]
    : null;
  const financialFile = Array.isArray(filesObj.financialDocs)
    ? filesObj.financialDocs[0]
    : null;

  try {
    const {
      tenderId,
      companyName,
      tinNumber,
      tradeLicenseNo,
      vendorCategory,
      contactPerson,
      contactEmail,
      contactPhone,
      woredaId,
      proposedAmount,
      bidSecurityRef,
      deliveryTimeline,
      technicalSummary,
    } = req.body;

    const parsedTenderId = parsePositiveInt(tenderId);
    const cleanCompany = typeof companyName === "string" ? companyName.trim() : "";
    const cleanTin = typeof tinNumber === "string" ? tinNumber.trim().toUpperCase() : "";
    const cleanLicense = typeof tradeLicenseNo === "string" ? tradeLicenseNo.trim() : "";
    const cleanContact = typeof contactPerson === "string" ? contactPerson.trim() : "";
    const cleanEmail = typeof contactEmail === "string" ? contactEmail.trim().toLowerCase() : "";
    const cleanPhone = typeof contactPhone === "string" ? contactPhone.trim() : "";
    const cleanAmount = typeof proposedAmount === "string" ? proposedAmount.trim() : "";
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
      cleanupUploadedGroup(filesObj);
      return res.status(400).json({
        success: false,
        message:
          "Tender selection, company name, TIN, trade license, contact person, phone, proposed amount, and technical summary (20+ chars) are required.",
      });
    }

    if (!isValidEmail(cleanEmail)) {
      cleanupUploadedGroup(filesObj);
      return res.status(400).json({
        success: false,
        message: "Please provide a valid company contact email address.",
      });
    }

    if (!technicalFile) {
      cleanupUploadedGroup(filesObj);
      return res.status(400).json({
        success: false,
        message: "Please attach your Technical Proposal & Compliance Bundle (PDF or DOCX).",
      });
    }

    const [tenderRows] = await pool.execute(
      `SELECT c.id, c.title, c.department_id, ad.bid_reference, ad.bid_closing_at, ad.expires_at,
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
      cleanupUploadedGroup(filesObj);
      return res.status(404).json({
        success: false,
        message: "Selected procurement tender was not found or is not published.",
      });
    }

    const tender = tenderRows[0];
    if (
      (tender.award_status && tender.award_status !== "OPEN") ||
      (tender.bid_closing_at && new Date(tender.bid_closing_at).getTime() < Date.now()) ||
      (tender.expires_at && new Date(tender.expires_at).getTime() < Date.now())
    ) {
      cleanupUploadedGroup(filesObj);
      return res.status(409).json({
        success: false,
        message: "Online bidding for this tender is closed or the submission deadline has passed.",
      });
    }

    const [dupRows] = await pool.execute(
      `SELECT reference_code FROM bid_submissions WHERE announcement_content_id = ? AND tin_number = ? LIMIT 1`,
      [parsedTenderId, cleanTin],
    );
    if (dupRows.length > 0) {
      cleanupUploadedGroup(filesObj);
      return res.status(409).json({
        success: false,
        message: `A bid submission for TIN "${cleanTin}" is already registered on this tender (Tracking Code: ${dupRows[0].reference_code}).`,
        existingReferenceCode: dupRows[0].reference_code,
      });
    }

    let resolvedWoredaId = null;
    if (woredaId) {
      const parsedW = parsePositiveInt(woredaId);
      if (parsedW) {
        const [wRows] = await pool.execute(`SELECT id FROM woredas WHERE id = ? LIMIT 1`, [parsedW]);
        if (wRows.length > 0) resolvedWoredaId = parsedW;
      }
    }

    const referenceCode = `HZ-BID-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
    const qrHash = crypto
      .createHash("sha256")
      .update(`${referenceCode}:${cleanTin}:${Date.now()}`)
      .digest("hex")
      .slice(0, 24)
      .toUpperCase();

    await pool.execute(
      `INSERT INTO bid_submissions
        (reference_code, announcement_content_id, company_name, tin_number, trade_license_no,
         vendor_category, contact_person, contact_email, contact_phone, woreda_id,
         proposed_amount, bid_security_ref, delivery_timeline, technical_summary,
         technical_original_name, technical_stored_name, technical_mime_type, technical_size,
         financial_original_name, financial_stored_name, financial_mime_type, financial_size,
         qr_verification_hash, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SUBMITTED')`,
      [
        referenceCode,
        parsedTenderId,
        cleanCompany.slice(0, 200),
        cleanTin.slice(0, 60),
        cleanLicense.slice(0, 80),
        resolvedVendorCat,
        cleanContact.slice(0, 150),
        cleanEmail.slice(0, 150),
        cleanPhone.slice(0, 40),
        resolvedWoredaId,
        cleanAmount.slice(0, 100),
        bidSecurityRef ? String(bidSecurityRef).trim().slice(0, 120) : null,
        deliveryTimeline ? String(deliveryTimeline).trim().slice(0, 120) : null,
        cleanSummary.slice(0, 5000),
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

    return res.status(201).json({
      success: true,
      message: "Your online tender bid proposal has been sealed and registered.",
      data: {
        referenceCode,
        qrVerificationHash: qrHash,
        bidReference: tender.bid_reference || `TENDER-${tender.id}`,
        tenderTitle: tender.title,
        departmentName: tender.office_name || "Hadiya Zone Procurement Desk",
        companyName: cleanCompany,
        status: "SUBMITTED",
        submittedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    cleanupUploadedGroup(filesObj);
    if (error?.code === "ER_DUP_ENTRY") {
      return res.status(409).json({
        success: false,
        message: "A bid submission with this TIN number has already been submitted for this tender.",
      });
    }
    return sendServerError(res, "Failed to submit online procurement bid.", error);
  }
}

async function getAdminBidSubmissions(req, res) {
  try {
    const { tenderId, status } = req.query;
    const { page, limit, offset } = parsePagination(req.query, 100, 200);
    const isOfficer = req.user.role === "DEPARTMENT_OFFICER";
    if (isOfficer && !req.user.departmentId) {
      return res.json({ success: true, data: [], meta: { total: 0, page, limit, totalPages: 1 } });
    }

    let whereSql = ` WHERE 1 = 1`;
    const params = [];
    if (isOfficer) {
      whereSql += ` AND c.department_id = ?`;
      params.push(req.user.departmentId);
    }

    const parsedTenderId = parsePositiveInt(tenderId);
    if (parsedTenderId) {
      whereSql += ` AND bs.announcement_content_id = ?`;
      params.push(parsedTenderId);
    }

    if (status && status !== "ALL") {
      if (!ALLOWED_BID_SUBMISSION_STATUSES.has(status)) {
        return res.status(400).json({ success: false, message: "Invalid bid submission status filter." });
      }
      whereSql += ` AND bs.status = ?`;
      params.push(status);
    }

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total
       FROM bid_submissions bs
       INNER JOIN contents c ON bs.announcement_content_id = c.id
       ${whereSql}`,
      params,
    );

    const [rows] = await pool.execute(
      `SELECT bs.*, c.title AS tender_title, c.department_id,
              ad.bid_reference, ad.estimated_budget, ad.award_status AS tender_award_status,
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

    return res.json({
      success: true,
      data: rows,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load online bid submissions.", error);
  }
}

async function updateBidSubmissionStatus(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid bid submission ID." });
    }

    const { status, evaluatorRemarks, syncTenderAward } = req.body;
    if (!ALLOWED_BID_SUBMISSION_STATUSES.has(status)) {
      return res.status(400).json({ success: false, message: "Invalid bid evaluation status." });
    }

    const [rows] = await pool.execute(
      `SELECT bs.id, bs.reference_code, bs.announcement_content_id, bs.company_name, c.department_id
       FROM bid_submissions bs
       INNER JOIN contents c ON bs.announcement_content_id = c.id
       WHERE bs.id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Bid submission not found." });
    }

    const row = rows[0];
    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(row.department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: this tender belongs to another department.",
      });
    }

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE bid_submissions
         SET status = ?,
             evaluator_remarks = COALESCE(?, evaluator_remarks),
             evaluated_by = ?
         WHERE id = ?`,
        [
          status,
          evaluatorRemarks !== undefined ? String(evaluatorRemarks || "").trim() || null : null,
          req.user.id,
          id,
        ],
      );

      if (status === "AWARDED" && syncTenderAward !== false) {
        await conn.execute(
          `UPDATE announcement_details
           SET award_status = 'AWARDED', awardee_name = ?
           WHERE content_id = ?`,
          [row.company_name, row.announcement_content_id],
        );
      } else if (status === "UNDER_EVALUATION" && syncTenderAward) {
        await conn.execute(
          `UPDATE announcement_details
           SET award_status = 'EVALUATING'
           WHERE content_id = ? AND COALESCE(award_status, 'OPEN') = 'OPEN'`,
          [row.announcement_content_id],
        );
      }
    });

    await logAudit({
      userId: req.user.id,
      action: `Updated Procurement Bid Submission to ${status}`,
      targetType: "BID_SUBMISSION",
      targetId: id,
      targetTitle: `${row.reference_code} (${row.company_name})`,
      req,
    });

    return res.json({
      success: true,
      message: `Bid submission ${row.reference_code} updated to ${status}.`,
    });
  } catch (error) {
    return sendServerError(res, "Failed to update bid submission evaluation.", error);
  }
}

async function downloadBidAttachment(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    const kind = String(req.params.kind || "").toLowerCase();
    if (!id || !["technical", "financial"].includes(kind)) {
      return res.status(400).json({ success: false, message: "Invalid bid file download parameters." });
    }

    const [rows] = await pool.execute(
      `SELECT bs.*, c.department_id
       FROM bid_submissions bs
       INNER JOIN contents c ON bs.announcement_content_id = c.id
       WHERE bs.id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Bid submission not found." });
    }

    const bid = rows[0];
    if (
      req.user.role === "DEPARTMENT_OFFICER" &&
      Number(bid.department_id) !== Number(req.user.departmentId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access denied: bid submission belongs to another department.",
      });
    }

    const storedName = kind === "technical" ? bid.technical_stored_name : bid.financial_stored_name;
    const originalName = kind === "technical" ? bid.technical_original_name : bid.financial_original_name;

    if (!storedName) {
      return res.status(404).json({ success: false, message: `No ${kind} file attached to this bid.` });
    }

    const resolvedPath = resolvePrivateBidFileSafe(storedName);
    if (!resolvedPath || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ success: false, message: "Stored bid file is missing on server." });
    }

    await logAudit({
      userId: req.user.id,
      action: `Downloaded Tender ${kind.toUpperCase()} Proposal`,
      targetType: "BID_SUBMISSION",
      targetId: id,
      targetTitle: `${bid.reference_code} (${bid.company_name})`,
      req,
    });

    res.setHeader("X-Content-Type-Options", "nosniff");
    return res.download(resolvedPath, path.basename(originalName || storedName));
  } catch (error) {
    return sendServerError(res, "Failed to download tender bid document.", error);
  }
}

module.exports = {
  getPublicTenders,
  getPublicTenderBySlug,
  submitBidProposal,
  getAdminBidSubmissions,
  updateBidSubmissionStatus,
  downloadBidAttachment,
};
