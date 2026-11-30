const { pool } = require("../config/db");
const { logAudit } = require("../utils/auditLogger");
const { makeSlug } = require("../utils/slugify");
const {
  isValidEmail,
  parsePositiveInt,
  sendServerError,
} = require("../utils/validators");

async function getPublicWoredas(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT w.*,
              (SELECT COUNT(*) FROM contents c WHERE c.woreda_id = w.id AND c.status = 'PUBLISHED') AS published_items_count
       FROM woredas w
       WHERE w.is_active = 1
       ORDER BY FIELD(w.woreda_type, 'CITY_ADMIN', 'WOREDA'), w.name ASC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load woredas directory.", error);
  }
}

async function getPublicWoredaBySlug(req, res) {
  try {
    const { slug } = req.params;
    const [rows] = await pool.execute(
      `SELECT * FROM woredas WHERE (slug = ? OR id = ?) AND is_active = 1 LIMIT 1`,
      [slug, isNaN(slug) ? 0 : Number(slug)],
    );
    if (rows.length === 0) {
      return res
        .status(404)
        .json({ success: false, message: "Woreda or city administration not found." });
    }
    const woreda = rows[0];
    const [contents] = await pool.execute(
      `SELECT c.id, c.title, c.slug, c.summary, c.content_type, c.published_at, c.created_at,
              cat.category_name AS category, m.file_path AS image_url,
              id_det.progress_percent, id_det.allocated_budget, id_det.implementation_status
       FROM contents c
       LEFT JOIN categories cat ON c.category_id = cat.id
       LEFT JOIN media_assets m ON c.cover_media_id = m.id
       LEFT JOIN initiative_details id_det ON c.id = id_det.content_id
       WHERE c.woreda_id = ? AND c.status = 'PUBLISHED'
       ORDER BY COALESCE(c.published_at, c.created_at) DESC
       LIMIT 30`,
      [woreda.id],
    );
    return res.json({ success: true, data: { ...woreda, contents } });
  } catch (error) {
    return sendServerError(res, "Failed to load woreda details.", error);
  }
}

async function getAdminWoredas(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT * FROM woredas ORDER BY FIELD(woreda_type, 'CITY_ADMIN', 'WOREDA'), name ASC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load woredas.", error);
  }
}

async function createOrUpdateWoreda(req, res) {
  try {
    const id = req.params.id ? parsePositiveInt(req.params.id) : null;
    if (req.params.id && !id) {
      return res.status(400).json({ success: false, message: "Invalid woreda ID." });
    }

    const {
      name,
      nameAm,
      nameHdy,
      woredaType = "WOREDA",
      capitalTown,
      administratorName,
      populationEstimate,
      areaSqKm,
      contactPhone,
      contactEmail,
      address,
      description,
      isActive = true,
    } = req.body;

    const cleanName = typeof name === "string" ? name.trim() : "";
    const cleanCapital = typeof capitalTown === "string" ? capitalTown.trim() : "";
    if (!cleanName || !cleanCapital) {
      return res.status(400).json({
        success: false,
        message: "Woreda name and capital town are required.",
      });
    }
    if (!["WOREDA", "CITY_ADMIN"].includes(woredaType)) {
      return res.status(400).json({
        success: false,
        message: "woredaType must be WOREDA or CITY_ADMIN.",
      });
    }
    if (contactEmail && !isValidEmail(contactEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid official contact email.",
      });
    }

    if (id) {
      const [existing] = await pool.execute(
        `SELECT id FROM woredas WHERE id = ? LIMIT 1`,
        [id],
      );
      if (existing.length === 0) {
        return res.status(404).json({ success: false, message: "Woreda not found." });
      }
      await pool.execute(
        `UPDATE woredas
         SET name = ?, name_am = ?, name_hdy = ?, woreda_type = ?, capital_town = ?,
             administrator_name = ?, population_estimate = ?, area_sq_km = ?,
             contact_phone = ?, contact_email = ?, address = ?, description = ?, is_active = ?
         WHERE id = ?`,
        [
          cleanName,
          nameAm || null,
          nameHdy || null,
          woredaType,
          cleanCapital,
          administratorName || null,
          populationEstimate || null,
          areaSqKm || null,
          contactPhone || null,
          contactEmail || null,
          address || null,
          description || null,
          isActive ? 1 : 0,
          id,
        ],
      );
      await logAudit({
        userId: req.user.id,
        action: "Updated Woreda Directory Entry",
        targetType: "WOREDA",
        targetId: id,
        targetTitle: cleanName,
        req,
      });
      return res.json({ success: true, message: "Woreda updated successfully." });
    }

    const slug = makeSlug(cleanName, false);
    const [ins] = await pool.execute(
      `INSERT INTO woredas
        (name, name_am, name_hdy, slug, woreda_type, capital_town, administrator_name,
         population_estimate, area_sq_km, contact_phone, contact_email, address, description, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanName,
        nameAm || null,
        nameHdy || null,
        slug,
        woredaType,
        cleanCapital,
        administratorName || null,
        populationEstimate || null,
        areaSqKm || null,
        contactPhone || null,
        contactEmail || null,
        address || null,
        description || null,
        isActive ? 1 : 0,
      ],
    );
    await logAudit({
      userId: req.user.id,
      action: "Created Woreda Directory Entry",
      targetType: "WOREDA",
      targetId: ins.insertId,
      targetTitle: cleanName,
      req,
    });
    return res.status(201).json({ success: true, id: ins.insertId, slug });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY" || error?.errno === 1062) {
      return res.status(409).json({
        success: false,
        message: "A woreda with that name or slug already exists.",
      });
    }
    return sendServerError(res, "Failed to save woreda.", error);
  }
}

module.exports = {
  getPublicWoredas,
  getPublicWoredaBySlug,
  getAdminWoredas,
  createOrUpdateWoreda,
};
