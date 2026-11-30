-- ============================================================================
-- MIGRATION 004: ONLINE E-PROCUREMENT BID SUBMISSIONS & TICKET RECOVERY
-- Safe idempotent migration against the active connection database.
-- ============================================================================

-- 1. Granular `manage_procurement` permission for SUPER_ADMIN & DEPARTMENT_OFFICER
INSERT IGNORE INTO permissions (permission_name, description) VALUES
('manage_procurement', 'Review supplier bid submissions, download tender proposals, and record evaluation decisions');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
INNER JOIN permissions p ON p.permission_name = 'manage_procurement'
WHERE r.role_name IN ('SUPER_ADMIN', 'DEPARTMENT_OFFICER');

-- 2. Structured optional contact columns on `feedback` for self-service ticket recovery
SET @col_fb_name := (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'feedback' AND COLUMN_NAME = 'citizen_name'
);
SET @sql := IF(@col_fb_name = 0,
  'ALTER TABLE feedback
     ADD COLUMN citizen_name VARCHAR(150) NULL AFTER citizen_contact,
     ADD COLUMN citizen_phone VARCHAR(40) NULL AFTER citizen_name,
     ADD COLUMN citizen_email VARCHAR(150) NULL AFTER citizen_phone,
     ADD COLUMN woreda_id BIGINT UNSIGNED NULL AFTER target_department_id,
     ADD COLUMN is_anonymous BOOLEAN NOT NULL DEFAULT FALSE AFTER citizen_email,
     ADD CONSTRAINT fk_feedback_woreda FOREIGN KEY (woreda_id) REFERENCES woredas(id) ON DELETE SET NULL,
     ADD INDEX idx_feedback_recovery (citizen_phone, citizen_email)',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. Online Supplier Bid Submissions (`bid_submissions`)
CREATE TABLE IF NOT EXISTS bid_submissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  reference_code VARCHAR(30) NOT NULL UNIQUE,
  announcement_content_id BIGINT UNSIGNED NOT NULL,
  company_name VARCHAR(200) NOT NULL,
  tin_number VARCHAR(60) NOT NULL,
  trade_license_no VARCHAR(80) NOT NULL,
  vendor_category ENUM('WORKS_CONSTRUCTION', 'GOODS_SUPPLY', 'CONSULTANCY', 'SERVICES') NOT NULL DEFAULT 'WORKS_CONSTRUCTION',
  contact_person VARCHAR(150) NOT NULL,
  contact_email VARCHAR(150) NOT NULL,
  contact_phone VARCHAR(40) NOT NULL,
  woreda_id BIGINT UNSIGNED NULL,
  proposed_amount VARCHAR(100) NOT NULL,
  bid_security_ref VARCHAR(120) NULL,
  delivery_timeline VARCHAR(120) NULL,
  technical_summary TEXT NOT NULL,
  technical_original_name VARCHAR(255) NOT NULL,
  technical_stored_name VARCHAR(255) NOT NULL,
  technical_mime_type VARCHAR(120) NULL,
  technical_size BIGINT UNSIGNED NOT NULL DEFAULT 0,
  financial_original_name VARCHAR(255) NULL,
  financial_stored_name VARCHAR(255) NULL,
  financial_mime_type VARCHAR(120) NULL,
  financial_size BIGINT UNSIGNED NULL,
  qr_verification_hash VARCHAR(64) NOT NULL,
  status ENUM('SUBMITTED', 'UNDER_EVALUATION', 'TECHNICAL_QUALIFIED', 'SHORTLISTED', 'AWARDED', 'NOT_SELECTED', 'DISQUALIFIED') NOT NULL DEFAULT 'SUBMITTED',
  evaluator_remarks TEXT NULL,
  evaluated_by BIGINT UNSIGNED NULL,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_bid_announcement FOREIGN KEY (announcement_content_id) REFERENCES contents(id) ON DELETE CASCADE,
  CONSTRAINT fk_bid_woreda FOREIGN KEY (woreda_id) REFERENCES woredas(id) ON DELETE SET NULL,
  CONSTRAINT fk_bid_evaluator FOREIGN KEY (evaluated_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_bid_tender_tin (announcement_content_id, tin_number),
  INDEX idx_bid_status (status, submitted_at),
  INDEX idx_bid_ref (reference_code)
);

-- 4. Seed 2 Authentic Open Procurement Bids (idempotent by slug)
INSERT IGNORE INTO contents (
  content_type, title, slug, summary, body, department_id, woreda_id,
  search_tags, priority_level, is_featured, status, created_by, published_by, submitted_at, published_at
)
SELECT
  'ANNOUNCEMENT',
  'NCB Tender: Hosaena Urban Arterial Cobblestone & Storm Drainage Lot-04',
  'ncb-tender-hosaena-arterial-cobblestone-drainage-lot-04',
  'Open National Competitive Bidding for Grade-5 and above civil contractors to construct 4.2 km urban cobblestone road and masonry storm drainage in Hosaena.',
  'Hadiya Zone Urban Development & Construction Department invites eligible licensed contractors (GC/RC Grade 5 and above) with renewed 2026 trade licenses and valid Tax Clearance to submit sealed technical and financial proposals online through the Hadiya Zone E-Procurement Portal.\n\nScope of Work includes sub-base compaction, basalt cobblestone paving, reinforced concrete box culverts, and pedestrian kerbstones along the Bobicho–Sech Duna urban link.\n\nAll proposals must be accompanied by an active Bid Security (CPO or unconditional bank guarantee) of ETB 250,000 valid for 90 days.',
  COALESCE((SELECT id FROM departments WHERE slug = 'urban-development-construction' LIMIT 1), (SELECT id FROM departments ORDER BY id ASC LIMIT 1)),
  (SELECT id FROM woredas WHERE slug = 'hosaena-city-admin' LIMIT 1),
  'procurement, tender, cobblestone, drainage, hosaena, construction',
  'HIGH',
  TRUE,
  'PUBLISHED',
  (SELECT id FROM users ORDER BY id ASC LIMIT 1),
  (SELECT id FROM users ORDER BY id ASC LIMIT 1),
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM contents WHERE slug = 'ncb-tender-hosaena-arterial-cobblestone-drainage-lot-04'
);

INSERT IGNORE INTO announcement_details (
  content_id, announcement_kind, expires_at, bid_reference, bid_closing_at,
  estimated_budget, procurement_method, award_status
)
SELECT
  c.id,
  'PROCUREMENT_BID',
  DATE_ADD(NOW(), INTERVAL 30 DAY),
  'HZ-NCB-2026-041',
  DATE_ADD(NOW(), INTERVAL 22 DAY),
  'ETB 18.6 Million',
  'Open National Competitive Bidding (NCB)',
  'OPEN'
FROM contents c
WHERE c.slug = 'ncb-tender-hosaena-arterial-cobblestone-drainage-lot-04'
  AND NOT EXISTS (
    SELECT 1 FROM announcement_details ad WHERE ad.content_id = c.id
  );

INSERT IGNORE INTO contents (
  content_type, title, slug, summary, body, department_id, woreda_id,
  search_tags, priority_level, is_featured, status, created_by, published_by, submitted_at, published_at
)
SELECT
  'ANNOUNCEMENT',
  'Supply & Installation of Solar Vaccine Cold-Chain Refrigerators for 13 Woredas',
  'supply-installation-solar-vaccine-cold-chain-13-woredas',
  'Procurement of WHO PQS-certified solar direct-drive vaccine refrigerators, voltage stabilizers, and on-site installation across zonal primary health centers.',
  'Hadiya Zone Health Department invites qualified medical & renewable-energy equipment suppliers to bid online for the supply, delivery, installation, and technician training of 18 solar direct-drive vaccine cold-chain units.\n\nBidders must attach valid importer/manufacturer authorization, EFDA/standard compliance certificates, and a 24-month warranty commitment.',
  COALESCE((SELECT id FROM departments WHERE slug = 'hadiya-zone-health' LIMIT 1), (SELECT id FROM departments ORDER BY id ASC LIMIT 1)),
  (SELECT id FROM woredas WHERE slug = 'hosaena-city-admin' LIMIT 1),
  'procurement, tender, health, solar, cold-chain, medical',
  'HIGH',
  FALSE,
  'PUBLISHED',
  (SELECT id FROM users ORDER BY id ASC LIMIT 1),
  (SELECT id FROM users ORDER BY id ASC LIMIT 1),
  NOW(),
  NOW()
WHERE NOT EXISTS (
  SELECT 1 FROM contents WHERE slug = 'supply-installation-solar-vaccine-cold-chain-13-woredas'
);

INSERT IGNORE INTO announcement_details (
  content_id, announcement_kind, expires_at, bid_reference, bid_closing_at,
  estimated_budget, procurement_method, award_status
)
SELECT
  c.id,
  'PROCUREMENT_BID',
  DATE_ADD(NOW(), INTERVAL 28 DAY),
  'HZ-NCB-2026-042',
  DATE_ADD(NOW(), INTERVAL 18 DAY),
  'ETB 9.4 Million',
  'Open National Competitive Bidding (NCB)',
  'OPEN'
FROM contents c
WHERE c.slug = 'supply-installation-solar-vaccine-cold-chain-13-woredas'
  AND NOT EXISTS (
    SELECT 1 FROM announcement_details ad WHERE ad.content_id = c.id
  );
