-- ============================================================================
-- MIGRATION 001: PART 1 HARDENING, CMS SETTINGS, GALLERY SCOPING & PASSWORD RESETS
-- Safe idempotent migration applied against the active connection database.
-- ============================================================================

-- 1. Extend `portal_settings` with Hero, Chief Administrator & Social Channel fields
SET @col_exists := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'portal_settings' AND COLUMN_NAME = 'hero_media_id'
);
SET @sql := IF(@col_exists = 0,
  'ALTER TABLE portal_settings
     ADD COLUMN hero_media_id BIGINT UNSIGNED NULL AFTER logo_media_id,
     ADD COLUMN chief_admin_name VARCHAR(150) NOT NULL DEFAULT ''Office of the Chief Administrator'' AFTER portal_description,
     ADD COLUMN chief_admin_message TEXT NULL AFTER chief_admin_name,
     ADD COLUMN chief_admin_photo_media_id BIGINT UNSIGNED NULL AFTER chief_admin_message,
     ADD COLUMN facebook_url VARCHAR(255) NULL AFTER contact_address,
     ADD COLUMN x_url VARCHAR(255) NULL AFTER facebook_url,
     ADD COLUMN youtube_url VARCHAR(255) NULL AFTER x_url,
     ADD COLUMN telegram_url VARCHAR(255) NULL AFTER youtube_url,
     ADD CONSTRAINT fk_settings_hero_media FOREIGN KEY (hero_media_id) REFERENCES media_assets(id) ON DELETE SET NULL,
     ADD CONSTRAINT fk_settings_chief_photo FOREIGN KEY (chief_admin_photo_media_id) REFERENCES media_assets(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- Populate default Chief Admin message if currently NULL
UPDATE portal_settings
SET chief_admin_message = COALESCE(
  chief_admin_message,
  'Welcome to the official Hadiya Zone Administration Website. Our administration is committed to modernizing urban and rural infrastructure, expanding agricultural productivity, and ensuring every citizen can access clear, verified government information online.'
)
WHERE id = 1;

-- 2. Add `is_public_gallery` flag to `media_assets` to stop leaking system emblems/drafts
SET @gal_col := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'media_assets' AND COLUMN_NAME = 'is_public_gallery'
);
SET @sql_gal := IF(@gal_col = 0,
  'ALTER TABLE media_assets ADD COLUMN is_public_gallery BOOLEAN NOT NULL DEFAULT FALSE AFTER media_category',
  'SELECT 1'
);
PREPARE stmt_gal FROM @sql_gal;
EXECUTE stmt_gal;
DEALLOCATE PREPARE stmt_gal;

-- Mark genuine non-emblem uploaded images attached to published contents as public gallery items
UPDATE media_assets m
SET m.is_public_gallery = TRUE
WHERE (m.file_type IN ('JPG', 'JPEG', 'PNG', 'GIF', 'WEBP') OR m.file_path LIKE '/uploads/images/%')
  AND LOWER(m.title) NOT LIKE '%emblem%'
  AND LOWER(m.title) NOT LIKE '%logo%'
  AND m.id NOT IN (
    SELECT logo_media_id FROM portal_settings WHERE logo_media_id IS NOT NULL
  )
  AND (
    m.media_category = 'Gallery'
    OR EXISTS (
      SELECT 1 FROM contents c
      WHERE c.status = 'PUBLISHED' AND c.cover_media_id = m.id
    )
    OR EXISTS (
      SELECT 1 FROM content_media cm
      INNER JOIN contents c ON cm.content_id = c.id
      WHERE c.status = 'PUBLISHED' AND cm.media_id = m.id
    )
  );

-- 3. Add `token_version` to `users` so password changes/resets immediately revoke old JWTs
SET @tv_col := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME = 'token_version'
);
SET @sql_tv := IF(@tv_col = 0,
  'ALTER TABLE users ADD COLUMN token_version INT UNSIGNED NOT NULL DEFAULT 1 AFTER status',
  'SELECT 1'
);
PREPARE stmt_tv FROM @sql_tv;
EXECUTE stmt_tv;
DEALLOCATE PREPARE stmt_tv;

-- 4. Create `password_reset_requests` table for real Forgot Password workflow
CREATE TABLE IF NOT EXISTS password_reset_requests (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    requested_email VARCHAR(150) NOT NULL,
    note VARCHAR(255) NULL,
    status ENUM('PENDING', 'RESOLVED', 'DISMISSED') DEFAULT 'PENDING',
    resolved_by BIGINT UNSIGNED NULL,
    resolved_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_prr_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_prr_resolver
        FOREIGN KEY (resolved_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_prr_status_created (status, created_at)
);
