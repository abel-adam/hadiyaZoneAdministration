const { pool } = require("../../config/db");
const { logAudit } = require("../../utils/auditLogger");
const { makeSlug } = require("../../utils/slugify");
const {
  ALLOWED_OFFICE_STATUSES,
  isValidEmail,
  parsePositiveInt,
  sendServerError,
} = require("../../utils/validators");

async function getOffices(_req, res) {
  try {
    const [rows] = await pool.execute(
      `SELECT d.*, m.file_path AS logo_url
       FROM departments d
       LEFT JOIN media_assets m ON d.logo_media_id = m.id
       ORDER BY d.office_name ASC`,
    );
    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load offices.", error);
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

    const cleanName = typeof officeName === "string" ? officeName.trim() : "";
    if (!cleanName) {
      return res
        .status(400)
        .json({ success: false, message: "Office name is required." });
    }

    const cleanEmail =
      typeof email === "string" && email.trim() ? email.trim() : null;
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid official office email address.",
      });
    }

    const slug = makeSlug(cleanName, false);
    const [dup] = await pool.execute(
      `SELECT id FROM departments WHERE slug = ? OR LOWER(TRIM(office_name)) = LOWER(?) LIMIT 1`,
      [slug, cleanName],
    );
    if (dup.length > 0) {
      return res.status(409).json({
        success: false,
        message: `A government office named "${cleanName}" already exists.`,
      });
    }

    const [result] = await pool.execute(
      `INSERT INTO departments
        (office_name, slug, sector_category, head_name, description, responsibilities, address, phone, email, logo_media_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE')`,
      [
        cleanName,
        slug,
        sectorCategory || "Economic Sector",
        typeof headName === "string" && headName.trim() ? headName.trim() : null,
        description || "",
        Array.isArray(responsibilities)
          ? responsibilities.join("\n")
          : responsibilities || "",
        typeof address === "string" && address.trim()
          ? address.trim()
          : "Main Administration Plaza, Hosaena",
        typeof phone === "string" && phone.trim() ? phone.trim() : null,
        cleanEmail,
        parsePositiveInt(logoMediaId) || null,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: "Created Government Office",
      targetType: "DEPARTMENT",
      targetId: result.insertId,
      targetTitle: cleanName,
      req,
    });

    return res
      .status(201)
      .json({ success: true, id: result.insertId, officeName: cleanName });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY" || error?.errno === 1062) {
      return res.status(409).json({
        success: false,
        message: "A government office with that name or slug already exists.",
      });
    }
    return sendServerError(res, "Failed to create office.", error);
  }
}

async function updateOffice(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid office ID." });
    }

    const [existingRows] = await pool.execute(
      `SELECT * FROM departments WHERE id = ? LIMIT 1`,
      [id],
    );
    if (existingRows.length === 0) {
      return res.status(404).json({ success: false, message: "Office not found." });
    }
    const current = existingRows[0];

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

    const cleanName =
      typeof officeName === "string" && officeName.trim()
        ? officeName.trim()
        : current.office_name;

    const nextStatus = status || current.status || "ACTIVE";
    if (!ALLOWED_OFFICE_STATUSES.has(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: "Office status must be ACTIVE or INACTIVE.",
      });
    }

    const cleanEmail =
      email !== undefined
        ? typeof email === "string" && email.trim()
          ? email.trim()
          : null
        : current.email || null;
    if (cleanEmail && !isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid official email address.",
      });
    }

    const [dup] = await pool.execute(
      `SELECT id FROM departments WHERE id != ? AND LOWER(TRIM(office_name)) = LOWER(?) LIMIT 1`,
      [id, cleanName],
    );
    if (dup.length > 0) {
      return res.status(409).json({
        success: false,
        message: `Another government office named "${cleanName}" already exists.`,
      });
    }

    const nextLogoId =
      logoMediaId === undefined
        ? current.logo_media_id
        : logoMediaId === null || logoMediaId === ""
          ? null
          : parsePositiveInt(logoMediaId) ?? current.logo_media_id;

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
           logo_media_id = ?,
           status = ?
       WHERE id = ?`,
      [
        cleanName,
        sectorCategory !== undefined ? sectorCategory : current.sector_category,
        headName !== undefined ? headName : current.head_name,
        description !== undefined ? description : current.description,
        responsibilities !== undefined
          ? Array.isArray(responsibilities)
            ? responsibilities.join("\n")
            : responsibilities
          : current.responsibilities,
        address !== undefined ? address : current.address,
        phone !== undefined ? (String(phone || "").trim() || null) : current.phone,
        cleanEmail,
        nextLogoId,
        nextStatus,
        id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: "Updated Government Office",
      targetType: "DEPARTMENT",
      targetId: id,
      targetTitle: cleanName,
      req,
    });

    return res.json({ success: true, message: "Office updated successfully." });
  } catch (error) {
    if (error?.code === "ER_DUP_ENTRY" || error?.errno === 1062) {
      return res.status(409).json({
        success: false,
        message: "A government office with that name already exists.",
      });
    }
    return sendServerError(res, "Failed to update office.", error);
  }
}

async function deleteOffice(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid office ID." });
    }
    const [existing] = await pool.execute(
      `SELECT office_name FROM departments WHERE id = ? LIMIT 1`,
      [id],
    );
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: "Office not found." });
    }
    try {
      await pool.execute(`DELETE FROM departments WHERE id = ?`, [id]);
    } catch (fkErr) {
      if (fkErr.code === "ER_ROW_IS_REFERENCED_2" || fkErr.errno === 1451) {
        await pool.execute(
          `UPDATE departments SET status = 'INACTIVE' WHERE id = ?`,
          [id],
        );
        await logAudit({
          userId: req.user.id,
          action: "Deactivated Government Office (Has referenced services)",
          targetType: "DEPARTMENT",
          targetId: id,
          targetTitle: existing[0].office_name,
          req,
        });
        return res.json({
          success: true,
          message:
            "Office is linked to existing services/records and has been marked INACTIVE.",
        });
      }
      throw fkErr;
    }

    await logAudit({
      userId: req.user.id,
      action: "Deleted Government Office",
      targetType: "DEPARTMENT",
      targetId: id,
      targetTitle: existing[0].office_name,
      req,
    });
    return res.json({ success: true, message: "Office deleted." });
  } catch (error) {
    return sendServerError(res, "Failed to delete office.", error);
  }
}

module.exports = {
  getOffices,
  createOffice,
  updateOffice,
  deleteOffice,
};
