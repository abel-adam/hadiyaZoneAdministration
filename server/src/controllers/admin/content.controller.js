const { pool, withTransaction } = require("../../config/db");
const { logAudit } = require("../../utils/auditLogger");
const { makeSlug } = require("../../utils/slugify");
const {
  ALLOWED_ANNOUNCEMENT_KINDS,
  ALLOWED_AWARD_STATUSES,
  ALLOWED_CONTENT_TYPES,
  ALLOWED_INITIATIVE_STATUSES,
  ALLOWED_PRIORITY_LEVELS,
  escapeSqlLike,
  parsePagination,
  parsePositiveInt,
  sendServerError,
} = require("../../utils/validators");

function resolveNullableId(inputValue, currentValue) {
  if (inputValue === undefined) return currentValue;
  if (inputValue === null || inputValue === "") return null;
  return parsePositiveInt(inputValue) ?? currentValue;
}

function toMysqlDatetime(val) {
  if (!val) return null;
  const d = new Date(val);
  if (Number.isNaN(d.getTime())) return String(val).trim() || null;
  return d.toISOString().slice(0, 19).replace("T", " ");
}

async function upsertContentExtension(conn, contentId, contentType, body, fallbackDeptId) {
  const {
    expiresAt,
    attachmentMediaId,
    announcementKind,
    bidReference,
    bidClosingAt,
    estimatedBudget,
    procurementMethod,
    awardeeName,
    awardStatus,
    startAt,
    endAt,
    venue,
    location,
    departmentId,
    responsibleDepartmentId,
    serviceFee,
    processingTime,
    eligibility,
    requiredDocuments,
    procedureSteps,
    serviceLocation,
    contactPhone,
    applicationFormMediaId,
    visitorHighlights,
    highlights,
    historicalInformation,
    visitingInformation,
    latitude,
    longitude,
    cultureType,
    fileMediaId,
    documentReference,
    implementationStatus,
    startDate,
    targetCompletion,
    keyMetrics,
    impactHighlights,
    allocatedBudget,
    disbursedBudget,
    progressPercent,
    contractorOrLead,
    fundingSource,
    summary,
    rawBody,
  } = body;

  if (contentType === "ANNOUNCEMENT") {
    const [currAnn] = await conn.execute(
      `SELECT * FROM announcement_details WHERE content_id = ? LIMIT 1`,
      [contentId],
    );
    const prev = currAnn[0] || {};
    const nextAttachmentId = resolveNullableId(attachmentMediaId, prev.attachment_media_id || null);
    const nextKind =
      announcementKind && ALLOWED_ANNOUNCEMENT_KINDS.has(announcementKind)
        ? announcementKind
        : prev.announcement_kind || "GENERAL_NOTICE";
    const nextAwardStatus =
      awardStatus === null || awardStatus === ""
        ? null
        : awardStatus && ALLOWED_AWARD_STATUSES.has(awardStatus)
          ? awardStatus
          : prev.award_status || null;

    await conn.execute(
      `INSERT INTO announcement_details
        (content_id, announcement_kind, expires_at, attachment_media_id, bid_reference,
         bid_closing_at, estimated_budget, procurement_method, awardee_name, award_status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         announcement_kind = VALUES(announcement_kind),
         expires_at = VALUES(expires_at),
         attachment_media_id = VALUES(attachment_media_id),
         bid_reference = VALUES(bid_reference),
         bid_closing_at = VALUES(bid_closing_at),
         estimated_budget = VALUES(estimated_budget),
         procurement_method = VALUES(procurement_method),
         awardee_name = VALUES(awardee_name),
         award_status = VALUES(award_status)`,
      [
        contentId,
        nextKind,
        expiresAt === undefined ? prev.expires_at || null : toMysqlDatetime(expiresAt),
        nextAttachmentId,
        bidReference !== undefined ? String(bidReference || "").trim() || null : prev.bid_reference || null,
        bidClosingAt !== undefined ? toMysqlDatetime(bidClosingAt) : prev.bid_closing_at || null,
        estimatedBudget !== undefined ? String(estimatedBudget || "").trim() || null : prev.estimated_budget || null,
        procurementMethod !== undefined ? String(procurementMethod || "").trim() || null : prev.procurement_method || null,
        awardeeName !== undefined ? String(awardeeName || "").trim() || null : prev.awardee_name || null,
        nextAwardStatus,
      ],
    );
  } else if (contentType === "EVENT") {
    await conn.execute(
      `INSERT INTO event_details (content_id, start_at, end_at, venue, location, organizing_department_id)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         start_at = VALUES(start_at),
         end_at = VALUES(end_at),
         venue = VALUES(venue),
         location = VALUES(location),
         organizing_department_id = VALUES(organizing_department_id)`,
      [
        contentId,
        startAt || new Date(),
        endAt || null,
        venue || "Hosaena Municipality Grand Hall",
        location || "Hosaena",
        parsePositiveInt(departmentId) || parsePositiveInt(fallbackDeptId) || null,
      ],
    );
  } else if (contentType === "SERVICE") {
    const [currSrv] = await conn.execute(
      `SELECT * FROM service_details WHERE content_id = ? LIMIT 1`,
      [contentId],
    );
    const prev = currSrv[0] || {};
    let resolvedDept =
      parsePositiveInt(responsibleDepartmentId) ||
      parsePositiveInt(departmentId) ||
      parsePositiveInt(prev.responsible_department_id) ||
      parsePositiveInt(fallbackDeptId);
    if (!resolvedDept) {
      const [firstDept] = await conn.execute(
        `SELECT id FROM departments WHERE status = 'ACTIVE' ORDER BY id ASC LIMIT 1`,
      );
      resolvedDept = firstDept[0]?.id || 1;
    }

    const nextFormId = resolveNullableId(
      applicationFormMediaId,
      prev.application_form_media_id || null,
    );

    await conn.execute(
      `INSERT INTO service_details
        (content_id, responsible_department_id, service_fee, processing_time, eligibility,
         required_documents, procedure_steps, service_location, contact_phone, application_form_media_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         responsible_department_id = VALUES(responsible_department_id),
         service_fee = VALUES(service_fee),
         processing_time = VALUES(processing_time),
         eligibility = VALUES(eligibility),
         required_documents = VALUES(required_documents),
         procedure_steps = VALUES(procedure_steps),
         service_location = VALUES(service_location),
         contact_phone = VALUES(contact_phone),
         application_form_media_id = VALUES(application_form_media_id)`,
      [
        contentId,
        resolvedDept,
        serviceFee || prev.service_fee || "Free of Charge",
        processingTime || prev.processing_time || "Same Day",
        eligibility || prev.eligibility || "All eligible residents and businesses in Hadiya Zone.",
        requiredDocuments || prev.required_documents || "Valid Resident ID",
        procedureSteps || prev.procedure_steps || "Step 1: Verify prerequisite documents at service window.",
        serviceLocation || location || prev.service_location || "Main Administration Plaza, Hosaena",
        contactPhone || prev.contact_phone || "+251 46 555 2000",
        nextFormId,
      ],
    );
  } else if (contentType === "TOURISM") {
    const lat =
      latitude !== undefined && latitude !== null && String(latitude).trim() !== ""
        ? Number(latitude)
        : null;
    const lng =
      longitude !== undefined && longitude !== null && String(longitude).trim() !== ""
        ? Number(longitude)
        : null;

    await conn.execute(
      `INSERT INTO tourism_details
        (content_id, location, latitude, longitude, visitor_highlights, historical_information, visiting_information)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         location = VALUES(location),
         latitude = VALUES(latitude),
         longitude = VALUES(longitude),
         visitor_highlights = VALUES(visitor_highlights),
         historical_information = VALUES(historical_information),
         visiting_information = VALUES(visiting_information)`,
      [
        contentId,
        location || "Hadiya Zone",
        Number.isFinite(lat) ? lat : null,
        Number.isFinite(lng) ? lng : null,
        visitorHighlights || highlights || summary || "",
        historicalInformation || rawBody || "",
        visitingInformation || "",
      ],
    );
  } else if (contentType === "CULTURE") {
    const resolvedCultureType = cultureType === "HISTORY" ? "HISTORY" : "CULTURE";
    await conn.execute(
      `INSERT INTO culture_details (content_id, culture_type, location, highlights, historical_information)
       VALUES (?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         culture_type = VALUES(culture_type),
         location = VALUES(location),
         highlights = VALUES(highlights),
         historical_information = VALUES(historical_information)`,
      [
        contentId,
        resolvedCultureType,
        location || "Hadiya Zone",
        visitorHighlights || highlights || summary || "",
        historicalInformation || rawBody || "",
      ],
    );
  } else if (contentType === "DOCUMENT") {
    const [existingDoc] = await conn.execute(
      `SELECT file_media_id FROM document_details WHERE content_id = ? LIMIT 1`,
      [contentId],
    );
    const resolvedFileMediaId =
      parsePositiveInt(fileMediaId) || existingDoc[0]?.file_media_id || null;
    if (resolvedFileMediaId) {
      await conn.execute(
        `INSERT INTO document_details (content_id, file_media_id, document_reference)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           file_media_id = VALUES(file_media_id),
           document_reference = VALUES(document_reference)`,
        [
          contentId,
          resolvedFileMediaId,
          documentReference || `HZ-DOC-${new Date().getFullYear()}`,
        ],
      );
    }
  } else if (contentType === "INITIATIVE") {
    const [currInit] = await conn.execute(
      `SELECT * FROM initiative_details WHERE content_id = ? LIMIT 1`,
      [contentId],
    );
    const prev = currInit[0] || {};
    const safeInitStatus = ALLOWED_INITIATIVE_STATUSES.has(implementationStatus)
      ? implementationStatus
      : prev.implementation_status || "ONGOING";
    const parsedPct =
      progressPercent !== undefined && progressPercent !== null && progressPercent !== ""
        ? Math.min(100, Math.max(0, Math.round(Number(progressPercent) || 0)))
        : prev.progress_percent ?? 0;
    const nextStartDate =
      startDate === undefined
        ? prev.start_date || null
        : startDate === null || startDate === ""
          ? null
          : startDate;

    await conn.execute(
      `INSERT INTO initiative_details
        (content_id, location, implementation_status, start_date, target_completion,
         allocated_budget, disbursed_budget, progress_percent, contractor_or_lead, funding_source,
         key_metrics, impact_highlights)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         location = VALUES(location),
         implementation_status = VALUES(implementation_status),
         start_date = VALUES(start_date),
         target_completion = VALUES(target_completion),
         allocated_budget = VALUES(allocated_budget),
         disbursed_budget = VALUES(disbursed_budget),
         progress_percent = VALUES(progress_percent),
         contractor_or_lead = VALUES(contractor_or_lead),
         funding_source = VALUES(funding_source),
         key_metrics = VALUES(key_metrics),
         impact_highlights = VALUES(impact_highlights)`,
      [
        contentId,
        location !== undefined ? location || "Zone-Wide (Hosaena & 13 Woredas)" : prev.location || "Zone-Wide (Hosaena & 13 Woredas)",
        safeInitStatus,
        nextStartDate,
        targetCompletion !== undefined ? targetCompletion || null : prev.target_completion || "2026/2027 Fiscal Year",
        allocatedBudget !== undefined ? String(allocatedBudget || "").trim() || null : prev.allocated_budget || null,
        disbursedBudget !== undefined ? String(disbursedBudget || "").trim() || null : prev.disbursed_budget || null,
        parsedPct,
        contractorOrLead !== undefined ? String(contractorOrLead || "").trim() || null : prev.contractor_or_lead || null,
        fundingSource !== undefined ? String(fundingSource || "").trim() || null : prev.funding_source || null,
        keyMetrics !== undefined ? keyMetrics : prev.key_metrics || "",
        impactHighlights !== undefined ? impactHighlights : prev.impact_highlights || visitorHighlights || summary || "",
      ],
    );
  }
}

async function upsertTranslations(conn, contentId, translations) {
  if (!translations || typeof translations !== "object") return;
  for (const lang of ["am", "hdy"]) {
    const entry = translations[lang];
    if (!entry || typeof entry !== "object") continue;
    const tTitle = typeof entry.title === "string" ? entry.title.trim() : "";
    const tSummary = typeof entry.summary === "string" ? entry.summary.trim() : "";
    const tBody = typeof entry.body === "string" ? entry.body.trim() : "";

    if (!tTitle && !tSummary && !tBody) {
      await conn.execute(
        `DELETE FROM content_translations WHERE content_id = ? AND lang_code = ?`,
        [contentId, lang],
      );
      continue;
    }

    if (tTitle) {
      await conn.execute(
        `INSERT INTO content_translations (content_id, lang_code, title, summary, body)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           title = VALUES(title),
           summary = VALUES(summary),
           body = VALUES(body)`,
        [contentId, lang, tTitle.slice(0, 255), tSummary || null, tBody || tSummary || null],
      );
    }
  }
}

async function getAdminContents(req, res) {
  try {
    const { type, status, search } = req.query;
    const { page, limit, offset } = parsePagination(req.query, 150, 300);

    let whereSql = ` WHERE 1 = 1`;
    const params = [];

    if (type) {
      if (!ALLOWED_CONTENT_TYPES.has(type)) {
        return res.status(400).json({
          success: false,
          message: "Invalid contentType filter.",
        });
      }
      whereSql += ` AND c.content_type = ?`;
      params.push(type);
    }

    if (status && status !== "MY_SUBMISSIONS") {
      whereSql += ` AND c.status = ?`;
      params.push(status);
    }

    if (search && String(search).trim()) {
      const term = `%${escapeSqlLike(String(search).trim())}%`;
      whereSql += ` AND (c.title LIKE ? ESCAPE '\\\\' OR c.summary LIKE ? ESCAPE '\\\\')`;
      params.push(term, term);
    }

    if (status === "MY_SUBMISSIONS") {
      whereSql += ` AND c.created_by = ?`;
      params.push(req.user.id);
    }

    const [[{ total }]] = await pool.execute(
      `SELECT COUNT(*) AS total FROM contents c ${whereSql}`,
      params,
    );

    const [rows] = await pool.execute(
      `SELECT c.*,
              cat.category_name,
              d.office_name,
              w.name AS woreda_name,
              u.full_name AS author_name,
              m.file_path AS cover_image_url,
              ad.announcement_kind,
              ad.expires_at,
              ad.attachment_media_id,
              ad.bid_reference,
              ad.bid_closing_at,
              ad.estimated_budget,
              ad.procurement_method,
              ad.awardee_name,
              ad.award_status,
              ed.start_at,
              ed.end_at,
              ed.venue,
              ed.location AS event_location,
              dd.file_media_id,
              dd.document_reference,
              doc_m.file_path AS file_url,
              doc_m.file_path AS document_url,
              doc_m.original_file_name AS document_file_name,
              doc_m.file_type AS document_type,
              doc_m.file_size AS document_size,
              sd.service_fee,
              sd.processing_time,
              sd.eligibility,
              sd.required_documents,
              sd.procedure_steps,
              sd.service_location,
              sd.contact_phone,
              sd.application_form_media_id,
              srv_m.file_path AS application_form_url,
              srv_m.original_file_name AS application_form_file_name,
              td.location AS tourism_location,
              td.latitude,
              td.longitude,
              td.visitor_highlights,
              COALESCE(td.historical_information, cd.historical_information) AS historical_information,
              td.visiting_information,
              cd.culture_type,
              cd.location AS culture_location,
              cd.highlights AS culture_highlights,
              id_det.location AS initiative_location,
              id_det.implementation_status,
              id_det.start_date,
              id_det.target_completion,
              id_det.allocated_budget,
              id_det.disbursed_budget,
              id_det.progress_percent,
              id_det.contractor_or_lead,
              id_det.funding_source,
              id_det.key_metrics,
              id_det.impact_highlights,
              COALESCE(td.location, cd.location, ed.location, id_det.location) AS location,
              (SELECT cr.comment FROM content_reviews cr WHERE cr.content_id = c.id ORDER BY cr.reviewed_at DESC LIMIT 1) AS latest_review_comment,
              (SELECT cr.decision FROM content_reviews cr WHERE cr.content_id = c.id ORDER BY cr.reviewed_at DESC LIMIT 1) AS latest_review_decision,
              (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               INNER JOIN media_assets ma ON cm.media_id = ma.id
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images,
              (SELECT GROUP_CONCAT(cm.media_id ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_media_ids
       FROM contents c
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN woredas w ON c.woreda_id = w.id
       INNER JOIN users u ON c.created_by = u.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN event_details ed ON c.id = ed.content_id
       LEFT JOIN document_details dd ON c.id = dd.content_id
       LEFT JOIN media_assets doc_m ON dd.file_media_id = doc_m.id
       LEFT JOIN service_details sd ON c.id = sd.content_id
       LEFT JOIN media_assets srv_m ON sd.application_form_media_id = srv_m.id
       LEFT JOIN tourism_details td ON c.id = td.content_id
       LEFT JOIN culture_details cd ON c.id = cd.content_id
       LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
       ${whereSql}
       ORDER BY c.updated_at DESC
       LIMIT ? OFFSET ?`,
      [...params, String(limit), String(offset)],
    );

    let enriched = rows;
    if (rows.length > 0) {
      const ids = rows.map((r) => r.id);
      const placeholders = ids.map(() => "?").join(",");
      const [transRows] = await pool.execute(
        `SELECT content_id, lang_code, title, summary, body
         FROM content_translations
         WHERE content_id IN (${placeholders})`,
        ids,
      );
      enriched = rows.map((r) => {
        const transMap = {};
        transRows
          .filter((tr) => Number(tr.content_id) === Number(r.id))
          .forEach((tr) => {
            transMap[tr.lang_code] = {
              title: tr.title,
              summary: tr.summary || "",
              body: tr.body || "",
            };
          });
        return { ...r, translations: transMap };
      });
    }

    return res.json({
      success: true,
      data: enriched,
      meta: {
        total: Number(total),
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(Number(total) / limit)),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to fetch content records.", error);
  }
}

function userHasPermission(user, permName) {
  return Array.isArray(user?.permissions) && user.permissions.includes(permName);
}

async function createContent(req, res) {
  try {
    const {
      title,
      slug,
      summary,
      body,
      contentType,
      categoryId,
      departmentId,
      woredaId,
      coverMediaId,
      searchTags,
      priorityLevel,
      isFeatured,
      submitForReview,
      superAdminOverridePublish,
      galleryMediaIds,
      fileMediaId,
      translations,
    } = req.body;

    if (!title || typeof title !== "string" || !title.trim() || !contentType) {
      return res.status(400).json({
        success: false,
        message: "Title and contentType are required.",
      });
    }

    if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contentType provided.",
      });
    }

    const safePriority = priorityLevel || "NORMAL";
    if (!ALLOWED_PRIORITY_LEVELS.has(safePriority)) {
      return res.status(400).json({
        success: false,
        message: "priorityLevel must be NORMAL, HIGH, or URGENT.",
      });
    }

    if (contentType === "DOCUMENT" && !parsePositiveInt(fileMediaId)) {
      return res.status(400).json({
        success: false,
        message: "Please upload an official document file first.",
      });
    }

    const requestedStatus = req.body.status;
    let status = "DRAFT";
    let publishedBy = null;
    let publishedAt = null;

    if (requestedStatus === "PUBLISHED") {
      if (!userHasPermission(req.user, "publish_content")) {
        return res.status(403).json({
          success: false,
          message: "Insufficient permissions: requires [publish_content] to publish directly.",
        });
      }
      status = "PUBLISHED";
      publishedBy = req.user.id;
      publishedAt = new Date();
    } else if (requestedStatus === "PENDING_REVIEW" || Boolean(submitForReview)) {
      if (!userHasPermission(req.user, "submit_content")) {
        return res.status(403).json({
          success: false,
          message: "Insufficient permissions: requires [submit_content] to submit items for review.",
        });
      }
      status = "PENDING_REVIEW";
    }

    let finalSlug = slug ? makeSlug(slug, true) : makeSlug(title, true);

    const insertTx = async (slugToUse) =>
      withTransaction(async (conn) => {
        const [result] = await conn.execute(
          `INSERT INTO contents
            (title, slug, summary, body, content_type, category_id, department_id, woreda_id, cover_media_id,
             search_tags, priority_level, is_featured, status, created_by, published_by, submitted_at, published_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            title.trim(),
            slugToUse,
            (summary || "").trim(),
            (body || summary || "").trim(),
            contentType,
            parsePositiveInt(categoryId) || null,
            parsePositiveInt(departmentId) || req.user.departmentId || null,
            parsePositiveInt(woredaId) || null,
            parsePositiveInt(coverMediaId) || null,
            searchTags || null,
            safePriority,
            isFeatured ? 1 : 0,
            status,
            req.user.id,
            publishedBy,
            status === "PENDING_REVIEW" || status === "PUBLISHED" ? new Date() : null,
            publishedAt,
          ],
        );

        const newId = result.insertId;

        await upsertContentExtension(
          conn,
          newId,
          contentType,
          { ...req.body, rawBody: body },
          req.user.departmentId,
        );

        await upsertTranslations(conn, newId, translations);

        if (Array.isArray(galleryMediaIds) && galleryMediaIds.length > 0) {
          for (let i = 0; i < galleryMediaIds.length; i++) {
            const mediaId = parsePositiveInt(galleryMediaIds[i]);
            if (mediaId) {
              await conn.execute(
                `INSERT INTO content_media (content_id, media_id, usage_type, sort_order)
                 VALUES (?, ?, 'GALLERY', ?)`,
                [newId, mediaId, i],
              );
            }
          }
        }

        return newId;
      });

    let contentId;
    try {
      contentId = await insertTx(finalSlug);
    } catch (dupErr) {
      if (dupErr?.code === "ER_DUP_ENTRY" || dupErr?.errno === 1062) {
        finalSlug = makeSlug(title, true);
        contentId = await insertTx(finalSlug);
      } else {
        throw dupErr;
      }
    }

    await logAudit({
      userId: req.user.id,
      action:
        status === "PUBLISHED"
          ? `OVERRIDE PUBLISH: ${contentType}`
          : status === "PENDING_REVIEW"
            ? `Submitted ${contentType} for Review`
            : `Saved ${contentType} Draft`,
      targetType: contentType,
      targetId: contentId,
      targetTitle: title.trim(),
      req,
    });

    return res.status(201).json({
      success: true,
      data: { id: contentId, slug: finalSlug, status },
    });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY" || error?.errno === 1062) {
      return res.status(409).json({
        success: false,
        message: "A content entry with a conflicting slug already exists.",
      });
    }
    return sendServerError(res, "Failed to create content.", error);
  }
}

async function updateContent(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid content ID." });
    }

    const {
      title,
      summary,
      body,
      contentType,
      categoryId,
      departmentId,
      woredaId,
      coverMediaId,
      searchTags,
      priorityLevel,
      isFeatured,
      submitForReview,
      galleryMediaIds,
      translations,
    } = req.body;

    const [existingRows] = await pool.execute(
      `SELECT * FROM contents WHERE id = ? LIMIT 1`,
      [id],
    );
    if (existingRows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Content record not found." });
    }

    const current = existingRows[0];
    const canPublish = userHasPermission(req.user, "publish_content");

    if (!canPublish) {
      if (Number(current.created_by) !== Number(req.user.id)) {
        return res.status(403).json({
          success: false,
          message: "Access denied: you can only edit your own submissions.",
        });
      }
      if (!["DRAFT", "RETURNED"].includes(current.status)) {
        return res.status(403).json({
          success: false,
          message: `Cannot edit content while status is ${current.status}. Published or pending records require publisher review.`,
        });
      }
    }

    const effectiveType = contentType || current.content_type;
    if (!ALLOWED_CONTENT_TYPES.has(effectiveType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contentType provided.",
      });
    }

    const effectivePriority = priorityLevel || current.priority_level || "NORMAL";
    if (!ALLOWED_PRIORITY_LEVELS.has(effectivePriority)) {
      return res.status(400).json({
        success: false,
        message: "priorityLevel must be NORMAL, HIGH, or URGENT.",
      });
    }

    let nextStatus = current.status;
    let publishedBy = current.published_by;
    let publishedAt = current.published_at;

    if (req.body.status === "PUBLISHED") {
      if (!canPublish) {
        return res.status(403).json({
          success: false,
          message: "Insufficient permissions: requires [publish_content] to publish.",
        });
      }
      nextStatus = "PUBLISHED";
      publishedBy = req.user.id;
      publishedAt = publishedAt || new Date();
    } else if (
      canPublish &&
      req.body.status &&
      ["DRAFT", "PENDING_REVIEW", "RETURNED", "REJECTED", "ARCHIVED"].includes(req.body.status)
    ) {
      nextStatus = req.body.status;
    } else if (req.body.status === "PENDING_REVIEW" || Boolean(submitForReview)) {
      if (!userHasPermission(req.user, "submit_content")) {
        return res.status(403).json({
          success: false,
          message: "Insufficient permissions: requires [submit_content] to submit items for review.",
        });
      }
      nextStatus = "PENDING_REVIEW";
    } else if (!canPublish) {
      nextStatus = current.status === "RETURNED" ? "RETURNED" : "DRAFT";
    }

    const nextCoverMediaId = resolveNullableId(coverMediaId, current.cover_media_id);
    const nextWoredaId =
      woredaId === undefined
        ? current.woreda_id
        : woredaId === null || woredaId === ""
          ? null
          : parsePositiveInt(woredaId);

    await withTransaction(async (conn) => {
      await conn.execute(
        `UPDATE contents
         SET title = ?,
             summary = ?,
             body = ?,
             content_type = ?,
             category_id = ?,
             department_id = ?,
             woreda_id = ?,
             cover_media_id = ?,
             search_tags = ?,
             priority_level = ?,
             is_featured = ?,
             status = ?,
             published_by = ?,
             published_at = ?,
             submitted_at = CASE WHEN ? = 'PENDING_REVIEW' THEN NOW() ELSE submitted_at END
         WHERE id = ?`,
        [
          (typeof title === "string" && title.trim()) || current.title,
          summary !== undefined ? summary : current.summary,
          body !== undefined ? body : current.body,
          effectiveType,
          categoryId !== undefined
            ? parsePositiveInt(categoryId)
            : current.category_id,
          departmentId !== undefined
            ? parsePositiveInt(departmentId)
            : current.department_id,
          nextWoredaId,
          nextCoverMediaId,
          searchTags !== undefined ? searchTags : current.search_tags,
          effectivePriority,
          isFeatured !== undefined ? (isFeatured ? 1 : 0) : current.is_featured,
          nextStatus,
          publishedBy,
          publishedAt,
          nextStatus,
          id,
        ],
      );

      await upsertContentExtension(
        conn,
        id,
        effectiveType,
        {
          ...req.body,
          summary: summary !== undefined ? summary : current.summary,
          rawBody: body !== undefined ? body : current.body,
        },
        current.department_id || req.user.departmentId,
      );

      await upsertTranslations(conn, id, translations);

      if (Array.isArray(galleryMediaIds)) {
        await conn.execute(
          `DELETE FROM content_media WHERE content_id = ? AND usage_type = 'GALLERY'`,
          [id],
        );
        for (let i = 0; i < galleryMediaIds.length; i++) {
          const mediaId = parsePositiveInt(galleryMediaIds[i]);
          if (mediaId) {
            await conn.execute(
              `INSERT INTO content_media (content_id, media_id, usage_type, sort_order)
               VALUES (?, ?, 'GALLERY', ?)`,
              [id, mediaId, i],
            );
          }
        }
      }
    });

    await logAudit({
      userId: req.user.id,
      action:
        nextStatus === "PENDING_REVIEW"
          ? `Resubmitted ${effectiveType}`
          : `Updated ${effectiveType}`,
      targetType: effectiveType,
      targetId: id,
      targetTitle: (typeof title === "string" && title.trim()) || current.title,
      req,
    });

    return res.json({
      success: true,
      message: "Content updated successfully.",
      status: nextStatus,
    });
  } catch (error) {
    return sendServerError(res, "Failed to update content.", error);
  }
}

async function deleteContent(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid content ID." });
    }

    const [rows] = await pool.execute(
      `SELECT id, title, content_type, status, created_by FROM contents WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Content record not found." });
    }

    const existing = rows[0];
    const canPublish = userHasPermission(req.user, "publish_content");
    if (
      !canPublish &&
      (Number(existing.created_by) !== Number(req.user.id) ||
        !["DRAFT", "RETURNED"].includes(existing.status))
    ) {
      return res.status(403).json({
        success: false,
        message: "Authors may only delete their own DRAFT or RETURNED submissions.",
      });
    }

    await pool.execute(`DELETE FROM contents WHERE id = ?`, [id]);

    await logAudit({
      userId: req.user.id,
      action: `Deleted ${existing.content_type}`,
      targetType: existing.content_type,
      targetId: id,
      targetTitle: existing.title,
      req,
    });

    return res.json({ success: true, message: "Content deleted." });
  } catch (error) {
    return sendServerError(res, "Failed to delete content.", error);
  }
}

module.exports = {
  getAdminContents,
  createContent,
  updateContent,
  deleteContent,
};
