const path = require("path");
const bcrypt = require("bcryptjs");
const { pool } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { makeSlug } = require("../utils/slugify");
const { validatePasswordPolicy } = require("../utils/passwordPolicy");

// ============================================================================
// 1. MEDIA LIBRARY CONTROLLERS (`media_assets`)
// ============================================================================
async function getCategories(req, res) {
  try {
    const { type } = req.query;
    let sql = `SELECT * FROM categories WHERE is_active = 1`;
    const params = [];

    if (type) {
      sql += ` AND content_type = ?`;
      params.push(type);
    }

    sql += ` ORDER BY id ASC`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load categories.",
      error: error.message,
    });
  }
}

async function getMediaLibrary(req, res) {
  try {
    const { category, type } = req.query;
    let sql = `
      SELECT m.*, u.full_name AS uploader_name,
             (SELECT COUNT(*) FROM content_media cm WHERE cm.media_id = m.id) +
             (SELECT COUNT(*) FROM contents c WHERE c.cover_media_id = m.id) AS used_in_count
      FROM media_assets m
      INNER JOIN users u ON m.uploaded_by = u.id
      WHERE 1 = 1
    `;
    const params = [];

    if (category && category !== "All") {
      sql += ` AND m.media_category = ?`;
      params.push(category);
    }
    if (type) {
      sql += ` AND m.file_type = ?`;
      params.push(type);
    }

    sql += ` ORDER BY m.created_at DESC`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load media library.",
      error: error.message,
    });
  }
}

async function uploadImageAsset(req, res) {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: "Please select an image file." });
    }

    const { title, altText, mediaCategory } = req.body;
    const fileType =
      path.extname(req.file.originalname).replace(".", "").toUpperCase() ||
      "JPG";
    const filePath = `/uploads/images/${req.file.filename}`;

    const [result] = await pool.execute(
      `INSERT INTO media_assets
        (title, alt_text, media_category, file_name, original_file_name, file_path, file_type, mime_type, file_size, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title || req.file.originalname,
        altText || title || req.file.originalname,
        mediaCategory || "General",
        req.file.filename,
        req.file.originalname,
        filePath,
        fileType,
        req.file.mimetype,
        req.file.size,
        req.user.id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: `Uploaded Image (${fileType})`,
      targetType: "MEDIA",
      targetId: result.insertId,
      targetTitle: title || req.file.originalname,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        title: title || req.file.originalname,
        altText: altText || title || req.file.originalname,
        mediaCategory: mediaCategory || "General",
        filePath,
        fileType,
        fileSize: req.file.size,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Image upload failed.",
      error: error.message,
    });
  }
}

async function uploadDocumentAsset(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Please select a document file (PDF, DOCX, XLSX).",
      });
    }

    const { title, description } = req.body;
    const fileType =
      path.extname(req.file.originalname).replace(".", "").toUpperCase() ||
      "PDF";
    const filePath = `/uploads/documents/${req.file.filename}`;

    // 1. Save physical metadata in `media_assets`
    const [mediaRes] = await pool.execute(
      `INSERT INTO media_assets
        (title, alt_text, media_category, file_name, original_file_name, file_path, file_type, mime_type, file_size, uploaded_by)
       VALUES (?, ?, 'Document', ?, ?, ?, ?, ?, ?, ?)`,
      [
        title || req.file.originalname,
        description || title || req.file.originalname,
        req.file.filename,
        req.file.originalname,
        filePath,
        fileType,
        req.file.mimetype,
        req.file.size,
        req.user.id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: `Uploaded Document Asset (${fileType})`,
      targetType: "MEDIA",
      targetId: mediaRes.insertId,
      targetTitle: title || req.file.originalname,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: mediaRes.insertId,
        mediaId: mediaRes.insertId,
        title: title || req.file.originalname,
        fileName: req.file.originalname,
        originalFileName: req.file.originalname,
        original_file_name: req.file.originalname,
        filePath,
        file_path: filePath,
        fileType,
        file_type: fileType,
        fileSize: req.file.size,
        file_size: req.file.size,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Document upload failed.",
      error: error.message,
    });
  }
}

async function deleteMediaAsset(req, res) {
  try {
    const { id } = req.params;
    await pool.execute(`DELETE FROM media_assets WHERE id = ?`, [id]);
    await logAudit({
      userId: req.user.id,
      action: "Deleted Media Asset",
      targetType: "MEDIA",
      targetId: id,
    });
    return res.json({ success: true, message: "Media asset deleted." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Cannot delete media asset currently in use.",
      error: error.message,
    });
  }
}

// ============================================================================
// 2. UNIFIED CONTENT CRUD & 3-ROLE WORKFLOW (`contents` + extension tables)
// ============================================================================
async function getAdminContents(req, res) {
  try {
    const { type, status, search } = req.query;
    let sql = `
      SELECT c.*,
             cat.category_name,
             d.office_name,
             u.full_name AS author_name,
             m.file_path AS cover_image_url,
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
             td.location AS tourism_location,
             td.visitor_highlights,
             td.historical_information,
             td.visiting_information,
             cd.culture_type,
             cd.location AS culture_location,
             cd.highlights AS culture_highlights,
             (SELECT cr.comment FROM content_reviews cr WHERE cr.content_id = c.id ORDER BY cr.reviewed_at DESC LIMIT 1) AS latest_review_comment,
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
      INNER JOIN users u ON c.created_by = u.id
      LEFT JOIN media_assets m ON c.cover_media_id = m.id
      LEFT JOIN document_details dd ON c.id = dd.content_id
      LEFT JOIN media_assets doc_m ON dd.file_media_id = doc_m.id
      LEFT JOIN service_details sd ON c.id = sd.content_id
      LEFT JOIN tourism_details td ON c.id = td.content_id
      LEFT JOIN culture_details cd ON c.id = cd.content_id
      WHERE 1 = 1
    `;
    const params = [];

    if (type) {
      sql += ` AND c.content_type = ?`;
      params.push(type);
    }
    if (status) {
      sql += ` AND c.status = ?`;
      params.push(status);
    }
    if (search) {
      sql += ` AND (c.title LIKE ? OR c.summary LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`);
    }

    // Editors see their own drafts plus published/submitted records
    if (req.user.role === "EDITOR" && status === "MY_SUBMISSIONS") {
      sql += ` AND c.created_by = ?`;
      params.push(req.user.id);
    }

    sql += ` ORDER BY c.updated_at DESC`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch content records.",
      error: error.message,
    });
  }
}

async function createContent(req, res) {
  try {
    const {
      title,
      slug,
      summary,
      body,
      contentType, // 'NEWS' | 'ANNOUNCEMENT' | 'EVENT' | 'SERVICE' | 'TOURISM' | 'CULTURE' | 'INITIATIVE'
      categoryId,
      departmentId,
      coverMediaId,
      searchTags,
      priorityLevel,
      isFeatured,
      submitForReview,
      superAdminOverridePublish,
      // Extension fields
      expiresAt,
      attachmentMediaId,
      startAt,
      endAt,
      venue,
      location,
      serviceFee,
      processingTime,
      eligibility,
      requiredDocuments,
      procedureSteps,
      visitorHighlights,
      historicalInformation,
      implementationStatus,
      startDate,
      targetCompletion,
      keyMetrics,
      impactHighlights,
      galleryMediaIds, // Optional array of media_assets IDs for multiple images
      fileMediaId,
      documentReference,
      serviceLocation,
      contactPhone,
    } = req.body;

    if (!title || !contentType) {
      return res.status(400).json({
        success: false,
        message: "Title and contentType are required.",
      });
    }

    // Role-based status determination
    const requestedStatus = req.body.status;
    let status = "DRAFT";
    let publishedBy = null;
    let publishedAt = null;

    if (req.user.role === "SUPER_ADMIN" || req.user.role === "APPROVER") {
      if (requestedStatus === "PUBLISHED" || superAdminOverridePublish) {
        status = "PUBLISHED";
        publishedBy = req.user.id;
        publishedAt = new Date();
      } else if (requestedStatus === "PENDING_REVIEW" || submitForReview) {
        status = "PENDING_REVIEW";
      } else {
        status = "DRAFT";
      }
    } else {
      // Strict 3-Role Workflow Enforcement: Editors can NEVER publish directly
      if (requestedStatus === "PENDING_REVIEW" || submitForReview) {
        status = "PENDING_REVIEW";
      } else {
        status = "DRAFT";
      }
    }

    const finalSlug = slug ? makeSlug(slug, true) : makeSlug(title, true);

    const [result] = await pool.execute(
      `INSERT INTO contents
        (title, slug, summary, body, content_type, category_id, department_id, cover_media_id,
         search_tags, priority_level, is_featured, status, created_by, published_by, submitted_at, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        title,
        finalSlug,
        summary || "",
        body || summary || "",
        contentType,
        categoryId || null,
        departmentId || req.user.departmentId || null,
        coverMediaId || null,
        searchTags || null,
        priorityLevel || "NORMAL",
        isFeatured ? 1 : 0,
        status,
        req.user.id,
        publishedBy,
        status === "PENDING_REVIEW" || status === "PUBLISHED"
          ? new Date()
          : null,
        publishedAt,
      ],
    );

    const contentId = result.insertId;

    if (contentType === "ANNOUNCEMENT") {
      await pool.execute(
        `INSERT INTO announcement_details (content_id, expires_at, attachment_media_id)
         VALUES (?, ?, ?)`,
        [contentId, expiresAt || null, attachmentMediaId || null],
      );
    } else if (contentType === "EVENT") {
      await pool.execute(
        `INSERT INTO event_details (content_id, start_at, end_at, venue, location, organizing_department_id)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          contentId,
          startAt || new Date(),
          endAt || null,
          venue || "Hosaena Municipality Grand Hall",
          location || "Hosaena",
          departmentId || req.user.departmentId || null,
        ],
      );
    } else if (contentType === "SERVICE") {
      await pool.execute(
        `INSERT INTO service_details
          (content_id, responsible_department_id, service_fee, processing_time, eligibility, required_documents, procedure_steps, service_location)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          contentId,
          departmentId || req.user.departmentId || 1,
          serviceFee || "Standard Official Fee",
          processingTime || "Same Day",
          eligibility ||
            "All eligible residents and businesses in Hadiya Zone.",
          requiredDocuments || "Valid Resident ID",
          procedureSteps ||
            "Step 1: Verify prerequisite documents at service window.",
          location || "Hosaena Service Center",
        ],
      );
    } else if (contentType === "TOURISM") {
      await pool.execute(
        `INSERT INTO tourism_details (content_id, location, visitor_highlights, historical_information)
         VALUES (?, ?, ?, ?)`,
        [
          contentId,
          location || "Hadiya Zone",
          visitorHighlights || summary || "",
          historicalInformation || body || "",
        ],
      );
    } else if (contentType === "CULTURE") {
      await pool.execute(
        `INSERT INTO culture_details (content_id, culture_type, location, highlights, historical_information)
         VALUES (?, 'CULTURE', ?, ?, ?)`,
        [
          contentId,
          location || "Hadiya Zone",
          visitorHighlights || summary || "",
          historicalInformation || body || "",
        ],
      );
    } else if (contentType === "DOCUMENT") {
      await pool.execute(
        `INSERT INTO document_details (content_id, file_media_id, document_reference)
         VALUES (?, ?, ?)`,
        [
          contentId,
          fileMediaId || null,
          documentReference || `HZ-DOC-${new Date().getFullYear()}`,
        ],
      );
    } else if (contentType === "INITIATIVE") {
      await pool.execute(
        `INSERT INTO initiative_details
          (content_id, location, implementation_status, start_date, target_completion, key_metrics, impact_highlights)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          contentId,
          location || "Zone-Wide (Hosaena & 13 Woredas)",
          implementationStatus || "ONGOING",
          startDate || null,
          targetCompletion || "2026/2027 Fiscal Year",
          keyMetrics || "",
          impactHighlights || visitorHighlights || summary || "",
        ],
      );
    }

    // Save multiple supporting images in `content_media` (for Initiatives, News, Tourism)
    if (Array.isArray(galleryMediaIds) && galleryMediaIds.length > 0) {
      for (let i = 0; i < galleryMediaIds.length; i++) {
        await pool.execute(
          `INSERT INTO content_media (content_id, media_id, usage_type, sort_order)
           VALUES (?, ?, 'GALLERY', ?)`,
          [contentId, galleryMediaIds[i], i],
        );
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
      targetTitle: title,
    });

    return res.status(201).json({
      success: true,
      data: { id: contentId, slug: finalSlug, status },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create content.",
      error: error.message,
    });
  }
}

async function updateContent(req, res) {
  try {
    const { id } = req.params;
    const {
      title,
      summary,
      body,
      categoryId,
      departmentId,
      coverMediaId,
      searchTags,
      priorityLevel,
      isFeatured,
      submitForReview,
      location,
      implementationStatus,
      targetCompletion,
      keyMetrics,
      impactHighlights,
      galleryMediaIds,
      fileMediaId,
      documentReference,
      serviceFee,
      processingTime,
      eligibility,
      requiredDocuments,
      procedureSteps,
      serviceLocation,
      contactPhone,
      visitorHighlights,
      historicalInformation,
      visitingInformation,
    } = req.body;

    const [existingRows] = await pool.execute(
      `SELECT * FROM contents WHERE id = ?`,
      [id],
    );
    if (existingRows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Content record not found." });
    }

    const current = existingRows[0];

    let nextStatus = current.status;
    let publishedBy = current.published_by;
    let publishedAt = current.published_at;

    if (req.user.role === "SUPER_ADMIN" || req.user.role === "APPROVER") {
      if (req.body.status === "PUBLISHED" || req.body.superAdminOverridePublish) {
        nextStatus = "PUBLISHED";
        publishedBy = req.user.id;
        publishedAt = new Date();
      } else if (req.body.status) {
        nextStatus = req.body.status;
      } else if (submitForReview) {
        nextStatus = "PENDING_REVIEW";
      }
    } else {
      // EDITOR role
      if (req.body.status === "PENDING_REVIEW" || submitForReview) {
        nextStatus = "PENDING_REVIEW";
      } else if (req.body.status === "DRAFT") {
        nextStatus = "DRAFT";
      }
    }

    await pool.execute(
      `UPDATE contents
       SET title = ?,
           summary = ?,
           body = ?,
           category_id = ?,
           department_id = ?,
           cover_media_id = COALESCE(?, cover_media_id),
           search_tags = ?,
           priority_level = ?,
           is_featured = ?,
           status = ?,
           published_by = ?,
           published_at = ?,
           submitted_at = CASE WHEN ? = 'PENDING_REVIEW' THEN NOW() ELSE submitted_at END
       WHERE id = ?`,
      [
        title || current.title,
        summary !== undefined ? summary : current.summary,
        body !== undefined ? body : current.body,
        categoryId || current.category_id,
        departmentId || current.department_id,
        coverMediaId || null,
        searchTags !== undefined ? searchTags : current.search_tags,
        priorityLevel || current.priority_level,
        isFeatured !== undefined ? (isFeatured ? 1 : 0) : current.is_featured,
        nextStatus,
        publishedBy,
        publishedAt,
        nextStatus,
        id,
      ],
    );

    if (current.content_type === "DOCUMENT") {
      await pool.execute(
        `INSERT INTO document_details (content_id, file_media_id, document_reference)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE
           file_media_id = VALUES(file_media_id),
           document_reference = VALUES(document_reference)`,
        [
          id,
          fileMediaId !== undefined ? fileMediaId : null,
          documentReference || `HZ-DOC-${new Date().getFullYear()}`,
        ],
      );
    } else if (current.content_type === "SERVICE") {
      await pool.execute(
        `INSERT INTO service_details
          (content_id, responsible_department_id, service_fee, processing_time, eligibility, required_documents, procedure_steps, service_location, contact_phone)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           responsible_department_id = VALUES(responsible_department_id),
           service_fee = VALUES(service_fee),
           processing_time = VALUES(processing_time),
           eligibility = VALUES(eligibility),
           required_documents = VALUES(required_documents),
           procedure_steps = VALUES(procedure_steps),
           service_location = VALUES(service_location),
           contact_phone = VALUES(contact_phone)`,
        [
          id,
          departmentId || req.user.departmentId || 1,
          serviceFee || "Free of Charge",
          processingTime || "Same Day",
          eligibility || "All residents of Hadiya Zone",
          requiredDocuments || "",
          procedureSteps || "",
          serviceLocation || "Main Administration Plaza, Hosaena",
          contactPhone || "+251 46 555 2000",
        ],
      );
    } else if (current.content_type === "TOURISM") {
      await pool.execute(
        `INSERT INTO tourism_details (content_id, location, visitor_highlights, historical_information, visiting_information)
         VALUES (?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           location = VALUES(location),
           visitor_highlights = VALUES(visitor_highlights),
           historical_information = VALUES(historical_information),
           visiting_information = VALUES(visiting_information)`,
        [
          id,
          location || "Hadiya Zone",
          visitorHighlights || summary || "",
          historicalInformation || body || "",
          visitingInformation || "",
        ],
      );
    } else if (current.content_type === "CULTURE") {
      await pool.execute(
        `INSERT INTO culture_details (content_id, culture_type, location, highlights, historical_information)
         VALUES (?, 'CULTURE', ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           location = VALUES(location),
           highlights = VALUES(highlights),
           historical_information = VALUES(historical_information)`,
        [
          id,
          location || "Hadiya Zone",
          visitorHighlights || summary || "",
          historicalInformation || body || "",
        ],
      );
    } else if (current.content_type === "INITIATIVE") {
      await pool.execute(
        `INSERT INTO initiative_details
          (content_id, location, implementation_status, target_completion, key_metrics, impact_highlights)
         VALUES (?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE
           location = VALUES(location),
           implementation_status = VALUES(implementation_status),
           target_completion = VALUES(target_completion),
           key_metrics = VALUES(key_metrics),
           impact_highlights = VALUES(impact_highlights)`,
        [
          id,
          location || "Zone-Wide (Hosaena & 13 Woredas)",
          implementationStatus || "ONGOING",
          targetCompletion || "2026/2027 Fiscal Year",
          keyMetrics || "",
          impactHighlights || summary || current.summary,
        ],
      );
    }

    if (Array.isArray(galleryMediaIds)) {
      await pool.execute(
        `DELETE FROM content_media WHERE content_id = ? AND usage_type = 'GALLERY'`,
        [id],
      );
      for (let i = 0; i < galleryMediaIds.length; i++) {
        await pool.execute(
          `INSERT INTO content_media (content_id, media_id, usage_type, sort_order)
           VALUES (?, ?, 'GALLERY', ?)`,
          [id, galleryMediaIds[i], i],
        );
      }
    }

    await logAudit({
      userId: req.user.id,
      action:
        nextStatus === "PENDING_REVIEW"
          ? `Resubmitted ${current.content_type}`
          : `Updated ${current.content_type}`,
      targetType: current.content_type,
      targetId: id,
      targetTitle: title || current.title,
    });

    return res.json({
      success: true,
      message: "Content updated successfully.",
      status: nextStatus,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update content.",
      error: error.message,
    });
  }
}

async function deleteContent(req, res) {
  try {
    const { id } = req.params;
    const [rows] = await pool.execute(
      `SELECT title, content_type FROM contents WHERE id = ?`,
      [id],
    );
    await pool.execute(`DELETE FROM contents WHERE id = ?`, [id]);

    await logAudit({
      userId: req.user.id,
      action: `Deleted ${rows[0]?.content_type || "CONTENT"}`,
      targetType: rows[0]?.content_type || "CONTENT",
      targetId: id,
      targetTitle: rows[0]?.title || `Record #${id}`,
    });

    return res.json({ success: true, message: "Content deleted." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete content.",
      error: error.message,
    });
  }
}

// ============================================================================
// 3. APPROVER 10-POINT REVIEW & PUBLICATION DECISIONS (`content_reviews`)
// ============================================================================
async function submitReviewDecision(req, res) {
  try {
    const { contentId } = req.params;
    const { decision, comment } = req.body; // 'APPROVED' | 'RETURNED' | 'REJECTED'

    if (!["APPROVED", "RETURNED", "REJECTED"].includes(decision)) {
      return res.status(400).json({
        success: false,
        message: "Decision must be APPROVED, RETURNED, or REJECTED.",
      });
    }

    if (
      (decision === "RETURNED" || decision === "REJECTED") &&
      (!comment || !comment.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: `A mandatory review comment is required when marking content as ${decision}.`,
      });
    }

    const [rows] = await pool.execute(`SELECT * FROM contents WHERE id = ?`, [
      contentId,
    ]);
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Submission not found." });
    }

    const content = rows[0];

    // Accountability rule: An Editor cannot approve their own submission
    if (content.created_by === req.user.id && req.user.role !== "SUPER_ADMIN") {
      return res.status(403).json({
        success: false,
        message: "Accountability Rule: You cannot approve your own submission.",
      });
    }

    const newStatus =
      decision === "APPROVED"
        ? "PUBLISHED"
        : decision === "RETURNED"
          ? "RETURNED"
          : "REJECTED";

    await pool.execute(
      `INSERT INTO content_reviews (content_id, reviewer_id, decision, comment)
       VALUES (?, ?, ?, ?)`,
      [
        content.id,
        req.user.id,
        decision,
        comment || "Verified and approved for publication.",
      ],
    );

    await pool.execute(
      `UPDATE contents
       SET status = ?,
           published_by = CASE WHEN ? = 'PUBLISHED' THEN ? ELSE published_by END,
           published_at = CASE WHEN ? = 'PUBLISHED' THEN NOW() ELSE published_at END
       WHERE id = ?`,
      [newStatus, newStatus, req.user.id, newStatus, content.id],
    );

    await logAudit({
      userId: req.user.id,
      action: `Review Decision: ${decision} (${newStatus})`,
      targetType: content.content_type,
      targetId: content.id,
      targetTitle: content.title,
      details: { comment },
    });

    return res.json({
      success: true,
      message: `Content marked as ${newStatus}.`,
      status: newStatus,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Review decision failed.",
      error: error.message,
    });
  }
}

// ============================================================================
// 4. GOVERNMENT SECTOR OFFICES (`departments`)
// ============================================================================
async function getOffices(req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT d.*, m.file_path AS logo_url
       FROM departments d
       LEFT JOIN media_assets m ON d.logo_media_id = m.id
       ORDER BY d.office_name ASC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load offices.",
      error: error.message,
    });
  }
}

async function createOffice(req, res) {
  try {
    const {
      officeName,
      sectorCategory,
      headName,
      description,
      responsibilities,
      address,
      phone,
      email,
      logoMediaId,
    } = req.body;

    if (!officeName) {
      return res
        .status(400)
        .json({ success: false, message: "Office name is required." });
    }

    const [result] = await pool.execute(
      `INSERT INTO departments
        (office_name, slug, sector_category, head_name, description, responsibilities, address, phone, email, logo_media_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`,
      [
        officeName,
        makeSlug(officeName, false),
        sectorCategory || "Economic Sector",
        headName || "Assigned Department Head",
        description || "",
        Array.isArray(responsibilities)
          ? responsibilities.join("\n")
          : responsibilities || "",
        address || "Main Administration Plaza, Hosaena",
        phone || "+251 46 555 2000",
        email || "info@hadiyazone.gov.et",
        logoMediaId || null,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: "Created Government Office",
      targetType: "DEPARTMENT",
      targetId: result.insertId,
      targetTitle: officeName,
    });

    return res
      .status(201)
      .json({ success: true, id: result.insertId, officeName });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create office.",
      error: error.message,
    });
  }
}

async function updateOffice(req, res) {
  try {
    const { id } = req.params;
    const {
      officeName,
      sectorCategory,
      headName,
      description,
      responsibilities,
      address,
      phone,
      email,
      logoMediaId,
      status,
    } = req.body;

    await pool.execute(
      `UPDATE departments
       SET office_name = ?,
           sector_category = ?,
           head_name = ?,
           description = ?,
           responsibilities = ?,
           address = ?,
           phone = ?,
           email = ?,
           logo_media_id = COALESCE(?, logo_media_id),
           status = ?
       WHERE id = ?`,
      [
        officeName,
        sectorCategory || "Economic Sector",
        headName || "Assigned Department Head",
        description || "",
        Array.isArray(responsibilities)
          ? responsibilities.join("\n")
          : responsibilities || "",
        address || "",
        phone || "",
        email || "",
        logoMediaId || null,
        status || "ACTIVE",
        id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: "Updated Government Office",
      targetType: "DEPARTMENT",
      targetId: id,
      targetTitle: officeName,
    });

    return res.json({ success: true, message: "Office updated successfully." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update office.",
      error: error.message,
    });
  }
}

async function deleteOffice(req, res) {
  try {
    const { id } = req.params;
    await pool.execute(`DELETE FROM departments WHERE id = ?`, [id]);
    await logAudit({
      userId: req.user.id,
      action: "Deleted Government Office",
      targetType: "DEPARTMENT",
      targetId: id,
    });
    return res.json({ success: true, message: "Office deleted." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to delete office.",
      error: error.message,
    });
  }
}

// ============================================================================
// 5. SUPER ADMIN USER MANAGEMENT (`users`)
// ============================================================================
async function getUsers(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT u.id, u.full_name, u.username, u.email, u.status, u.department_id,
              u.last_login_at, u.created_at, r.role_name, d.office_name
       FROM users u
       INNER JOIN roles r ON u.role_id = r.id
       LEFT JOIN departments d ON u.department_id = d.id
       ORDER BY u.created_at DESC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load users.",
      error: error.message,
    });
  }
}

async function createUser(req, res) {
  try {
    const {
      fullName,
      username,
      email,
      password,
      roleName,
      departmentId,
      status,
    } = req.body;
    if (!fullName || !email || !password || !roleName) {
      return res.status(400).json({
        success: false,
        message: "Full name, email, password, and roleName are required.",
      });
    }

    const policyCheck = validatePasswordPolicy(password);
    if (!policyCheck.isValid) {
      return res.status(400).json({
        success: false,
        message: policyCheck.message,
      });
    }

    const [roleRows] = await pool.execute(
      `SELECT id FROM roles WHERE role_name = ?`,
      [roleName],
    );
    if (roleRows.length === 0) {
      return res
        .status(400)
        .json({ success: false, message: "Invalid role selected." });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const cleanUsername =
      username ||
      `${fullName.toLowerCase().split(" ")[0]}.${roleName.toLowerCase().replace("_", "")}`;

    const [result] = await pool.execute(
      `INSERT INTO users (full_name, username, email, password_hash, role_id, department_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        fullName,
        cleanUsername,
        email,
        passwordHash,
        roleRows[0].id,
        departmentId || null,
        status || "ACTIVE",
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: `Created ${roleName} Account`,
      targetType: "USER",
      targetId: result.insertId,
      targetTitle: `${fullName} (${email})`,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        fullName,
        username: cleanUsername,
        email,
        roleName,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to create user.",
      error: error.message,
    });
  }
}

async function updateUser(req, res) {
  try {
    const { id } = req.params;
    const { fullName, username, email, password, roleName, departmentId, status } =
      req.body;

    let roleId = null;
    if (roleName) {
      const [roleRows] = await pool.execute(
        `SELECT id FROM roles WHERE role_name = ?`,
        [roleName],
      );
      if (roleRows.length > 0) roleId = roleRows[0].id;
    }

    let passwordHash = null;
    if (password && typeof password === "string" && password.trim()) {
      const policyCheck = validatePasswordPolicy(password);
      if (!policyCheck.isValid) {
        return res.status(400).json({
          success: false,
          message: policyCheck.message,
        });
      }
      passwordHash = await bcrypt.hash(password, 10);
    }

    await pool.execute(
      `UPDATE users
       SET full_name = COALESCE(?, full_name),
           username = COALESCE(?, username),
           email = COALESCE(?, email),
           password_hash = COALESCE(?, password_hash),
           role_id = COALESCE(?, role_id),
           department_id = COALESCE(?, department_id),
           status = COALESCE(?, status)
       WHERE id = ?`,
      [
        fullName || null,
        username || null,
        email || null,
        passwordHash,
        roleId,
        departmentId || null,
        status || null,
        id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: `Updated Administrator Account (${status || "MODIFIED"})${passwordHash ? " [Password Reset]" : ""}`,
      targetType: "USER",
      targetId: id,
      targetTitle: fullName || email || `User #${id}`,
    });

    return res.json({ success: true, message: "User account updated." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update user.",
      error: error.message,
    });
  }
}

// ============================================================================
// 6. CITIZEN FEEDBACK, AUDIT LOGS & SIMPLIFIED PORTAL SETTINGS
// ============================================================================
async function getFeedbackList(req, res) {
  try {
    const { status } = req.query;
    let sql = `
      SELECT f.*, d.office_name
      FROM feedback f
      LEFT JOIN departments d ON f.target_department_id = d.id
      WHERE 1 = 1
    `;
    const params = [];
    if (status && status !== "All") {
      sql += ` AND f.status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY f.created_at DESC`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load feedback.",
      error: error.message,
    });
  }
}

async function updateFeedbackStatus(req, res) {
  try {
    const { id } = req.params;
    const { status } = req.body;
    await pool.execute(`UPDATE feedback SET status = ? WHERE id = ?`, [
      status,
      id,
    ]);
    await logAudit({
      userId: req.user.id,
      action: `Updated Feedback Status to ${status}`,
      targetType: "FEEDBACK",
      targetId: id,
    });
    return res.json({ success: true, message: "Feedback status updated." });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update feedback.",
      error: error.message,
    });
  }
}

async function getAuditLogs(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT a.*, u.full_name AS actor_name, r.role_name AS actor_role
       FROM audit_logs a
       LEFT JOIN users u ON a.user_id = u.id
       LEFT JOIN roles r ON u.role_id = r.id
       ORDER BY a.created_at DESC
       LIMIT 100`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load audit logs.",
      error: error.message,
    });
  }
}

async function getPortalSettings(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT s.*, m.file_path AS logo_url, m.original_file_name AS logo_file_name
       FROM portal_settings s
       LEFT JOIN media_assets m ON s.logo_media_id = m.id
       WHERE s.id = 1`,
    );
    return res.json({ success: true, data: rows[0] || null });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load settings.",
      error: error.message,
    });
  }
}

async function updatePortalSettings(req, res) {
  try {
    const {
      portalName,
      portalDescription,
      logoMediaId,
      contactEmail,
      contactPhone,
      secondaryPhone,
      contactAddress,
    } = req.body;

    await pool.execute(
      `UPDATE portal_settings
       SET portal_name = ?,
           portal_description = ?,
           logo_media_id = COALESCE(?, logo_media_id),
           contact_email = ?,
           contact_phone = ?,
           secondary_phone = ?,
           contact_address = ?,
           updated_by = ?
       WHERE id = 1`,
      [
        portalName,
        portalDescription,
        logoMediaId || null,
        contactEmail,
        contactPhone,
        secondaryPhone || null,
        contactAddress,
        req.user.id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: "Updated Portal Settings (Name, Logo, Contacts & Description)",
      targetType: "SETTINGS",
      targetId: 1,
      targetTitle: portalName,
    });

    return res.json({
      success: true,
      message: "Portal settings saved successfully.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to update settings.",
      error: error.message,
    });
  }
}

module.exports = {
  getCategories,
  getMediaLibrary,
  uploadImageAsset,
  uploadDocumentAsset,
  deleteMediaAsset,
  getAdminContents,
  createContent,
  updateContent,
  deleteContent,
  submitReviewDecision,
  getOffices,
  createOffice,
  updateOffice,
  deleteOffice,
  getUsers,
  createUser,
  updateUser,
  getFeedbackList,
  updateFeedbackStatus,
  getAuditLogs,
  getPortalSettings,
  updatePortalSettings,
};
