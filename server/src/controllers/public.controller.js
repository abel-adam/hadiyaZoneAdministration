const { pool } = require("../config/db");

function getPublicUrlForRow(row) {
  const type = row.content_type || row.type;
  if (type === "SERVICE") return "/services";
  if (type === "TOURISM" || type === "CULTURE") return "/tourism";
  if (type === "DOCUMENT") return "/documents";
  if (type === "INITIATIVE") return "/initiatives";
  if (type === "EVENT") return "/events";
  if (type === "ANNOUNCEMENT") return `/news/${row.slug || row.id}`;
  if (type === "OFFICE") return "/offices";
  return `/news/${row.slug || row.id}`;
}

/**
 * Helper to normalize and alias content rows so frontend components
 * receive both property conventions (e.g. `image` and `image_url`, `body` and `content`).
 */
function normalizeContentRow(row) {
  if (!row) return row;
  const imagePath = row.image || row.image_url || row.cover_image || "";
  return {
    ...row,
    image: imagePath,
    image_url: imagePath,
    content: row.content || row.body || row.summary || "",
    description:
      row.description ||
      row.summary ||
      row.visitor_highlights ||
      row.body ||
      "",
    published_at: row.published_at || row.created_at,
    event_date: row.event_date || row.start_at || row.published_at,
    url: row.url || getPublicUrlForRow(row),
  };
}

/**
 * GET /api/public/home
 * Aggregates settings, initiatives, news, announcements, events, services, documents, offices, gallery.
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
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.body AS content, c.published_at, c.created_at,
              c.content_type,
              cat.category_name AS category, d.office_name AS author, d.office_name AS office,
              m.file_path AS image, m.file_path AS image_url,
              (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               INNER JOIN media_assets ma ON cm.media_id = ma.id
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images
       FROM contents c
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'NEWS' AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 12`,
    );

    const [announcements] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.body AS content, c.published_at, c.created_at,
              c.content_type,
              cat.category_name AS category, d.office_name AS office, ad.expires_at,
              m.file_path AS image, m.file_path AS image_url
       FROM contents c
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'ANNOUNCEMENT'
         AND c.status = 'PUBLISHED'
         AND (ad.expires_at IS NULL OR ad.expires_at >= NOW())
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 10`,
    );

    const [events] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type,
              ed.start_at, ed.start_at AS event_date, ed.end_at, ed.venue, ed.location,
              cat.category_name AS category, d.office_name AS organizer, d.office_name AS office,
              m.file_path AS image, m.file_path AS image_url
       FROM contents c
       LEFT JOIN event_details ed ON c.id = ed.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON COALESCE(ed.organizing_department_id, c.department_id) = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'EVENT' AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(ed.start_at, c.published_at, c.created_at) DESC
       LIMIT 10`,
    );

    const [services] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.summary AS description, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type,
              sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location, sd.contact_phone,
              cat.category_name AS category, d.office_name AS office,
              m.file_path AS image, m.file_path AS image_url
       FROM contents c
       LEFT JOIN service_details sd ON c.id = sd.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON COALESCE(sd.responsible_department_id, c.department_id) = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'SERVICE' AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 12`,
    );

    const [documents] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary AS description, c.summary, c.published_at, c.created_at,
              c.content_type,
              cat.category_name AS category, d.office_name AS office,
              dd.document_reference,
              m.file_path AS fileUrl, m.file_path AS file_url, m.file_path AS file_path,
              m.file_type AS fileType, m.file_type AS file_type, m.file_size AS fileSize, m.file_size AS file_size
       FROM contents c
       LEFT JOIN document_details dd ON c.id = dd.content_id
       LEFT JOIN media_assets m ON dd.file_media_id = m.id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       WHERE c.content_type = 'DOCUMENT' AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 12`,
    );

    const [offices] = await pool.query(
      `SELECT d.*, d.office_name AS name, d.sector_category AS sector, d.address AS location, m.file_path AS logo_url
       FROM departments d
       LEFT JOIN media_assets m ON d.logo_media_id = m.id
       WHERE d.status = 'ACTIVE'
       ORDER BY d.id DESC`,
    );

    const [initiatives] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.summary AS description, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type,
              cat.category_name AS category, d.office_name AS office, m.file_path AS image, m.file_path AS image_url,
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
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 12`,
    );

    const [gallery] = await pool.query(
      `SELECT id, title, alt_text, file_path AS image_url, file_path AS image,
              media_category AS category, created_at
       FROM media_assets
       WHERE file_type IN ('JPG', 'PNG', 'JPEG', 'GIF', 'WEBP')
          OR file_path LIKE '/uploads/images/%'
       ORDER BY id DESC
       LIMIT 12`,
    );

    const [tourism] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.summary AS description, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type, c.content_type AS type,
              COALESCE(td.location, cd.location) AS location,
              COALESCE(td.visitor_highlights, cd.highlights) AS visitor_highlights,
              COALESCE(td.historical_information, cd.historical_information) AS historical_information,
              td.visiting_information,
              cat.category_name AS category, d.office_name AS office,
              m.file_path AS image, m.file_path AS image_url
       FROM contents c
       LEFT JOIN tourism_details td ON c.id = td.content_id
       LEFT JOIN culture_details cd ON c.id = cd.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type IN ('TOURISM', 'CULTURE') AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 12`,
    );

    return res.json({
      success: true,
      data: {
        settings: settings || {},
        news: latestNews.map(normalizeContentRow),
        latestNews: latestNews.map(normalizeContentRow),
        announcements: announcements.map(normalizeContentRow),
        events: events.map(normalizeContentRow),
        services: services.map(normalizeContentRow),
        documents: documents.map(normalizeContentRow),
        offices,
        initiatives: initiatives.map(normalizeContentRow),
        gallery,
        tourism: tourism.map(normalizeContentRow),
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
 * GET /api/public/settings
 */
async function getPortalSettings(_req, res) {
  try {
    const [[settings]] = await pool.query(
      `SELECT s.*, m.file_path AS logo_url
       FROM portal_settings s
       LEFT JOIN media_assets m ON s.logo_media_id = m.id
       WHERE s.id = 1`,
    );
    return res.json({ success: true, data: settings || {} });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/news
 */
async function getNews(req, res) {
  try {
    const { category } = req.query;
    let sql = `
      SELECT c.id, c.title, c.slug, c.summary, c.body, c.body AS content,
             c.published_at, c.created_at, c.content_type,
             cat.category_name AS category, d.office_name AS author, d.office_name AS office,
             m.file_path AS image, m.file_path AS image_url,
             (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
              FROM content_media cm
              INNER JOIN media_assets ma ON cm.media_id = ma.id
              WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images
      FROM contents c
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN media_assets m ON c.cover_media_id = m.id
      WHERE c.content_type = 'NEWS' AND c.status = 'PUBLISHED'
    `;
    const params = [];
    if (category && category !== "All") {
      sql += ` AND cat.category_name = ?`;
      params.push(category);
    }
    sql += ` ORDER BY COALESCE(c.published_at, c.created_at) DESC`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows.map(normalizeContentRow) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/announcements
 */
async function getAnnouncements(_req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type,
              cat.category_name AS category, d.office_name AS office,
              ad.expires_at,
              m.file_path AS image, m.file_path AS image_url
       FROM contents c
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'ANNOUNCEMENT'
         AND c.status = 'PUBLISHED'
         AND (ad.expires_at IS NULL OR ad.expires_at >= NOW())
       ORDER BY COALESCE(c.published_at, c.created_at) DESC`,
    );
    return res.json({ success: true, data: rows.map(normalizeContentRow) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/events
 */
async function getEvents(_req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type,
              ed.start_at, ed.start_at AS event_date, ed.end_at, ed.venue, ed.location,
              cat.category_name AS category, d.office_name AS organizer, d.office_name AS office,
              m.file_path AS image, m.file_path AS image_url
       FROM contents c
       LEFT JOIN event_details ed ON c.id = ed.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON COALESCE(ed.organizing_department_id, c.department_id) = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type = 'EVENT' AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(ed.start_at, c.published_at, c.created_at) DESC`,
    );
    return res.json({ success: true, data: rows.map(normalizeContentRow) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/services
 */
async function getServices(req, res) {
  try {
    const { category } = req.query;
    let sql = `
      SELECT c.id, c.title, c.slug, c.summary, c.summary AS description, c.body, c.body AS content,
             c.published_at, c.created_at, c.content_type,
             sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location, sd.contact_phone,
             cat.category_name AS category, d.office_name AS office, d.office_name AS department,
             m.file_path AS image, m.file_path AS image_url
      FROM contents c
      LEFT JOIN service_details sd ON c.id = sd.content_id
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN departments d ON COALESCE(sd.responsible_department_id, c.department_id) = d.id
      LEFT JOIN media_assets m ON c.cover_media_id = m.id
      WHERE c.content_type = 'SERVICE' AND c.status = 'PUBLISHED'
    `;
    const params = [];
    if (category && category !== "All") {
      sql += ` AND cat.category_name = ?`;
      params.push(category);
    }
    sql += ` ORDER BY COALESCE(c.published_at, c.created_at) DESC`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows.map(normalizeContentRow) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/tourism
 */
async function getTourism(_req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.summary AS description, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type, c.content_type AS type,
              COALESCE(td.location, cd.location) AS location,
              COALESCE(td.visitor_highlights, cd.highlights) AS visitor_highlights,
              COALESCE(td.historical_information, cd.historical_information) AS historical_information,
              td.visiting_information,
              cat.category_name AS category, d.office_name AS office,
              m.file_path AS image, m.file_path AS image_url
       FROM contents c
       LEFT JOIN tourism_details td ON c.id = td.content_id
       LEFT JOIN culture_details cd ON c.id = cd.content_id
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.content_type IN ('TOURISM', 'CULTURE') AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(c.published_at, c.created_at) DESC`,
    );
    return res.json({ success: true, data: rows.map(normalizeContentRow) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/documents
 */
async function getDocuments(req, res) {
  try {
    const { category } = req.query;
    let sql = `
      SELECT c.id, c.title, c.slug, c.summary, c.summary AS description, c.body,
             c.published_at, c.created_at, c.content_type,
             cat.category_name AS category, d.office_name AS office, d.office_name AS department,
             dd.file_media_id, dd.document_reference,
             m.file_path AS file_url, m.file_path AS file_path, m.file_path AS fileUrl,
             m.file_type AS file_type, m.file_type AS fileType,
             m.file_size AS file_size, m.file_size AS fileSize
      FROM contents c
      LEFT JOIN document_details dd ON c.id = dd.content_id
      LEFT JOIN media_assets m ON dd.file_media_id = m.id
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN departments d ON c.department_id = d.id
      WHERE c.content_type = 'DOCUMENT' AND c.status = 'PUBLISHED'
    `;
    const params = [];
    if (category && category !== "All") {
      sql += ` AND cat.category_name = ?`;
      params.push(category);
    }
    sql += ` ORDER BY COALESCE(c.published_at, c.created_at) DESC`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows.map(normalizeContentRow) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/initiatives
 */
async function getInitiatives(_req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.title, c.slug, c.summary, c.summary AS description, c.body, c.body AS content,
              c.published_at, c.created_at, c.content_type,
              cat.category_name AS category, d.office_name AS office, d.office_name AS department,
              id_det.location, id_det.implementation_status, id_det.target_completion,
              id_det.key_metrics, id_det.impact_highlights,
              m.file_path AS image, m.file_path AS image_url,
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
       ORDER BY COALESCE(c.published_at, c.created_at) DESC`,
    );
    return res.json({ success: true, data: rows.map(normalizeContentRow) });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/gallery
 */
async function getGallery(_req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT id, title, alt_text, file_path AS image_url, file_path AS image,
              media_category AS category, created_at
       FROM media_assets
       WHERE file_type IN ('JPG', 'PNG', 'JPEG', 'GIF', 'WEBP')
          OR file_path LIKE '/uploads/images/%'
       ORDER BY id DESC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/search
 */
async function globalSearch(req, res) {
  try {
    const q = req.query.q || req.query.query || "";
    if (!q.trim()) {
      return res.json({ success: true, data: [] });
    }
    const searchTerm = `%${q.trim()}%`;
    const [contentRows] = await pool.execute(
      `SELECT c.id, c.title, c.slug, c.summary, c.body, c.content_type, c.content_type AS type,
              c.published_at, c.created_at,
              cat.category_name AS category, d.office_name AS office,
              m.file_path AS image_url, m.file_path AS image
       FROM contents c
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.status = 'PUBLISHED'
         AND (c.title LIKE ? OR c.summary LIKE ? OR c.body LIKE ? OR c.search_tags LIKE ?)
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 30`,
      [searchTerm, searchTerm, searchTerm, searchTerm],
    );

    const [officeRows] = await pool.execute(
      `SELECT d.id, d.office_name AS title, d.slug, d.description AS summary, d.sector_category AS category,
              'OFFICE' AS content_type, 'OFFICE' AS type, '/offices' AS url, d.created_at
       FROM departments d
       WHERE d.status = 'ACTIVE'
         AND (d.office_name LIKE ? OR d.description LIKE ? OR d.responsibilities LIKE ? OR d.sector_category LIKE ?)
       ORDER BY d.office_name ASC
       LIMIT 10`,
      [searchTerm, searchTerm, searchTerm, searchTerm],
    );

    const results = [
      ...contentRows.map(normalizeContentRow),
      ...officeRows.map(normalizeContentRow),
    ];

    return res.json({ success: true, data: results });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/public/contents
 * Queries published records by content_type
 */
async function getPublicContents(req, res) {
  try {
    const { type, category } = req.query;
    let sql = `
      SELECT c.*, cat.category_name AS category, d.office_name AS office,
             m.file_path AS image, m.file_path AS image_url,
             c.body AS content, c.summary AS description,
             sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location, sd.contact_phone,
             COALESCE(td.location, cd.location) AS tourism_location,
             COALESCE(td.visitor_highlights, cd.highlights) AS visitor_highlights,
             COALESCE(td.historical_information, cd.historical_information) AS historical_information,
             td.visiting_information,
             id_det.location AS initiative_location, id_det.implementation_status, id_det.target_completion, id_det.key_metrics, id_det.impact_highlights,
             COALESCE(td.location, cd.location, ed.location, id_det.location) AS location,
             (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
              FROM content_media cm
              INNER JOIN media_assets ma ON cm.media_id = ma.id
              WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images,
             ed.start_at, ed.start_at AS event_date, ed.end_at, ed.venue,
             ad.expires_at,
             doc_m.file_path AS document_url, doc_m.file_path AS file_url, doc_m.file_path AS fileUrl,
             doc_m.file_type AS document_type, doc_m.file_size AS document_size
      FROM contents c
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN media_assets m ON c.cover_media_id = m.id
      LEFT JOIN service_details sd ON c.id = sd.content_id
      LEFT JOIN tourism_details td ON c.id = td.content_id
      LEFT JOIN culture_details cd ON c.id = cd.content_id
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

    sql += ` ORDER BY COALESCE(c.published_at, c.created_at) DESC`;
    const [rows] = await pool.execute(sql, params);

    return res.json({ success: true, data: rows.map(normalizeContentRow) });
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
 */
async function getPublicContentBySlug(req, res) {
  try {
    const { slug } = req.params;
    const [rows] = await pool.execute(
      `SELECT c.*, cat.category_name AS category, d.office_name AS office, d.office_name AS author,
              m.file_path AS image, m.file_path AS image_url,
              c.body AS content, c.summary AS description,
              sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location, sd.contact_phone,
              COALESCE(td.location, cd.location) AS tourism_location,
              COALESCE(td.visitor_highlights, cd.highlights) AS visitor_highlights,
              COALESCE(td.historical_information, cd.historical_information) AS historical_information,
              td.visiting_information,
              id_det.location AS initiative_location, id_det.implementation_status, id_det.target_completion, id_det.key_metrics, id_det.impact_highlights,
              COALESCE(td.location, cd.location, ed.location, id_det.location) AS location,
              (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               INNER JOIN media_assets ma ON cm.media_id = ma.id
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images,
              ed.start_at, ed.start_at AS event_date, ed.end_at, ed.venue,
              ad.expires_at,
              doc_m.file_path AS document_url, doc_m.file_path AS file_url, doc_m.file_path AS fileUrl,
              doc_m.file_type AS document_type, doc_m.file_size AS document_size
       FROM contents c
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       LEFT JOIN service_details sd ON c.id = sd.content_id
       LEFT JOIN tourism_details td ON c.id = td.content_id
       LEFT JOIN culture_details cd ON c.id = cd.content_id
       LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
       LEFT JOIN event_details ed ON c.id = ed.content_id
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN document_details dd ON c.id = dd.content_id
       LEFT JOIN media_assets doc_m ON dd.file_media_id = doc_m.id
       WHERE (c.slug = ? OR c.id = ?) AND c.status = 'PUBLISHED'
       LIMIT 1`,
      [slug, isNaN(slug) ? 0 : Number(slug)],
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Content not found or not published.",
      });
    }

    return res.json({ success: true, data: normalizeContentRow(rows[0]) });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to load content details.",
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
      `SELECT d.*, d.office_name AS name, d.sector_category AS sector, d.address AS location, m.file_path AS logo_url
       FROM departments d
       LEFT JOIN media_assets m ON d.logo_media_id = m.id
       WHERE d.status = 'ACTIVE'
       ORDER BY d.id DESC`,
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
 * Maps human-readable feedback categories to the MySQL ENUM values.
 */
function normalizeFeedbackCategory(raw) {
  const val = String(raw || "").toUpperCase();
  if (val.includes("SUGGEST")) return "SUGGESTION";
  if (val.includes("COMPLAINT")) return "COMPLAINT";
  if (val.includes("DOCUMENT") || val.includes("OTHER")) return "OTHER";
  return "GENERAL_INQUIRY";
}

/**
 * POST /api/public/feedback
 */
async function submitCitizenFeedback(req, res) {
  try {
    const {
      fullName,
      email,
      phone,
      contact,
      citizenContact,
      subject,
      message,
      category,
      feedbackType,
      department,
      targetDepartmentId,
    } = req.body;

    if (!message || !String(message).trim() || (!subject && !fullName)) {
      return res.status(400).json({
        success: false,
        message: "Subject and message are mandatory fields.",
      });
    }

    let resolvedDepartmentId = targetDepartmentId ? Number(targetDepartmentId) : null;
    if (!resolvedDepartmentId && department && department !== "General Zone Administration") {
      const [deptRows] = await pool.execute(
        `SELECT id FROM departments WHERE office_name LIKE ? LIMIT 1`,
        [`%${department.trim()}%`],
      );
      if (deptRows.length > 0) {
        resolvedDepartmentId = deptRows[0].id;
      }
    }

    const referenceCode = `HZ-FDB-${Date.now().toString().slice(-6)}`;
    const resolvedCategory = normalizeFeedbackCategory(category || feedbackType);
    const resolvedContact =
      [fullName, email, phone, contact, citizenContact]
        .map((v) => (typeof v === "string" ? v.trim() : ""))
        .filter(Boolean)
        .join(" • ") || "Anonymous Citizen";

    const [result] = await pool.execute(
      `INSERT INTO feedback
        (reference_code, target_department_id, category, subject, message, citizen_contact, status)
       VALUES (?, ?, ?, ?, ?, ?, 'NEW')`,
      [
        referenceCode,
        resolvedDepartmentId,
        resolvedCategory,
        (subject || fullName || "Citizen Inquiry").trim(),
        message.trim(),
        resolvedContact.slice(0, 150),
      ],
    );

    return res.status(201).json({
      success: true,
      referenceCode,
      message:
        "Thank you. Your feedback has been registered with the Hadiya Zone Administration.",
      data: {
        id: result.insertId,
        referenceCode,
        trackingCode: referenceCode,
      },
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
  getPortalSettings,
  getNews,
  getAnnouncements,
  getEvents,
  getServices,
  getTourism,
  getDocuments,
  getInitiatives,
  getGallery,
  globalSearch,
  getPublicContents,
  getPublicContentBySlug,
  getPublicOffices,
  submitCitizenFeedback,
};
