const path = require("path");
const { pool, withTransaction } = require("../../config/db");
const { logAudit } = require("../../utils/auditLogger");
const { removeUploadedFileSafe } = require("../../middleware/upload.middleware");
const { parsePositiveInt, sendServerError } = require("../../utils/validators");
const { ensureAboutSchemaAndSeed } = require("../../services/about.service");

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
    return sendServerError(res, "Failed to load categories.", error);
  }
}

async function getMediaLibrary(req, res) {
  try {
    await ensureAboutSchemaAndSeed();
    const { category, type } = req.query;
    let sql = `
      SELECT m.*, COALESCE(u.full_name, 'Former Administrator') AS uploader_name,
             (
               (SELECT COUNT(*) FROM content_media cm WHERE cm.media_id = m.id) +
               (SELECT COUNT(*) FROM contents c WHERE c.cover_media_id = m.id) +
               (SELECT COUNT(*) FROM document_details dd WHERE dd.file_media_id = m.id) +
               (SELECT COUNT(*) FROM announcement_details ad WHERE ad.attachment_media_id = m.id) +
               (SELECT COUNT(*) FROM service_details sd WHERE sd.application_form_media_id = m.id) +
               (SELECT COUNT(*) FROM departments d WHERE d.logo_media_id = m.id) +
               (SELECT COUNT(*) FROM portal_settings ps WHERE ps.logo_media_id = m.id OR ps.hero_media_id = m.id OR ps.chief_admin_photo_media_id = m.id) +
               (SELECT COUNT(*) FROM portal_hero_images phi WHERE phi.media_id = m.id) +
               (SELECT COUNT(*) FROM about_sections abs WHERE abs.cover_media_id = m.id)
             ) AS used_in_count
      FROM media_assets m
      LEFT JOIN users u ON m.uploaded_by = u.id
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

    sql += ` ORDER BY m.created_at DESC LIMIT 200`;
    const [rows] = await pool.execute(sql, params);
    return res.json({ success: true, data: rows });
  } catch (error) {
    return sendServerError(res, "Failed to load media library.", error);
  }
}

async function uploadImageAsset(req, res) {
  try {
    if (!req.file) {
      return res
        .status(400)
        .json({ success: false, message: "Please select an image file." });
    }

    const { title, altText, isPublicGallery } = req.body;
    const mediaCategory =
      req.body.mediaCategory || req.body.category || "General";
    const fileType =
      path.extname(req.file.originalname).replace(".", "").toUpperCase() ||
      "JPG";
    const filePath = `/uploads/images/${req.file.filename}`;

    const cleanTitle = (title || req.file.originalname).trim().slice(0, 200);
    const isSystemEmblem =
      cleanTitle.toLowerCase().includes("emblem") ||
      cleanTitle.toLowerCase().includes("logo") ||
      mediaCategory === "System";
    const markPublicGallery =
      isPublicGallery === true ||
      isPublicGallery === "true" ||
      (!isSystemEmblem && mediaCategory === "Gallery")
        ? 1
        : 0;

    const [result] = await pool.execute(
      `INSERT INTO media_assets
        (title, alt_text, media_category, is_public_gallery, file_name, original_file_name, file_path, file_type, mime_type, file_size, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanTitle,
        (altText || cleanTitle).trim().slice(0, 255),
        mediaCategory,
        markPublicGallery,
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
      targetTitle: cleanTitle,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: result.insertId,
        title: cleanTitle,
        altText: (altText || cleanTitle).trim().slice(0, 255),
        mediaCategory,
        media_category: mediaCategory,
        isPublicGallery: Boolean(markPublicGallery),
        is_public_gallery: Boolean(markPublicGallery),
        filePath,
        file_path: filePath,
        fileType,
        file_type: fileType,
        fileSize: req.file.size,
        file_size: req.file.size,
      },
    });
  } catch (error) {
    if (req.file?.path) {
      removeUploadedFileSafe(`/uploads/images/${req.file.filename}`);
    }
    return sendServerError(res, "Image upload failed.", error);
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
    const cleanTitle = (title || req.file.originalname).trim().slice(0, 200);

    const [mediaRes] = await pool.execute(
      `INSERT INTO media_assets
        (title, alt_text, media_category, is_public_gallery, file_name, original_file_name, file_path, file_type, mime_type, file_size, uploaded_by)
       VALUES (?, ?, 'Document', 0, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanTitle,
        (description || cleanTitle).trim().slice(0, 255),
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
      targetTitle: cleanTitle,
    });

    return res.status(201).json({
      success: true,
      data: {
        id: mediaRes.insertId,
        mediaId: mediaRes.insertId,
        title: cleanTitle,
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
    if (req.file?.path) {
      removeUploadedFileSafe(`/uploads/documents/${req.file.filename}`);
    }
    return sendServerError(res, "Document upload failed.", error);
  }
}

async function toggleMediaGalleryVisibility(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid media ID." });
    }
    const [rows] = await pool.execute(
      `SELECT id, title, file_type, uploaded_by, is_public_gallery FROM media_assets WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Media asset not found." });
    }
    const asset = rows[0];
    if (
      req.user.role !== "SUPER_ADMIN" &&
      Number(asset.uploaded_by) !== Number(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only update visibility for media you uploaded.",
      });
    }
    const nextValue =
      typeof req.body?.isPublicGallery === "boolean"
        ? req.body.isPublicGallery
          ? 1
          : 0
        : asset.is_public_gallery
          ? 0
          : 1;

    await pool.execute(
      `UPDATE media_assets SET is_public_gallery = ? WHERE id = ?`,
      [nextValue, id],
    );

    await logAudit({
      userId: req.user.id,
      action: `Set Media Gallery Visibility (${nextValue ? "PUBLIC" : "PRIVATE"})`,
      targetType: "MEDIA",
      targetId: id,
      targetTitle: asset.title,
    });

    return res.json({
      success: true,
      isPublicGallery: Boolean(nextValue),
      message: nextValue
        ? "Image added to public gallery."
        : "Image hidden from public gallery.",
    });
  } catch (error) {
    return sendServerError(res, "Failed to update media visibility.", error);
  }
}

async function deleteMediaAsset(req, res) {
  try {
    const id = parsePositiveInt(req.params.id);
    if (!id) {
      return res.status(400).json({ success: false, message: "Invalid media ID." });
    }

    const [rows] = await pool.execute(
      `SELECT id, title, file_path, uploaded_by FROM media_assets WHERE id = ? LIMIT 1`,
      [id],
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Media asset not found." });
    }

    const asset = rows[0];
    if (
      req.user.role !== "SUPER_ADMIN" &&
      Number(asset.uploaded_by) !== Number(req.user.id)
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only delete media assets you uploaded.",
      });
    }

    await ensureAboutSchemaAndSeed();
    // Check active references so deletion fails cleanly with 409 instead of breaking FK constraints
    const [[usage]] = await pool.execute(
      `SELECT
        (SELECT COUNT(*) FROM content_media WHERE media_id = ?) +
        (SELECT COUNT(*) FROM contents WHERE cover_media_id = ?) +
        (SELECT COUNT(*) FROM document_details WHERE file_media_id = ?) +
        (SELECT COUNT(*) FROM announcement_details WHERE attachment_media_id = ?) +
        (SELECT COUNT(*) FROM service_details WHERE application_form_media_id = ?) +
        (SELECT COUNT(*) FROM departments WHERE logo_media_id = ?) +
        (SELECT COUNT(*) FROM portal_settings WHERE logo_media_id = ? OR hero_media_id = ? OR chief_admin_photo_media_id = ?) +
        (SELECT COUNT(*) FROM portal_hero_images WHERE media_id = ?) +
        (SELECT COUNT(*) FROM about_sections WHERE cover_media_id = ?) AS total_refs`,
      [id, id, id, id, id, id, id, id, id, id, id],
    );

    if (Number(usage?.total_refs || 0) > 0) {
      return res.status(409).json({
        success: false,
        message:
          "This media asset is currently linked to published/draft content or portal settings and cannot be deleted.",
      });
    }

    await withTransaction(async (conn) => {
      await conn.execute(`DELETE FROM media_assets WHERE id = ?`, [id]);
    });

    const removedFromDisk = removeUploadedFileSafe(asset.file_path);

    await logAudit({
      userId: req.user.id,
      action: "Deleted Media Asset",
      targetType: "MEDIA",
      targetId: id,
      targetTitle: asset.title,
      details: { removedFromDisk },
    });

    return res.json({
      success: true,
      message: "Media asset deleted from database and storage.",
    });
  } catch (error) {
    return sendServerError(
      res,
      "Cannot delete media asset currently in use.",
      error,
    );
  }
}

module.exports = {
  getCategories,
  getMediaLibrary,
  uploadImageAsset,
  uploadDocumentAsset,
  toggleMediaGalleryVisibility,
  deleteMediaAsset,
};
