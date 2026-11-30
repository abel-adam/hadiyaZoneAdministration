-- ============================================================================
-- MIGRATION 002: PHASE 2 HARDENING + GOVERNMENT E-SERVICES EXPANSION
-- Applies idempotently to the active connection database (no hardcoded USE).
-- Includes:
--   1. Audit logs IP & User-Agent columns
--   2. FULLTEXT search indexes on `contents` & `departments`
--   3. 4th Role `DEPARTMENT_OFFICER` + new granular RBAC permissions
--   4. 13 Hadiya Zone Woredas & City Administrations (`woredas` + `contents.woreda_id`)
--   5. Multilingual `content_translations` (`am`, `hdy`)
--   6. Online E-Service Requests (`service_requests`, `service_request_attachments`)
--   7. Office Appointment Scheduling (`appointments`)
--   8. Feedback SLA & Two-Way Official Replies (`feedback` SLA + `feedback_responses`)
--   9. Procurement Bids (`announcement_details`) & Capital Project Progress (`initiative_details`)
-- ============================================================================

-- 1. Extend `audit_logs` with `ip_address` and `user_agent`
SET @col_ip := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'audit_logs' AND COLUMN_NAME = 'ip_address'
);
SET @sql := IF(@col_ip = 0,
  'ALTER TABLE audit_logs ADD COLUMN ip_address VARCHAR(64) NULL AFTER details, ADD COLUMN user_agent VARCHAR(255) NULL AFTER ip_address',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. FULLTEXT indexes for fast citizen global search
SET @ft_contents := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'contents' AND INDEX_NAME = 'ft_contents_search'
);
SET @sql := IF(@ft_contents = 0,
  'ALTER TABLE contents ADD FULLTEXT INDEX ft_contents_search (title, summary, body, search_tags)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @ft_depts := (
  SELECT COUNT(*) FROM information_schema.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'departments' AND INDEX_NAME = 'ft_departments_search'
);
SET @sql := IF(@ft_depts = 0,
  'ALTER TABLE departments ADD FULLTEXT INDEX ft_departments_search (office_name, description, responsibilities)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. Add 4th Role `DEPARTMENT_OFFICER` & new permissions
SET @has_officer_enum := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'roles' AND COLUMN_NAME = 'role_name'
    AND COLUMN_TYPE LIKE '%DEPARTMENT_OFFICER%'
);
SET @sql := IF(@has_officer_enum = 0,
  'ALTER TABLE roles MODIFY COLUMN role_name ENUM(''SUPER_ADMIN'', ''EDITOR'', ''APPROVER'', ''DEPARTMENT_OFFICER'') NOT NULL UNIQUE',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

INSERT IGNORE INTO roles (role_name, description) VALUES
('DEPARTMENT_OFFICER', 'Department case officer managing e-service requests, appointments, and sector feedback');

INSERT IGNORE INTO permissions (permission_name, description) VALUES
('delete_content', 'Delete own drafts/returned submissions or manage content deletion'),
('manage_service_requests', 'Process and update citizen e-service applications for assigned department'),
('manage_appointments', 'Manage office visit appointments and slot capacities'),
('respond_feedback', 'Respond publicly or internally to routed citizen feedback tickets'),
('manage_woredas', 'Create and update woredas and municipal administrations');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.role_name = 'SUPER_ADMIN';

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r INNER JOIN permissions p
WHERE r.role_name = 'EDITOR' AND p.permission_name IN ('delete_content');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r INNER JOIN permissions p
WHERE r.role_name = 'DEPARTMENT_OFFICER'
  AND p.permission_name IN ('manage_service_requests', 'manage_appointments', 'respond_feedback');

-- 4. 13 Hadiya Zone Woredas & Municipal Administrations (`woredas`)
CREATE TABLE IF NOT EXISTS woredas (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  name_am VARCHAR(150) NULL,
  name_hdy VARCHAR(150) NULL,
  slug VARCHAR(160) NOT NULL UNIQUE,
  woreda_type ENUM('WOREDA', 'CITY_ADMIN') NOT NULL DEFAULT 'WOREDA',
  capital_town VARCHAR(120) NOT NULL,
  administrator_name VARCHAR(150) NULL,
  population_estimate VARCHAR(60) NULL,
  area_sq_km VARCHAR(60) NULL,
  contact_phone VARCHAR(50) NULL,
  contact_email VARCHAR(150) NULL,
  address VARCHAR(255) NULL,
  description TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO woredas (name, name_am, name_hdy, slug, woreda_type, capital_town, population_estimate, contact_phone, contact_email, address, description) VALUES
('Hosaena City Administration', 'ሆሳዕና ከተማ አስተዳደር', 'Hosa''ina Katami Gashshooma', 'hosaena-city-admin', 'CITY_ADMIN', 'Hosaena', '165,000+', '+251 46 555 2000', 'hosaena@hadiyazone.gov.et', 'Hosaena City Center, Hadiya Zone', 'Administrative capital city of Hadiya Zone serving as the commercial, educational, and governance hub.'),
('Lemo Woreda', 'ሌሞ ወረዳ', 'Leemo Worada', 'lemo-woreda', 'WOREDA', 'Hosaena (Lemo Desk)', '158,000+', '+251 46 555 2210', 'lemo@hadiyazone.gov.et', 'Lemo Woreda Office, Hosaena', 'Highland agricultural woreda surrounding Hosaena known for wheat, enset, and horticultural production.'),
('Misha Woreda', 'ሚሻ ወረዳ', 'Miisha Worada', 'misha-woreda', 'WOREDA', 'Morsito', '142,000+', '+251 46 555 2220', 'misha@hadiyazone.gov.et', 'Morsito Town, Misha', 'Fertile highland district celebrated for barley, honey, dairy cooperatives, and highland waterfalls.'),
('Analemo Woreda', 'አናሌሞ ወረዳ', 'Anaaleemo Worada', 'analemo-woreda', 'WOREDA', 'Fonko', '95,000+', '+251 46 555 2230', 'analemo@hadiyazone.gov.et', 'Fonko Town, Analemo', 'Northern corridor district along the Addis Ababa highway fostering agro-trade and wheat clusters.'),
('Shashogo Woreda', 'ሻሾጎ ወረዳ', 'Shaashoogo Worada', 'shashogo-woreda', 'WOREDA', 'Bonosha', '128,000+', '+251 46 555 2240', 'shashogo@hadiyazone.gov.et', 'Bonosha Town, Shashogo', 'Eastern lowland-to-midland woreda bordering Lake Boyo Wetland Sanctuary and fertile maize plains.'),
('Soro Woreda', 'ሶሮ ወረዳ', 'Sooro Worada', 'soro-woreda', 'WOREDA', 'Gimbichu', '172,000+', '+251 46 555 2250', 'soro@hadiyazone.gov.et', 'Gimbichu Town, Soro', 'Western highland woreda spanning the Gibe river gorge ecosystems, coffee agroforestry, and rural corridors.'),
('Mirab Soro Woreda', 'ምዕራብ ሶሮ ወረዳ', 'Uullicho Sooro Worada', 'mirab-soro-woreda', 'WOREDA', 'Jajura', '92,000+', '+251 46 555 2260', 'mirabsoro@hadiyazone.gov.et', 'Jajura Town, Mirab Soro', 'Western agricultural woreda focused on watershed restoration, spices, and rural feeder road access.'),
('Gombora Woreda', 'ጎምቦራ ወረዳ', 'Gomboora Worada', 'gombora-woreda', 'WOREDA', 'Habicho', '118,000+', '+251 46 555 2270', 'gombora@hadiyazone.gov.et', 'Habicho Town, Gombora', 'Midland mixed-farming district advancing irrigation schemes, livestock health, and community schools.'),
('Duna Woreda', 'ዱና ወረዳ', 'Duuna Worada', 'duna-woreda', 'WOREDA', 'Ansho', '145,000+', '+251 46 555 2280', 'duna@hadiyazone.gov.et', 'Ansho Town, Duna', 'Scenic highland woreda renowned for enset cultivation, highland cereals, and civic heritage.'),
('Gibe Woreda', 'ጊቤ ወረዳ', 'Giibe Worada', 'gibe-woreda', 'WOREDA', 'Homecho', '134,000+', '+251 46 555 2290', 'gibe@hadiyazone.gov.et', 'Homecho Town, Gibe', 'Gateway to Gibe Sheleko National Park and productive lowland-midland horticultural corridors.'),
('Ameka Woreda', 'አሜካ ወረዳ', 'Ameeka Worada', 'ameka-woreda', 'WOREDA', 'Ameka', '78,000+', '+251 46 555 2300', 'ameka@hadiyazone.gov.et', 'Ameka Administrative Center', 'Growing district delivering decentralized civil registration, rural clinics, and agricultural extension.'),
('East Badewacho Woreda', 'ምሥራቅ ባደዋቾ ወረዳ', 'Hooro Badaawaachcho Worada', 'east-badewacho-woreda', 'WOREDA', 'Shone', '168,000+', '+251 46 555 2310', 'eastbadewacho@hadiyazone.gov.et', 'Shone Town, East Badewacho', 'Vibrant commercial and agricultural woreda anchored by Shone Municipality along the southern trade route.'),
('West Badewacho Woreda', 'ምዕራብ ባደዋቾ ወረዳ', 'Uullicho Badaawaachcho Worada', 'west-badewacho-woreda', 'WOREDA', 'Danama', '114,000+', '+251 46 555 2320', 'westbadewacho@hadiyazone.gov.et', 'Danama Town, West Badewacho', 'Productive mixed-farming district emphasizing sesame, teff, potable water projects, and youth enterprises.');

SET @col_cw := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'contents' AND COLUMN_NAME = 'woreda_id'
);
SET @sql := IF(@col_cw = 0,
  'ALTER TABLE contents ADD COLUMN woreda_id BIGINT UNSIGNED NULL AFTER department_id, ADD CONSTRAINT fk_content_woreda FOREIGN KEY (woreda_id) REFERENCES woredas(id) ON DELETE SET NULL',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 5. Multilingual Content Translations (`content_translations`)
CREATE TABLE IF NOT EXISTS content_translations (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  content_id BIGINT UNSIGNED NOT NULL,
  lang_code ENUM('am', 'hdy') NOT NULL,
  title VARCHAR(255) NOT NULL,
  summary TEXT NULL,
  body LONGTEXT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uq_ct_content_lang (content_id, lang_code),
  CONSTRAINT fk_ct_content FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE
);

-- 6. Online E-Service Applications (`service_requests` & `service_request_attachments`)
CREATE TABLE IF NOT EXISTS service_requests (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference_code VARCHAR(30) NOT NULL UNIQUE,
  service_content_id BIGINT UNSIGNED NOT NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  woreda_id BIGINT UNSIGNED NULL,
  applicant_name VARCHAR(150) NOT NULL,
  applicant_phone VARCHAR(40) NOT NULL,
  applicant_email VARCHAR(150) NULL,
  national_or_kebele_id VARCHAR(80) NULL,
  applicant_notes TEXT NULL,
  status ENUM('SUBMITTED','UNDER_VERIFICATION','ACTION_REQUIRED','APPROVED','READY_FOR_PICKUP','COMPLETED','REJECTED') NOT NULL DEFAULT 'SUBMITTED',
  assigned_officer_id BIGINT UNSIGNED NULL,
  officer_remarks TEXT NULL,
  qr_verification_hash VARCHAR(64) NOT NULL,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_sr_service FOREIGN KEY (service_content_id) REFERENCES contents(id) ON DELETE CASCADE,
  CONSTRAINT fk_sr_dept FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_sr_woreda FOREIGN KEY (woreda_id) REFERENCES woredas(id) ON DELETE SET NULL,
  CONSTRAINT fk_sr_officer FOREIGN KEY (assigned_officer_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_sr_dept_status (department_id, status),
  INDEX idx_sr_ref (reference_code)
);

CREATE TABLE IF NOT EXISTS service_request_attachments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id BIGINT UNSIGNED NOT NULL,
  original_file_name VARCHAR(255) NOT NULL,
  stored_file_name VARCHAR(255) NOT NULL,
  file_path VARCHAR(500) NOT NULL,
  mime_type VARCHAR(120) NULL,
  file_size BIGINT UNSIGNED NOT NULL,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_sra_request FOREIGN KEY (request_id) REFERENCES service_requests(id) ON DELETE CASCADE
);

-- 7. Office Appointment Scheduling (`appointments`)
CREATE TABLE IF NOT EXISTS appointments (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  confirmation_code VARCHAR(30) NOT NULL UNIQUE,
  service_request_id BIGINT UNSIGNED NULL,
  department_id BIGINT UNSIGNED NOT NULL,
  service_content_id BIGINT UNSIGNED NULL,
  citizen_name VARCHAR(150) NOT NULL,
  citizen_phone VARCHAR(40) NOT NULL,
  citizen_email VARCHAR(150) NULL,
  appointment_date DATE NOT NULL,
  time_slot ENUM('08:30-10:00','10:30-12:00','13:30-15:00','15:30-17:00') NOT NULL,
  purpose VARCHAR(255) NULL,
  status ENUM('BOOKED','CHECKED_IN','COMPLETED','CANCELLED','NO_SHOW') NOT NULL DEFAULT 'BOOKED',
  handled_by BIGINT UNSIGNED NULL,
  notes TEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_apt_sr FOREIGN KEY (service_request_id) REFERENCES service_requests(id) ON DELETE SET NULL,
  CONSTRAINT fk_apt_dept FOREIGN KEY (department_id) REFERENCES departments(id),
  CONSTRAINT fk_apt_srv FOREIGN KEY (service_content_id) REFERENCES contents(id) ON DELETE SET NULL,
  CONSTRAINT fk_apt_handler FOREIGN KEY (handled_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_apt_dept_slot (department_id, appointment_date, time_slot, status)
);

-- 8. Feedback SLA & Two-Way Official Replies (`feedback_responses`)
SET @col_sla := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'feedback' AND COLUMN_NAME = 'sla_due_at'
);
SET @sql := IF(@col_sla = 0,
  'ALTER TABLE feedback ADD COLUMN sla_due_at DATETIME NULL AFTER status, ADD COLUMN responded_at DATETIME NULL AFTER sla_due_at',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

UPDATE feedback SET sla_due_at = DATE_ADD(created_at, INTERVAL 72 HOUR) WHERE sla_due_at IS NULL;

CREATE TABLE IF NOT EXISTS feedback_responses (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  feedback_id BIGINT UNSIGNED NOT NULL,
  responder_id BIGINT UNSIGNED NOT NULL,
  response_text TEXT NOT NULL,
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_fr_feedback FOREIGN KEY (feedback_id) REFERENCES feedback(id) ON DELETE CASCADE,
  CONSTRAINT fk_fr_responder FOREIGN KEY (responder_id) REFERENCES users(id)
);

-- 9. Procurement Bids (`announcement_details`) & Capital Project Progress (`initiative_details`)
SET @col_ann_kind := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'announcement_details' AND COLUMN_NAME = 'announcement_kind'
);
SET @sql := IF(@col_ann_kind = 0,
  'ALTER TABLE announcement_details
     ADD COLUMN announcement_kind ENUM(''GENERAL_NOTICE'',''PROCUREMENT_BID'',''JOB_VACANCY'',''DIRECTIVE'') NOT NULL DEFAULT ''GENERAL_NOTICE'' AFTER content_id,
     ADD COLUMN bid_reference VARCHAR(100) NULL AFTER expires_at,
     ADD COLUMN bid_closing_at DATETIME NULL AFTER bid_reference,
     ADD COLUMN estimated_budget VARCHAR(100) NULL AFTER bid_closing_at,
     ADD COLUMN procurement_method VARCHAR(100) NULL AFTER estimated_budget,
     ADD COLUMN awardee_name VARCHAR(200) NULL AFTER procurement_method,
     ADD COLUMN award_status ENUM(''OPEN'',''EVALUATING'',''AWARDED'',''CANCELLED'') NULL AFTER awardee_name',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @col_init_prog := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'initiative_details' AND COLUMN_NAME = 'progress_percent'
);
SET @sql := IF(@col_init_prog = 0,
  'ALTER TABLE initiative_details
     ADD COLUMN allocated_budget VARCHAR(100) NULL AFTER target_completion,
     ADD COLUMN disbursed_budget VARCHAR(100) NULL AFTER allocated_budget,
     ADD COLUMN progress_percent TINYINT UNSIGNED NOT NULL DEFAULT 0 AFTER disbursed_budget,
     ADD COLUMN contractor_or_lead VARCHAR(200) NULL AFTER progress_percent,
     ADD COLUMN funding_source VARCHAR(150) NULL AFTER contractor_or_lead',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
