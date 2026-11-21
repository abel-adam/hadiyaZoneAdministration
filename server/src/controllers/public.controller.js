const { pool } = require("../config/db");

/**
 * GET /api/public/home
 * Aggregates portal settings, latest published news, active announcements,
 * upcoming events, featured documents, active offices, and gallery assets.
 */
async function getHomeData(_req, res) {
  try {
    const [[settings]] = await pool.query(
      `SELECT s.*, m.file_path AS logo_url
       FROM portal_settings s
       LEFT JOIN media_assets m ON s.logo_media_id = m.id
       WHERE s.id = 1`,
    );

    const [latestNews] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.published_at,
              cat.category_name AS category, d.office_name AS author, m.file_path AS image,
              (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               INNER JOIN media_assets ma ON cm.media_id = ma.id
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images
       FROM contents c
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'NEWS' AND c.status = 'PUBLISHED'
       ORDER BY c.published_at DESC
       LIMIT 9`,
    );

    const [announcements] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.published_at,
              cat.category_name AS category, d.office_name AS office, ad.expires_at
       FROM contents c
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       WHERE c.content_type = 'ANNOUNCEMENT'
         AND c.status = 'PUBLISHED'
         AND (ad.expires_at IS NULL OR ad.expires_at >= NOW())
       ORDER BY c.published_at DESC
       LIMIT 6`,
    );

    const [events] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, ed.start_at, ed.end_at, ed.venue, ed.location,
              cat.category_name AS category, d.office_name AS organizer, m.file_path AS image
       FROM contents c
       INNER JOIN event_details ed ON c.id = ed.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON ed.organizing_department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'EVENT' AND c.status = 'PUBLISHED'
       ORDER BY ed.start_at DESC
       LIMIT 6`,
    );

    const [documents] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary AS description, c.published_at,
              cat.category_name AS category, d.office_name AS office,
              m.file_path AS fileUrl, m.file_type AS fileType, m.file_size AS fileSize
       FROM contents c
       INNER JOIN document_details dd ON c.id = dd.content_id
       INNER JOIN media_assets m ON dd.file_media_id = m.id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       WHERE c.content_type = 'DOCUMENT' AND c.status = 'PUBLISHED'
       ORDER BY c.published_at DESC
       LIMIT 6`,
    );

    const [offices] = await pool.query(
      `SELECT d.*, m.file_path AS logo_url
       FROM departments d
       LEFT JOIN media_assets m ON d.logo_media_id = m.id
       WHERE d.status = 'ACTIVE'
       ORDER BY d.office_name ASC`,
    );

    const [initiatives] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.published_at,
              cat.category_name AS category, d.office_name AS office, m.file_path AS image,
              id_det.location, id_det.implementation_status, id_det.target_completion,
              id_det.key_metrics, id_det.impact_highlights,
              (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               INNER JOIN media_assets ma ON cm.media_id = ma.id
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images
       FROM contents c
       LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'INITIATIVE' AND c.status = 'PUBLISHED'
       ORDER BY c.published_at DESC
       LIMIT 12`,
    );

    return res.json({
      success: true,
      data: {
        settings,
        latestNews,
        announcements,
        events,
        documents,
        offices,
        initiatives,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load public homepage data.",
      error: error.message,
    });
  }
}

/**
 * GET /api/public/contents
 * Queries published records by content_type ('NEWS', 'ANNOUNCEMENT', 'EVENT', 'SERVICE', 'TOURISM', 'CULTURE', 'DOCUMENT', 'INITIATIVE')
 */
async function getPublicContents(req, res) {
  try {
    const { type, category } = req.query;
    let sql = `
      SELECT c.*, cat.category_name AS category, d.office_name AS office,
             m.file_path AS image,
             sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location,
             td.location AS tourism_location, td.visitor_highlights, td.historical_information,
             id_det.location AS initiative_location, id_det.implementation_status, id_det.target_completion, id_det.key_metrics, id_det.impact_highlights,
             (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
              FROM content_media cm
              INNER JOIN media_assets ma ON cm.media_id = ma.id
              WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images,
             ed.start_at, ed.end_at, ed.venue,
             ad.expires_at,
             doc_m.file_path AS document_url, doc_m.file_type AS document_type, doc_m.file_size AS document_size
      FROM contents c
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN media_assets m ON c.cover_media_id = m.id
      LEFT JOIN service_details sd ON c.id = sd.content_id
      LEFT JOIN tourism_details td ON c.id = td.content_id
      LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
      LEFT JOIN event_details ed ON c.id = ed.content_id
      LEFT JOIN announcement_details ad ON c.id = ad.content_id
      LEFT JOIN document_details dd ON c.id = dd.content_id
      LEFT JOIN media_assets doc_m ON dd.file_media_id = doc_m.id
      WHERE c.status = 'PUBLISHED'
    `;
    const params = [];

    if (type) {
      sql += ` AND c.content_type = ?`;
      params.push(type);
    }
    if (category && category !== "All") {
      sql += ` AND cat.category_name = ?`;
      params.push(category);
    }

    sql += ` ORDER BY c.published_at DESC`;
    const [rows] = await pool.execute(sql, params);

    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load public contents.",
      error: error.message,
    });
  }
}

/**
 * GET /api/public/contents/:slug
 * Retrieves a single published record by slug.
 */
async function getPublicContentBySlug(req, res) {
  try {
    const { slug } = req.params;
    const [rows] = await pool.execute(
      `SELECT c.*, cat.category_name AS category, d.office_name AS office,
              m.file_path AS image,
              sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location,
              td.location AS tourism_location, td.visitor_highlights, td.historical_information,
              id_det.location AS initiative_location, id_det.implementation_status, id_det.target_completion, id_det.key_metrics, id_det.impact_highlights,
              (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               INNER JOIN media_assets ma ON cm.media_id = ma.id
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images,
              ed.start_at, ed.end_at, ed.venue,
              ad.expires_at
       FROM contents c
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       LEFT JOIN service_details sd ON c.id = sd.content_id
       LEFT JOIN tourism_details td ON c.id = td.content_id
       LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
       LEFT JOIN event_details ed ON c.id = ed.content_id
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       WHERE c.slug = ? AND c.status = 'PUBLISHED'
       LIMIT 1`,
      [slug],
    );

    if (rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Published content not found." });
    }

    return res.json({ success: true, data: rows[0] });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Error loading content detail.",
      error: error.message,
    });
  }
}

/**
 * GET /api/public/offices
 */
async function getPublicOffices(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT d.*, m.file_path AS logo_url
       FROM departments d
       LEFT JOIN media_assets m ON d.logo_media_id = m.id
       WHERE d.status = 'ACTIVE'
       ORDER BY d.office_name ASC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load public offices.",
      error: error.message,
    });
  }
}

/**
 * POST /api/public/feedback
 * Stores citizen feedback in MySQL and returns a unique tracking reference code.
 */
async function submitCitizenFeedback(req, res) {
  try {
    const { targetDepartmentId, category, subject, message, citizenContact } =
      req.body;
    if (!subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Subject and message are required.",
      });
    }

    const referenceCode = `HZ-FDB-${Math.floor(1000 + Math.random() * 9000)}`;
    await pool.execute(
      `INSERT INTO feedback (reference_code, target_department_id, category, subject, message, citizen_contact, status)
       VALUES (?, ?, ?, ?, ?, ?, 'NEW')`,
      [
        referenceCode,
        targetDepartmentId || null,
        category || "GENERAL_INQUIRY",
        subject.trim(),
        message.trim(),
        citizenContact && citizenContact.trim()
          ? citizenContact.trim()
          : "Anonymous Citizen",
      ],
    );

    return res.status(201).json({
      success: true,
      referenceCode,
      message:
        "Your inquiry has been submitted for authorized administrative review.",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to submit feedback.",
      error: error.message,
    });
  }
}

module.exports = {
  getHomeData,
  getPublicContents,
  getPublicContentBySlug,
  getPublicOffices,
  submitCitizenFeedback,
};
