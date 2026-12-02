const crypto = require("crypto");
const { pool } = require("../config/db");
const { formatDualCalendar } = require("../utils/ethiopianCalendar");
const { normalizeFaydaFin } = require("../middleware/validate.middleware");
const {
  escapeSqlLike,
  isValidEmail,
  normalizePhoneLast9,
  parsePagination,
  parsePositiveInt,
  resolveLang,
  sendServerError,
} = require("../utils/validators");
const { queueStatusNotification } = require("../services/notification.service");

function getPublicUrlForRow(row) {
  const type = row.content_type || row.type;
  if (type === "SERVICE") return "/services";
  if (type === "TOURISM" || type === "CULTURE") return "/tourism";
  if (type === "DOCUMENT") return "/documents";
  if (type === "INITIATIVE") return "/initiatives";
  if (type === "EVENT") return `/news/${row.slug || row.id}`;
  if (type === "ANNOUNCEMENT") return `/news/${row.slug || row.id}`;
  if (type === "OFFICE") return `/offices/${row.slug || row.id}`;
  if (type === "WOREDA") return `/woredas`;
  return `/news/${row.slug || row.id}`;
}

function normalizeContentRow(row) {
  if (!row) return row;
  const imagePath = row.image || row.image_url || row.cover_image || "";
  const pubDate = row.published_at || row.created_at;
  const cType = row.content_type || row.type;
  let verificationCode = row.verification_code || null;
  if (!verificationCode && cType === "DOCUMENT" && row.id) {
    verificationCode = `HZ-VER-DOC-${String(row.id).padStart(4, "0")}`;
  } else if (!verificationCode && cType === "ANNOUNCEMENT" && row.id) {
    verificationCode = `HZ-VER-ANN-${String(row.id).padStart(4, "0")}`;
  }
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
    published_at: pubDate,
    dual_published_at: pubDate ? formatDualCalendar(pubDate) : null,
    event_date: row.event_date || row.start_at || row.published_at,
    dual_event_date: row.event_date || row.start_at ? formatDualCalendar(row.event_date || row.start_at) : null,
    verification_code: verificationCode,
    url: row.url || getPublicUrlForRow(row),
  };
}

const PORTAL_SETTINGS_SQL = `
  SELECT s.id, s.portal_name, s.portal_description,
         s.chief_admin_name, s.chief_admin_message,
         s.logo_media_id, s.hero_media_id, s.chief_admin_photo_media_id,
         s.contact_email, s.contact_phone, s.secondary_phone, s.contact_address,
         s.facebook_url, s.x_url, s.youtube_url, s.telegram_url,
         m.file_path AS logo_url,
         hm.file_path AS hero_image,
         cm.file_path AS chief_admin_photo
  FROM portal_settings s
  LEFT JOIN media_assets m ON s.logo_media_id = m.id
  LEFT JOIN media_assets hm ON s.hero_media_id = hm.id
  LEFT JOIN media_assets cm ON s.chief_admin_photo_media_id = cm.id
  WHERE s.id = 1
`;

const PORTAL_HERO_IMAGES_SQL = `
  SELECT phi.id, phi.media_id, phi.sort_order, m.file_path, m.title
  FROM portal_hero_images phi
  INNER JOIN media_assets m ON phi.media_id = m.id
  ORDER BY phi.sort_order ASC, phi.id ASC
`;

const PUBLIC_GALLERY_SQL = `
  SELECT m.id, m.title, m.alt_text, m.file_path AS image_url, m.file_path AS image,
         m.media_category AS category, m.created_at
  FROM media_assets m
  WHERE m.is_public_gallery = 1
    AND (
      m.file_type IN ('JPG', 'PNG', 'JPEG', 'GIF', 'WEBP')
      OR m.file_path LIKE '/uploads/images/%'
    )
  ORDER BY m.id DESC
`;

function appendLangAndWoredaClause({ lang, woredaId, params }) {
  const ctJoin =
    lang === "am" || lang === "hdy"
      ? ` LEFT JOIN content_translations ct ON ct.content_id = c.id AND ct.lang_code = ? `
      : ` LEFT JOIN content_translations ct ON 1 = 0 `;
  if (lang === "am" || lang === "hdy") params.unshift(lang);

  let wClause = "";
  const parsedW = parsePositiveInt(woredaId);
  if (parsedW) {
    wClause = ` AND c.woreda_id = ?`;
    params.push(parsedW);
  }
  return { ctJoin, wClause };
}

function localizedCols() {
  return `COALESCE(NULLIF(ct.title, ''), c.title) AS title,
          COALESCE(NULLIF(ct.summary, ''), c.summary) AS summary,
          COALESCE(NULLIF(ct.body, ''), c.body) AS body,
          COALESCE(NULLIF(ct.body, ''), c.body) AS content`;
}

async function queryNews(category, limit = 50, offset = 0, lang = "en", woredaId = null) {
  const params = [];
  if (category && category !== "All") params.push(category);
  const { ctJoin, wClause } = appendLangAndWoredaClause({ lang, woredaId, params });
  params.push(String(limit), String(offset));

  const sql = `
    SELECT c.id, ${localizedCols()}, c.slug,
           c.published_at, c.created_at, c.content_type, c.woreda_id,
           w.name AS woreda_name,
           cat.category_name AS category, d.office_name AS author, d.office_name AS office,
           m.file_path AS image, m.file_path AS image_url,
           (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
            FROM content_media cm
            INNER JOIN media_assets ma ON cm.media_id = ma.id
            WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images
    FROM contents c
    ${ctJoin}
    LEFT JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN departments d ON c.department_id = d.id
    LEFT JOIN woredas w ON c.woreda_id = w.id
    LEFT JOIN media_assets m ON c.cover_media_id = m.id
    WHERE c.content_type = 'NEWS' AND c.status = 'PUBLISHED'
      ${category && category !== "All" ? "AND cat.category_name = ?" : ""}
      ${wClause}
    ORDER BY COALESCE(c.published_at, c.created_at) DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await pool.execute(sql, params);
  return rows.map(normalizeContentRow);
}

async function queryAnnouncements(limit = 50, offset = 0, lang = "en", kind = null, woredaId = null) {
  const params = [];
  if (kind && kind !== "ALL") params.push(kind);
  const { ctJoin, wClause } = appendLangAndWoredaClause({ lang, woredaId, params });
  params.push(String(limit), String(offset));

  const sql = `
    SELECT c.id, ${localizedCols()}, c.slug,
           c.published_at, c.created_at, c.content_type, c.priority_level, c.woreda_id,
           w.name AS woreda_name,
           cat.category_name AS category, d.office_name AS office,
           ad.announcement_kind, ad.expires_at, ad.bid_reference, ad.bid_closing_at,
           ad.estimated_budget, ad.procurement_method, ad.awardee_name, ad.award_status,
           att.file_path AS attachment_url,
           m.file_path AS image, m.file_path AS image_url
    FROM contents c
    ${ctJoin}
    LEFT JOIN announcement_details ad ON c.id = ad.content_id
    LEFT JOIN media_assets att ON ad.attachment_media_id = att.id
    LEFT JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN departments d ON c.department_id = d.id
    LEFT JOIN woredas w ON c.woreda_id = w.id
    LEFT JOIN media_assets m ON c.cover_media_id = m.id
    WHERE c.content_type = 'ANNOUNCEMENT'
      AND c.status = 'PUBLISHED'
      AND (ad.expires_at IS NULL OR ad.expires_at >= NOW())
      ${kind && kind !== "ALL" ? "AND COALESCE(ad.announcement_kind, 'GENERAL_NOTICE') = ?" : ""}
      ${wClause}
    ORDER BY COALESCE(c.published_at, c.created_at) DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await pool.execute(sql, params);
  return rows.map(normalizeContentRow);
}

async function queryEvents(limit = 50, offset = 0, lang = "en", woredaId = null) {
  const params = [];
  const { ctJoin, wClause } = appendLangAndWoredaClause({ lang, woredaId, params });
  params.push(String(limit), String(offset));

  const sql = `
    SELECT c.id, ${localizedCols()}, c.slug,
           c.published_at, c.created_at, c.content_type, c.woreda_id,
           w.name AS woreda_name,
           ed.start_at, ed.start_at AS event_date, ed.end_at, ed.venue, ed.location,
           cat.category_name AS category, d.office_name AS organizer, d.office_name AS office,
           m.file_path AS image, m.file_path AS image_url
    FROM contents c
    ${ctJoin}
    LEFT JOIN event_details ed ON c.id = ed.content_id
    LEFT JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN departments d ON COALESCE(ed.organizing_department_id, c.department_id) = d.id
    LEFT JOIN woredas w ON c.woreda_id = w.id
    LEFT JOIN media_assets m ON c.cover_media_id = m.id
    WHERE c.content_type = 'EVENT' AND c.status = 'PUBLISHED'
      ${wClause}
    ORDER BY COALESCE(ed.start_at, c.published_at, c.created_at) DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await pool.execute(sql, params);
  return rows.map(normalizeContentRow);
}

async function queryServices(category, limit = 100, offset = 0, lang = "en", woredaId = null) {
  const params = [];
  if (category && category !== "All") params.push(category);
  const { ctJoin, wClause } = appendLangAndWoredaClause({ lang, woredaId, params });
  params.push(String(limit), String(offset));

  const sql = `
    SELECT c.id, ${localizedCols()}, COALESCE(NULLIF(ct.summary, ''), c.summary) AS description, c.slug,
           c.published_at, c.created_at, c.content_type, c.woreda_id,
           w.name AS woreda_name,
           COALESCE(sd.responsible_department_id, c.department_id) AS department_id,
           sd.service_fee, sd.processing_time, COALESCE(sd.sla_hours, 48) AS sla_hours, sd.eligibility, sd.required_documents,
           sd.procedure_steps, sd.service_location, sd.contact_phone,
           sd.application_form_media_id,
           afm.file_path AS application_form_url,
           cat.category_name AS category, d.office_name AS office, d.office_name AS department,
           m.file_path AS image, m.file_path AS image_url
    FROM contents c
    ${ctJoin}
    LEFT JOIN service_details sd ON c.id = sd.content_id
    LEFT JOIN media_assets afm ON sd.application_form_media_id = afm.id
    LEFT JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN departments d ON COALESCE(sd.responsible_department_id, c.department_id) = d.id
    LEFT JOIN woredas w ON c.woreda_id = w.id
    LEFT JOIN media_assets m ON c.cover_media_id = m.id
    WHERE c.content_type = 'SERVICE' AND c.status = 'PUBLISHED'
      ${category && category !== "All" ? "AND cat.category_name = ?" : ""}
      ${wClause}
    ORDER BY COALESCE(c.published_at, c.created_at) DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await pool.execute(sql, params);
  return rows.map(normalizeContentRow);
}

async function queryDocuments(category, limit = 100, offset = 0, lang = "en", woredaId = null) {
  const params = [];
  if (category && category !== "All") params.push(category);
  const { ctJoin, wClause } = appendLangAndWoredaClause({ lang, woredaId, params });
  params.push(String(limit), String(offset));

  const sql = `
    SELECT c.id, ${localizedCols()}, COALESCE(NULLIF(ct.summary, ''), c.summary) AS description, c.slug,
           c.published_at, c.created_at, c.content_type, c.woreda_id,
           w.name AS woreda_name,
           cat.category_name AS category, d.office_name AS office, d.office_name AS department,
           dd.file_media_id, dd.document_reference, dd.qr_verification_hash,
           m.file_path AS file_url, m.file_path AS file_path, m.file_path AS fileUrl,
           m.file_type AS file_type, m.file_type AS fileType,
           m.file_size AS file_size, m.file_size AS fileSize
    FROM contents c
    ${ctJoin}
    LEFT JOIN document_details dd ON c.id = dd.content_id
    LEFT JOIN media_assets m ON dd.file_media_id = m.id
    LEFT JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN departments d ON c.department_id = d.id
    LEFT JOIN woredas w ON c.woreda_id = w.id
    WHERE c.content_type = 'DOCUMENT' AND c.status = 'PUBLISHED'
      ${category && category !== "All" ? "AND cat.category_name = ?" : ""}
      ${wClause}
    ORDER BY COALESCE(c.published_at, c.created_at) DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await pool.execute(sql, params);
  return rows.map(normalizeContentRow);
}

async function queryInitiatives(limit = 50, offset = 0, lang = "en", woredaId = null) {
  const params = [];
  const { ctJoin, wClause } = appendLangAndWoredaClause({ lang, woredaId, params });
  params.push(String(limit), String(offset));

  const sql = `
    SELECT c.id, ${localizedCols()}, COALESCE(NULLIF(ct.summary, ''), c.summary) AS description, c.slug,
           c.published_at, c.created_at, c.content_type, c.woreda_id,
           w.name AS woreda_name, w.slug AS woreda_slug,
           cat.category_name AS category, d.office_name AS office, d.office_name AS department,
           m.file_path AS image, m.file_path AS image_url,
           id_det.location, id_det.implementation_status, id_det.target_completion,
           id_det.allocated_budget, id_det.disbursed_budget, id_det.progress_percent,
           id_det.contractor_or_lead, id_det.funding_source,
           id_det.key_metrics, id_det.impact_highlights,
           (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
            FROM content_media cm
            INNER JOIN media_assets ma ON cm.media_id = ma.id
            WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images
    FROM contents c
    ${ctJoin}
    LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
    LEFT JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN departments d ON c.department_id = d.id
    LEFT JOIN woredas w ON c.woreda_id = w.id
    LEFT JOIN media_assets m ON c.cover_media_id = m.id
    WHERE c.content_type = 'INITIATIVE' AND c.status = 'PUBLISHED'
      ${wClause}
    ORDER BY COALESCE(c.published_at, c.created_at) DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await pool.execute(sql, params);
  return rows.map(normalizeContentRow);
}

async function queryTourism(limit = 50, offset = 0, lang = "en", woredaId = null) {
  const params = [];
  const { ctJoin, wClause } = appendLangAndWoredaClause({ lang, woredaId, params });
  params.push(String(limit), String(offset));

  const sql = `
    SELECT c.id, ${localizedCols()}, COALESCE(NULLIF(ct.summary, ''), c.summary) AS description, c.slug,
           c.published_at, c.created_at, c.content_type, c.content_type AS type, c.woreda_id,
           w.name AS woreda_name,
           COALESCE(td.location, cd.location) AS location,
           td.latitude, td.longitude,
           COALESCE(td.visitor_highlights, cd.highlights) AS visitor_highlights,
           COALESCE(td.historical_information, cd.historical_information) AS historical_information,
           td.visiting_information,
           cat.category_name AS category, d.office_name AS office,
           m.file_path AS image, m.file_path AS image_url
    FROM contents c
    ${ctJoin}
    LEFT JOIN tourism_details td ON c.id = td.content_id
    LEFT JOIN culture_details cd ON c.id = cd.content_id
    LEFT JOIN categories cat ON c.category_id = cat.id
    LEFT JOIN departments d ON c.department_id = d.id
    LEFT JOIN woredas w ON c.woreda_id = w.id
    LEFT JOIN media_assets m ON c.cover_media_id = m.id
    WHERE c.content_type IN ('TOURISM', 'CULTURE') AND c.status = 'PUBLISHED'
      ${wClause}
    ORDER BY COALESCE(c.published_at, c.created_at) DESC
    LIMIT ? OFFSET ?
  `;
  const [rows] = await pool.execute(sql, params);
  return rows.map(normalizeContentRow);
}

async function getHomeData(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const [
      [[settings]],
      latestNews,
      announcements,
      events,
      services,
      documents,
      [offices],
      initiatives,
      [gallery],
      tourism,
      [woredas],
      [heroImages],
    ] = await Promise.all([
      pool.query(PORTAL_SETTINGS_SQL),
      queryNews(null, 12, 0, lang),
      queryAnnouncements(10, 0, lang),
      queryEvents(10, 0, lang),
      queryServices(null, 12, 0, lang),
      queryDocuments(null, 12, 0, lang),
      pool.query(
        `SELECT d.*, d.office_name AS name, d.address AS location, m.file_path AS logo_url
         FROM departments d
         LEFT JOIN media_assets m ON d.logo_media_id = m.id
         WHERE d.status = 'ACTIVE'
         ORDER BY d.id DESC`,
      ),
      queryInitiatives(12, 0, lang),
      pool.query(`${PUBLIC_GALLERY_SQL} LIMIT 12`),
      queryTourism(12, 0, lang),
      pool.query(
        `SELECT id, name, name_am, name_hdy, slug, woreda_type, capital_town
         FROM woredas
         WHERE is_active = 1
         ORDER BY FIELD(woreda_type, 'CITY_ADMIN', 'WOREDA'), name ASC`,
      ),
      pool.query(PORTAL_HERO_IMAGES_SQL),
    ]);

    const resolvedSettings = settings ? { ...settings, hero_images: heroImages || [] } : { hero_images: heroImages || [] };
    if (!resolvedSettings.hero_image && Array.isArray(heroImages) && heroImages.length > 0) {
      resolvedSettings.hero_image = heroImages[0].file_path;
    }

    return res.json({
      success: true,
      data: {
        settings: resolvedSettings,
        news: latestNews,
        latestNews,
        announcements,
        events,
        services,
        documents,
        offices,
        initiatives,
        gallery,
        tourism,
        woredas,
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load public homepage data.", error);
  }
}

async function getPortalSettings(_req, res) {
  try {
    const [[[settings]], [heroImages]] = await Promise.all([
      pool.query(PORTAL_SETTINGS_SQL),
      pool.query(PORTAL_HERO_IMAGES_SQL),
    ]);
    const resolved = settings ? { ...settings, hero_images: heroImages || [] } : { hero_images: heroImages || [] };
    if (!resolved.hero_image && Array.isArray(heroImages) && heroImages.length > 0) {
      resolved.hero_image = heroImages[0].file_path;
    }
    return res.json({ success: true, data: resolved });
  } catch (error) {
    return sendServerError(res, "Failed to load portal settings.", error);
  }
}

async function getPublicCategories(req, res) {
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
    return sendServerError(res, "Failed to load public categories.", error);
  }
}

async function getNews(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 50, 100);
    const rows = await queryNews(req.query.category, limit, offset, lang, req.query.woredaId);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load news.", error);
  }
}

async function getAnnouncements(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 50, 100);
    const rows = await queryAnnouncements(limit, offset, lang, req.query.kind, req.query.woredaId);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load announcements.", error);
  }
}

async function getEvents(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 50, 100);
    const rows = await queryEvents(limit, offset, lang, req.query.woredaId);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load events.", error);
  }
}

async function getServices(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 100, 200);
    const rows = await queryServices(req.query.category, limit, offset, lang, req.query.woredaId);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load public services.", error);
  }
}

async function getTourism(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 50, 100);
    const rows = await queryTourism(limit, offset, lang, req.query.woredaId);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load tourism destinations.", error);
  }
}

async function getDocuments(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 100, 200);
    const rows = await queryDocuments(req.query.category, limit, offset, lang, req.query.woredaId);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load public documents.", error);
  }
}

async function getInitiatives(req, res) {
  try {
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 50, 100);
    const rows = await queryInitiatives(limit, offset, lang, req.query.woredaId);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load initiatives.", error);
  }
}

async function getGallery(req, res) {
  try {
    const { page, limit, offset } = parsePagination(req.query, 60, 200);
    const [rows] = await pool.execute(`${PUBLIC_GALLERY_SQL} LIMIT ? OFFSET ?`, [
      String(limit),
      String(offset),
    ]);
    return res.json({ success: true, data: rows, meta: { page, limit, count: rows.length } });
  } catch (error) {
    return sendServerError(res, "Failed to load public gallery.", error);
  }
}

async function globalSearch(req, res) {
  try {
    const q = req.query.q || req.query.query || "";
    const trimmed = String(q).trim();
    const lang = resolveLang(req.query.lang);
    if (!trimmed) {
      return res.json({ success: true, data: [] });
    }
    const searchTerm = `%${escapeSqlLike(trimmed)}%`;
    const ctJoin =
      lang === "am" || lang === "hdy"
        ? `LEFT JOIN content_translations ct ON ct.content_id = c.id AND ct.lang_code = ?`
        : `LEFT JOIN content_translations ct ON 1 = 0`;
    const contentParams = lang === "am" || lang === "hdy"
      ? [lang, trimmed, searchTerm, searchTerm, searchTerm, searchTerm]
      : [trimmed, searchTerm, searchTerm, searchTerm, searchTerm];

    const [contentRows] = await pool.execute(
      `SELECT c.id, ${localizedCols()}, c.slug, c.content_type, c.content_type AS type,
              c.published_at, c.created_at,
              cat.category_name AS category, d.office_name AS office,
              m.file_path AS image_url, m.file_path AS image
       FROM contents c
       ${ctJoin}
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       WHERE c.status = 'PUBLISHED'
         AND (
           MATCH(c.title, c.summary, c.body, c.search_tags) AGAINST (? IN NATURAL LANGUAGE MODE)
           OR c.title LIKE ? ESCAPE '\\\\'
           OR c.summary LIKE ? ESCAPE '\\\\'
           OR c.body LIKE ? ESCAPE '\\\\'
           OR c.search_tags LIKE ? ESCAPE '\\\\'
         )
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 30`,
      contentParams,
    );

    const [officeRows] = await pool.execute(
      `SELECT d.id, d.office_name AS title, d.slug, d.description AS summary, 'OFFICE' AS category,
              'OFFICE' AS content_type, 'OFFICE' AS type, CONCAT('/offices/', d.slug) AS url, d.created_at
       FROM departments d
       WHERE d.status = 'ACTIVE'
         AND (
           MATCH(d.office_name, d.description, d.responsibilities) AGAINST (? IN NATURAL LANGUAGE MODE)
           OR d.office_name LIKE ? ESCAPE '\\\\'
           OR d.description LIKE ? ESCAPE '\\\\'
           OR d.responsibilities LIKE ? ESCAPE '\\\\'
         )
       ORDER BY d.office_name ASC
       LIMIT 10`,
      [trimmed, searchTerm, searchTerm, searchTerm],
    );

    const [woredaRows] = await pool.execute(
      `SELECT w.id, w.name AS title, w.slug, w.description AS summary, w.capital_town AS category,
              'WOREDA' AS content_type, 'WOREDA' AS type, '/woredas' AS url, w.created_at
       FROM woredas w
       WHERE w.is_active = 1
         AND (w.name LIKE ? ESCAPE '\\\\' OR w.capital_town LIKE ? ESCAPE '\\\\' OR w.description LIKE ? ESCAPE '\\\\')
       LIMIT 10`,
      [searchTerm, searchTerm, searchTerm],
    );

    const results = [
      ...contentRows.map(normalizeContentRow),
      ...officeRows.map(normalizeContentRow),
      ...woredaRows.map(normalizeContentRow),
    ];

    return res.json({ success: true, data: results });
  } catch (error) {
    return sendServerError(res, "Search failed.", error);
  }
}

async function getPublicContents(req, res) {
  try {
    const { type, category } = req.query;
    const lang = resolveLang(req.query.lang);
    const { page, limit, offset } = parsePagination(req.query, 50, 150);
    const params = [];
    if (type) params.push(type);
    if (category && category !== "All") params.push(category);
    const { ctJoin, wClause } = appendLangAndWoredaClause({
      lang,
      woredaId: req.query.woredaId,
      params,
    });
    params.push(String(limit), String(offset));

    const sql = `
      SELECT c.*, ${localizedCols()},
             COALESCE(NULLIF(ct.summary, ''), c.summary) AS description,
             cat.category_name AS category, d.office_name AS office, w.name AS woreda_name,
             m.file_path AS image, m.file_path AS image_url,
             sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location, sd.contact_phone,
             afm.file_path AS application_form_url,
             COALESCE(td.location, cd.location) AS tourism_location,
             td.latitude, td.longitude,
             COALESCE(td.visitor_highlights, cd.highlights) AS visitor_highlights,
             COALESCE(td.historical_information, cd.historical_information) AS historical_information,
             td.visiting_information,
             id_det.location AS initiative_location, id_det.implementation_status, id_det.target_completion,
             id_det.allocated_budget, id_det.disbursed_budget, id_det.progress_percent, id_det.contractor_or_lead, id_det.funding_source,
             id_det.key_metrics, id_det.impact_highlights,
             COALESCE(td.location, cd.location, ed.location, id_det.location) AS location,
             (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
              FROM content_media cm
              INNER JOIN media_assets ma ON cm.media_id = ma.id
              WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images,
             ed.start_at, ed.start_at AS event_date, ed.end_at, ed.venue,
             ad.announcement_kind, ad.expires_at, ad.bid_reference, ad.bid_closing_at, ad.estimated_budget, ad.procurement_method, ad.awardee_name, ad.award_status,
             doc_m.file_path AS document_url, doc_m.file_path AS file_url, doc_m.file_path AS fileUrl,
             doc_m.file_type AS document_type, doc_m.file_size AS document_size
      FROM contents c
      ${ctJoin}
      LEFT JOIN categories cat ON c.category_id = cat.id
      LEFT JOIN departments d ON c.department_id = d.id
      LEFT JOIN woredas w ON c.woreda_id = w.id
      LEFT JOIN media_assets m ON c.cover_media_id = m.id
      LEFT JOIN service_details sd ON c.id = sd.content_id
      LEFT JOIN media_assets afm ON sd.application_form_media_id = afm.id
      LEFT JOIN tourism_details td ON c.id = td.content_id
      LEFT JOIN culture_details cd ON c.id = cd.content_id
      LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
      LEFT JOIN event_details ed ON c.id = ed.content_id
      LEFT JOIN announcement_details ad ON c.id = ad.content_id
      LEFT JOIN document_details dd ON c.id = dd.content_id
      LEFT JOIN media_assets doc_m ON dd.file_media_id = doc_m.id
      WHERE c.status = 'PUBLISHED'
        ${type ? "AND c.content_type = ?" : ""}
        ${category && category !== "All" ? "AND cat.category_name = ?" : ""}
        ${wClause}
      ORDER BY COALESCE(c.published_at, c.created_at) DESC
      LIMIT ? OFFSET ?
    `;
    const [rows] = await pool.execute(sql, params);

    return res.json({
      success: true,
      data: rows.map(normalizeContentRow),
      meta: { page, limit, count: rows.length },
    });
  } catch (error) {
    return sendServerError(res, "Failed to load public contents.", error);
  }
}

async function getPublicContentBySlug(req, res) {
  try {
    const { slug } = req.params;
    const lang = resolveLang(req.query.lang);
    const params = [];
    const { ctJoin } = appendLangAndWoredaClause({ lang, woredaId: null, params });
    params.push(slug, isNaN(slug) ? 0 : Number(slug));

    const [rows] = await pool.execute(
      `SELECT c.*, ${localizedCols()},
              COALESCE(NULLIF(ct.summary, ''), c.summary) AS description,
              cat.category_name AS category, d.office_name AS office, d.office_name AS author, w.name AS woreda_name,
              m.file_path AS image, m.file_path AS image_url,
              sd.service_fee, sd.processing_time, sd.eligibility, sd.required_documents, sd.procedure_steps, sd.service_location, sd.contact_phone,
              afm.file_path AS application_form_url,
              COALESCE(td.location, cd.location) AS tourism_location,
              td.latitude, td.longitude,
              COALESCE(td.visitor_highlights, cd.highlights) AS visitor_highlights,
              COALESCE(td.historical_information, cd.historical_information) AS historical_information,
              td.visiting_information,
              id_det.location AS initiative_location, id_det.implementation_status, id_det.target_completion,
              id_det.allocated_budget, id_det.disbursed_budget, id_det.progress_percent, id_det.contractor_or_lead, id_det.funding_source,
              id_det.key_metrics, id_det.impact_highlights,
              COALESCE(td.location, cd.location, ed.location, id_det.location) AS location,
              (SELECT GROUP_CONCAT(ma.file_path ORDER BY cm.sort_order ASC SEPARATOR ',')
               FROM content_media cm
               INNER JOIN media_assets ma ON cm.media_id = ma.id
               WHERE cm.content_id = c.id AND cm.usage_type = 'GALLERY') AS gallery_images,
              ed.start_at, ed.start_at AS event_date, ed.end_at, ed.venue,
              ad.announcement_kind, ad.expires_at, ad.bid_reference, ad.bid_closing_at, ad.estimated_budget, ad.procurement_method, ad.awardee_name, ad.award_status,
              att.file_path AS attachment_url,
              doc_m.file_path AS document_url, doc_m.file_path AS file_url, doc_m.file_path AS fileUrl,
              doc_m.file_type AS document_type, doc_m.file_size AS document_size
       FROM contents c
       ${ctJoin}
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN departments d ON c.department_id = d.id
       LEFT JOIN woredas w ON c.woreda_id = w.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       LEFT JOIN service_details sd ON c.id = sd.content_id
       LEFT JOIN media_assets afm ON sd.application_form_media_id = afm.id
       LEFT JOIN tourism_details td ON c.id = td.content_id
       LEFT JOIN culture_details cd ON c.id = cd.content_id
       LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
       LEFT JOIN event_details ed ON c.id = ed.content_id
       LEFT JOIN announcement_details ad ON c.id = ad.content_id
       LEFT JOIN media_assets att ON ad.attachment_media_id = att.id
       LEFT JOIN document_details dd ON c.id = dd.content_id
       LEFT JOIN media_assets doc_m ON dd.file_media_id = doc_m.id
       WHERE (c.slug = ? OR c.id = ?) AND c.status = 'PUBLISHED'
       LIMIT 1`,
      params,
    );

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Content not found or not published.",
      });
    }

    return res.json({ success: true, data: normalizeContentRow(rows[0]) });
  } catch (error) {
    return sendServerError(res, "Failed to load content details.", error);
  }
}

async function getPublicOffices(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT d.*, d.office_name AS name, d.address AS location, m.file_path AS logo_url
       FROM departments d
       LEFT JOIN media_assets m ON d.logo_media_id = m.id
       WHERE d.status = 'ACTIVE'
       ORDER BY d.id DESC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load public offices.", error);
  }
}

function normalizeFeedbackCategory(raw) {
  const val = String(raw || "").toUpperCase();
  if (val.includes("SUGGEST")) return "SUGGESTION";
  if (val.includes("COMPLAINT")) return "COMPLAINT";
  if (val.includes("DOCUMENT") || val.includes("OTHER")) return "OTHER";
  return "GENERAL_INQUIRY";
}

async function submitCitizenFeedback(req, res) {
  try {
    const {
      fullName,
      citizenName,
      email,
      citizenEmail,
      phone,
      citizenPhone,
      contact,
      citizenContact,
      faydaFin,
      woredaId,
      isAnonymous,
      subject,
      message,
      category,
      feedbackType,
      department,
      targetDepartmentId,
    } = req.body;

    let cleanFaydaFin = null;
    let faydaStatus = "UNVERIFIED";
    try {
      const normalizedFayda = normalizeFaydaFin(faydaFin);
      cleanFaydaFin = normalizedFayda.fin;
      faydaStatus = normalizedFayda.status;
    } catch (faydaErr) {
      return res.status(400).json({ success: false, message: faydaErr.message });
    }

    if (!message || !String(message).trim() || (!subject && !fullName && !citizenName)) {
      return res.status(400).json({
        success: false,
        message: "Subject and message are mandatory fields.",
      });
    }

    const cleanSubject = String(subject || citizenName || fullName || "Citizen Inquiry").trim();
    const cleanMessage = String(message).trim();
    if (cleanSubject.length > 255 || cleanMessage.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Subject or message exceeds allowed length.",
      });
    }

    const rawName = String(citizenName || fullName || "").trim().slice(0, 150) || null;
    let rawPhone = String(citizenPhone || phone || "").trim().slice(0, 40) || null;
    let rawEmail = String(citizenEmail || email || "").trim().toLowerCase().slice(0, 150) || null;
    const legacyContact = String(contact || citizenContact || "").trim();

    if (!rawEmail && legacyContact && isValidEmail(legacyContact)) {
      rawEmail = legacyContact.toLowerCase().slice(0, 150);
    } else if (!rawPhone && legacyContact && /\d{7,}/.test(legacyContact.replace(/\D/g, ""))) {
      rawPhone = legacyContact.slice(0, 40);
    }

    if (rawEmail && !isValidEmail(rawEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    let resolvedDepartmentId = null;
    let resolvedDepartmentName = "General Zone Administration";
    if (
      targetDepartmentId !== undefined &&
      targetDepartmentId !== null &&
      targetDepartmentId !== ""
    ) {
      const parsedDeptId = parsePositiveInt(targetDepartmentId);
      if (!parsedDeptId) {
        return res.status(400).json({
          success: false,
          message: "Invalid target department selected.",
        });
      }
      const [deptCheck] = await pool.execute(
        `SELECT id, office_name FROM departments WHERE id = ? AND status = 'ACTIVE' LIMIT 1`,
        [parsedDeptId],
      );
      if (deptCheck.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Selected target department does not exist or is inactive.",
        });
      }
      resolvedDepartmentId = parsedDeptId;
      resolvedDepartmentName = deptCheck[0].office_name;
    } else if (
      department &&
      department !== "General Zone Administration"
    ) {
      const [deptRows] = await pool.execute(
        `SELECT id, office_name FROM departments WHERE status = 'ACTIVE' AND office_name LIKE ? ESCAPE '\\\\' LIMIT 1`,
        [`%${escapeSqlLike(String(department).trim())}%`],
      );
      if (deptRows.length > 0) {
        resolvedDepartmentId = deptRows[0].id;
        resolvedDepartmentName = deptRows[0].office_name;
      }
    }

    // Automatically assign any general/unmatched feedback to the default Communication / Public Affairs office
    if (!resolvedDepartmentId) {
      const [defaultDeptRows] = await pool.execute(
        `SELECT id, office_name
         FROM departments
         WHERE status = 'ACTIVE'
         ORDER BY
           CASE
             WHEN slug IN ('zone-communication-affairs', 'communication-affairs', 'public-relations') THEN 0
             WHEN LOWER(office_name) LIKE '%communication%' THEN 1
             WHEN LOWER(office_name) LIKE '%chief%' THEN 2
             ELSE 3
           END,
           id ASC
         LIMIT 1`,
      );
      if (defaultDeptRows.length > 0) {
        resolvedDepartmentId = defaultDeptRows[0].id;
        resolvedDepartmentName = defaultDeptRows[0].office_name;
      }
    }

    let resolvedWoredaId = null;
    if (woredaId) {
      const parsedW = parsePositiveInt(woredaId);
      if (parsedW) {
        const [wRows] = await pool.execute(
          `SELECT id FROM woredas WHERE id = ? AND is_active = 1 LIMIT 1`,
          [parsedW],
        );
        if (wRows.length > 0) resolvedWoredaId = parsedW;
      }
    }

    const anonymousSubmission =
      isAnonymous === true ||
      isAnonymous === "true" ||
      (!rawName && !rawPhone && !rawEmail && !legacyContact);

    const randomCode = crypto.randomBytes(4).toString("hex").toUpperCase();
    const referenceCode = `HZ-FDB-${randomCode}`;
    const resolvedCategory = normalizeFeedbackCategory(category || feedbackType);
    const resolvedContact = anonymousSubmission
      ? "Anonymous Citizen"
      : [rawName, rawPhone, rawEmail, legacyContact]
          .filter((v, idx, arr) => Boolean(v) && arr.indexOf(v) === idx)
          .join(" • ")
          .slice(0, 150) || "Anonymous Citizen";

    const phoneLast9 = anonymousSubmission ? null : normalizePhoneLast9(rawPhone);
    const [result] = await pool.execute(
      `INSERT INTO feedback
        (reference_code, target_department_id, woreda_id, category, subject, message,
         citizen_contact, citizen_name, citizen_phone, phone_last9, citizen_email, fayda_fin, fayda_verification_status,
         is_anonymous, status, sla_due_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'NEW', DATE_ADD(NOW(), INTERVAL 72 HOUR))`,
      [
        referenceCode,
        resolvedDepartmentId,
        resolvedWoredaId,
        resolvedCategory,
        cleanSubject,
        cleanMessage,
        resolvedContact,
        anonymousSubmission ? null : rawName,
        anonymousSubmission ? null : rawPhone,
        phoneLast9,
        anonymousSubmission ? null : rawEmail,
        anonymousSubmission ? null : cleanFaydaFin,
        anonymousSubmission ? "UNVERIFIED" : faydaStatus,
        anonymousSubmission ? 1 : 0,
      ],
    );

    if (!anonymousSubmission && (rawPhone || rawEmail)) {
      await queueStatusNotification(pool, {
        referenceCode,
        entityType: "FEEDBACK",
        status: "NEW",
        phone: rawPhone,
        email: rawEmail,
      });
    }

    return res.status(201).json({
      success: true,
      referenceCode,
      message:
        "Thank you. Your inquiry has been registered with Hadiya Zone Administration under a 72-hour response SLA.",
      data: {
        id: result.insertId,
        referenceCode,
        trackingCode: referenceCode,
        targetDepartmentId: resolvedDepartmentId,
        departmentName: resolvedDepartmentName,
        category: resolvedCategory,
        subject: cleanSubject,
        isAnonymous: anonymousSubmission,
        submittedAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    return sendServerError(res, "Failed to submit feedback.", error);
  }
}

module.exports = {
  getHomeData,
  getPortalSettings,
  getPublicCategories,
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
