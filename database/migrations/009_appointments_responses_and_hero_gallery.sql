-- ============================================================================
-- MIGRATION 009: APPOINTMENT RESPONSES, RICH SCHEDULING METADATA & HERO GALLERY
-- Applies idempotently to the active connection database.
-- ============================================================================

-- 1. Enrich `appointments` with woreda, national/kebele ID, citizen_notes, and responded_at
SET @col_apt_woreda := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'appointments' AND COLUMN_NAME = 'woreda_id'
);
SET @sql := IF(@col_apt_woreda = 0,
  'ALTER TABLE appointments
     ADD COLUMN woreda_id BIGINT UNSIGNED NULL AFTER service_content_id,
     ADD COLUMN national_or_kebele_id VARCHAR(80) NULL AFTER citizen_email,
     ADD COLUMN citizen_notes TEXT NULL AFTER purpose,
     ADD COLUMN responded_at DATETIME NULL AFTER notes,
     ADD CONSTRAINT fk_apt_woreda FOREIGN KEY (woreda_id) REFERENCES woredas(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Two-way official & internal responses thread for appointments (`appointment_responses`)
CREATE TABLE IF NOT EXISTS appointment_responses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  appointment_id BIGINT UNSIGNED NOT NULL,
  responder_id BIGINT UNSIGNED NOT NULL,
  response_text TEXT NOT NULL,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ar_appointment FOREIGN KEY (appointment_id) REFERENCES appointments(id) ON DELETE CASCADE,
  CONSTRAINT fk_ar_responder FOREIGN KEY (responder_id) REFERENCES users(id)
);

-- 3. Multi-image Homepage Hero Background gallery (`portal_hero_images`)
CREATE TABLE IF NOT EXISTS portal_hero_images (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  media_id BIGINT UNSIGNED NOT NULL,
  sort_order INT NOT NULL DEFAULT 0,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_portal_hero_media (media_id),
  CONSTRAINT fk_phi_media FOREIGN KEY (media_id) REFERENCES media_assets(id) ON DELETE CASCADE,
  CONSTRAINT fk_phi_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

-- Backfill existing single hero_media_id if set
INSERT IGNORE INTO portal_hero_images (media_id, sort_order)
SELECT hero_media_id, 0
FROM portal_settings
WHERE id = 1 AND hero_media_id IS NOT NULL;
