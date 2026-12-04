const { pool, withTransaction } = require("../../config/db");
const { logAudit } = require("../../utils/auditLogger");
const { removeUploadedFileSafe } = require("../../middleware/upload.middleware");
const { ensureAboutSchemaAndSeed } = require("../../services/about.service");
const {
  isValidEmail,
  isValidOptionalUrl,
  parsePositiveInt,
  sendServerError,
} = require("../../utils/validators");

const HERO_IMAGES_SQL = `
  SELECT phi.id, phi.media_id, phi.sort_order, phi.created_at,
         m.file_path, m.title, m.original_file_name
  FROM portal_hero_images phi
  INNER JOIN media_assets m ON phi.media_id = m.id
  ORDER BY phi.sort_order ASC, phi.id ASC
`;

async function fetchHeroImages(conn = pool) {
  const [rows] = await conn.execute(HERO_IMAGES_SQL);
  return rows;
}

async function getPortalSettings(_req, res) {
  try {
    const [[rows], heroImages] = await Promise.all([
      pool.execute(
        `SELECT s.*,
                m.file_path AS logo_url,
                m.original_file_name AS logo_file_name,
                hm.file_path AS hero_image,
                hm.original_file_name AS hero_image_name,
                cm.file_path AS chief_admin_photo,
                cm.original_file_name AS chief_admin_photo_name
         FROM portal_settings s
         LEFT JOIN media_assets m ON s.logo_media_id = m.id
         LEFT JOIN media_assets hm ON s.hero_media_id = hm.id
         LEFT JOIN media_assets cm ON s.chief_admin_photo_media_id = cm.id
         WHERE s.id = 1`,
      ),
      fetchHeroImages(),
    ]);
    const data = rows[0] ? { ...rows[0], hero_images: heroImages } : null;
    if (data && !data.hero_image && heroImages.length > 0) {
      data.hero_image = heroImages[0].file_path;
      data.hero_media_id = heroImages[0].media_id;
    }
    return res.json({ success: true, data });
  } catch (error) {
    return sendServerError(res, "Failed to load settings.", error);
  }
}

function resolveNullableMediaId(inputValue, currentValue) {
  if (inputValue === undefined) return currentValue;
  if (inputValue === null || inputValue === "") return null;
  return parsePositiveInt(inputValue) ?? currentValue;
}

async function updatePortalSettings(req, res) {
  try {
    const [existingRows] = await pool.execute(
      `SELECT * FROM portal_settings WHERE id = 1 LIMIT 1`,
    );
    const current = existingRows[0];
    if (!current) {
      return res
        .status(404)
        .json({ success: false, message: "Portal settings row not initialized." });
    }

    const {
      portalName,
      portalDescription,
      logoMediaId,
      heroMediaId,
      chiefAdminName,
      chiefAdminMessage,
      chiefAdminPhotoMediaId,
      contactEmail,
      contactPhone,
      secondaryPhone,
      contactAddress,
      facebookUrl,
      xUrl,
      youtubeUrl,
      telegramUrl,
    } = req.body;

    const nextName =
      portalName !== undefined ? String(portalName).trim() : current.portal_name;
    const nextDescription =
      portalDescription !== undefined
        ? String(portalDescription).trim()
        : current.portal_description;
    const nextEmail =
      contactEmail !== undefined
        ? String(contactEmail).trim()
        : current.contact_email;
    const nextPhone =
      contactPhone !== undefined
        ? String(contactPhone).trim()
        : current.contact_phone;
    const nextAddress =
      contactAddress !== undefined
        ? String(contactAddress).trim()
        : current.contact_address;

    if (!nextName || !nextDescription || !nextEmail || !nextPhone || !nextAddress) {
      return res.status(400).json({
        success: false,
        message:
          "Portal name, description, primary email, primary phone, and address cannot be empty.",
      });
    }

    if (!isValidEmail(nextEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid primary contact email address.",
      });
    }

    for (const [label, url] of [
      ["Facebook URL", facebookUrl],
      ["X (Twitter) URL", xUrl],
      ["YouTube URL", youtubeUrl],
      ["Telegram URL", telegramUrl],
    ]) {
      if (url !== undefined && !isValidOptionalUrl(url)) {
        return res.status(400).json({
          success: false,
          message: `${label} must be a valid http:// or https:// link.`,
        });
      }
    }

    const nextChiefName =
      chiefAdminName !== undefined
        ? String(chiefAdminName).trim() || "Office of the Chief Administrator"
        : current.chief_admin_name;
    const nextChiefMsg =
      chiefAdminMessage !== undefined
        ? String(chiefAdminMessage).trim()
        : current.chief_admin_message;

    const nextLogoId = resolveNullableMediaId(logoMediaId, current.logo_media_id);
    const nextHeroId = resolveNullableMediaId(heroMediaId, current.hero_media_id);
    const nextChiefPhotoId = resolveNullableMediaId(
      chiefAdminPhotoMediaId,
      current.chief_admin_photo_media_id,
    );

    await pool.execute(
      `UPDATE portal_settings
       SET portal_name = ?,
           portal_description = ?,
           chief_admin_name = ?,
           chief_admin_message = ?,
           logo_media_id = ?,
           hero_media_id = ?,
           chief_admin_photo_media_id = ?,
           contact_email = ?,
           contact_phone = ?,
           secondary_phone = ?,
           contact_address = ?,
           facebook_url = ?,
           x_url = ?,
           youtube_url = ?,
           telegram_url = ?,
           updated_by = ?
       WHERE id = 1`,
      [
        nextName,
        nextDescription,
        nextChiefName,
        nextChiefMsg,
        nextLogoId,
        nextHeroId,
        nextChiefPhotoId,
        nextEmail,
        nextPhone,
        secondaryPhone !== undefined
          ? String(secondaryPhone || "").trim() || null
          : current.secondary_phone,
        nextAddress,
        facebookUrl !== undefined
          ? String(facebookUrl || "").trim() || null
          : current.facebook_url,
        xUrl !== undefined
          ? String(xUrl || "").trim() || null
          : current.x_url,
        youtubeUrl !== undefined
          ? String(youtubeUrl || "").trim() || null
          : current.youtube_url,
        telegramUrl !== undefined
          ? String(telegramUrl || "").trim() || null
          : current.telegram_url,
        req.user.id,
      ],
    );

    await logAudit({
      userId: req.user.id,
      action: "Updated Portal Settings",
      targetType: "SETTINGS",
      targetId: 1,
      targetTitle: nextName,
      req,
    });

    return res.json({
      success: true,
      message: "Portal settings saved successfully.",
    });
  } catch (error) {
    return sendServerError(res, "Failed to update settings.", error);
  }
}

async function addHeroImages(req, res) {
  try {
    const rawIds = Array.isArray(req.body?.mediaIds)
      ? req.body.mediaIds
      : req.body?.mediaId
        ? [req.body.mediaId]
        : [];
    const mediaIds = [...new Set(rawIds.map((v) => parsePositiveInt(v)).filter(Boolean))];
    if (mediaIds.length === 0) {
      return res.status(400).json({
        success: false,
        message: "At least one valid mediaId is required.",
      });
    }

    const placeholders = mediaIds.map(() => "?").join(",");
    const [validMedia] = await pool.execute(
      `SELECT id, file_path FROM media_assets WHERE id IN (${placeholders})`,
      mediaIds,
    );
    const validMap = new Set(validMedia.map((m) => Number(m.id)));
    const orderedIds = mediaIds.filter((id) => validMap.has(id));
    if (orderedIds.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No matching media assets found.",
      });
    }

    const heroImages = await withTransaction(async (conn) => {
      const [[{ maxOrder }]] = await conn.execute(
        `SELECT COALESCE(MAX(sort_order), -1) AS maxOrder FROM portal_hero_images`,
      );
      let nextOrder = Number(maxOrder) + 1;

      for (const mId of orderedIds) {
        await conn.execute(
          `INSERT IGNORE INTO portal_hero_images (media_id, sort_order, created_by)
           VALUES (?, ?, ?)`,
          [mId, nextOrder++, req.user.id],
        );
      }

      const list = await fetchHeroImages(conn);
      const firstMediaId = list[0]?.media_id || orderedIds[0];
      await conn.execute(
        `UPDATE portal_settings
         SET hero_media_id = COALESCE(hero_media_id, ?), updated_by = ?
         WHERE id = 1`,
        [firstMediaId, req.user.id],
      );
      return list;
    });

    await logAudit({
      userId: req.user.id,
      action: `Added Homepage Hero Image(s) (${orderedIds.length})`,
      targetType: "SETTINGS",
      targetId: 1,
      targetTitle: "Homepage Hero Slideshow",
      details: { mediaIds: orderedIds },
      req,
    });

    return res.status(201).json({
      success: true,
      message: `Added ${orderedIds.length} homepage background image${orderedIds.length > 1 ? "s" : ""}.`,
      data: heroImages,
    });
  } catch (error) {
    return sendServerError(res, "Failed to add homepage hero image(s).", error);
  }
}

async function deleteHeroImage(req, res) {
  try {
    const mediaId = parsePositiveInt(req.params.mediaId);
    if (!mediaId) {
      return res.status(400).json({ success: false, message: "Invalid media ID." });
    }

    const [existing] = await pool.execute(
      `SELECT phi.id, phi.media_id, m.file_path, m.title
       FROM portal_hero_images phi
       INNER JOIN media_assets m ON phi.media_id = m.id
       WHERE phi.media_id = ? OR phi.id = ?
       LIMIT 1`,
      [mediaId, mediaId],
    );
    if (existing.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Hero background image not found.",
      });
    }

    const target = existing[0];
    let deletedFile = false;

    await ensureAboutSchemaAndSeed();
    const remaining = await withTransaction(async (conn) => {
      await conn.execute(`DELETE FROM portal_hero_images WHERE id = ?`, [target.id]);
      const list = await fetchHeroImages(conn);
      const nextLeadId = list[0]?.media_id || null;

      await conn.execute(
        `UPDATE portal_settings
         SET hero_media_id = CASE WHEN hero_media_id = ? THEN ? ELSE hero_media_id END,
             updated_by = ?
         WHERE id = 1`,
        [target.media_id, nextLeadId, req.user.id],
      );

      // Clean up unused media asset if no other content/setting references it
      const [[usage]] = await conn.execute(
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
        [
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
          target.media_id,
        ],
      );

      if (Number(usage?.total_refs || 0) === 0) {
        await conn.execute(`DELETE FROM media_assets WHERE id = ?`, [target.media_id]);
        deletedFile = removeUploadedFileSafe(target.file_path);
      }

      return list;
    });

    await logAudit({
      userId: req.user.id,
      action: "Deleted Homepage Hero Image",
      targetType: "SETTINGS",
      targetId: 1,
      targetTitle: target.title || `Media #${target.media_id}`,
      details: { mediaId: target.media_id, deletedFile },
      req,
    });

    return res.json({
      success: true,
      message: "Homepage background image removed.",
      data: remaining,
    });
  } catch (error) {
    return sendServerError(res, "Failed to remove homepage hero image.", error);
  }
}

module.exports = {
  getPortalSettings,
  updatePortalSettings,
  addHeroImages,
  deleteHeroImage,
};
