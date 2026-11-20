-- ============================================================================
-- HADIYA ZONE ADMINISTRATION OFFICIAL PORTAL
-- Complete MySQL 8.0+ Database Schema matching the React UI & 3-Role Workflow
-- Roles: SUPER_ADMIN, EDITOR, APPROVER
-- ============================================================================

CREATE DATABASE IF NOT EXISTS hadiya_zone_administration
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE hadiya_zone_administration;

-- ============================================================================
-- 1. ROLES, PERMISSIONS & ROLE_PERMISSIONS (RBAC)
-- ============================================================================
CREATE TABLE roles (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    role_name ENUM('SUPER_ADMIN', 'EDITOR', 'APPROVER') NOT NULL UNIQUE,
    description VARCHAR(255) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE permissions (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    permission_name VARCHAR(100) NOT NULL UNIQUE,
    description VARCHAR(255) NOT NULL
);

CREATE TABLE role_permissions (
    role_id BIGINT UNSIGNED NOT NULL,
    permission_id BIGINT UNSIGNED NOT NULL,
    PRIMARY KEY (role_id, permission_id),
    CONSTRAINT fk_rp_role
        FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
    CONSTRAINT fk_rp_permission
        FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
);

-- ============================================================================
-- 2. GOVERNMENT SECTOR OFFICES (`departments`)
-- ============================================================================
CREATE TABLE departments (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    office_name VARCHAR(200) NOT NULL,
    slug VARCHAR(220) NOT NULL UNIQUE,
    sector_category VARCHAR(100) DEFAULT 'Economic Sector',
    head_name VARCHAR(150) NULL,
    description TEXT,
    responsibilities TEXT,
    address VARCHAR(255),
    phone VARCHAR(30),
    email VARCHAR(150),
    logo_media_id BIGINT UNSIGNED NULL,
    status ENUM('ACTIVE', 'INACTIVE') DEFAULT 'ACTIVE',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- ============================================================================
-- 3. ADMINISTRATOR ACCOUNTS (`users`) — One Centralized Login
-- ============================================================================
CREATE TABLE users (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    full_name VARCHAR(150) NOT NULL,
    username VARCHAR(100) NOT NULL UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role_id BIGINT UNSIGNED NOT NULL,
    department_id BIGINT UNSIGNED NULL,
    status ENUM('ACTIVE', 'INACTIVE', 'SUSPENDED') DEFAULT 'ACTIVE',
    last_login_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_user_role
        FOREIGN KEY (role_id) REFERENCES roles(id),
    CONSTRAINT fk_user_department
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL
);

-- ============================================================================
-- 4. CENTRAL MEDIA LIBRARY (`media_assets`)
-- Stores file paths & metadata; physical files are stored on server disk/S3
-- ============================================================================
CREATE TABLE media_assets (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    alt_text VARCHAR(255) NULL,
    media_category VARCHAR(100) DEFAULT 'General',
    file_name VARCHAR(255) NOT NULL,
    original_file_name VARCHAR(255) NULL,
    file_path VARCHAR(500) NOT NULL,
    file_type VARCHAR(50) NOT NULL,      -- JPG, PNG, WebP, PDF, DOCX, XLSX
    mime_type VARCHAR(100) NULL,
    file_size BIGINT UNSIGNED NOT NULL,  -- Size in bytes (Max 5MB images / 10MB docs)
    uploaded_by BIGINT UNSIGNED NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_media_uploader
        FOREIGN KEY (uploaded_by) REFERENCES users(id)
);

ALTER TABLE departments
    ADD CONSTRAINT fk_department_logo
    FOREIGN KEY (logo_media_id) REFERENCES media_assets(id) ON DELETE SET NULL;

-- ============================================================================
-- 5. CONTENT CATEGORIES (`categories`)
-- ============================================================================
CREATE TABLE categories (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    category_name VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    content_type ENUM(
        'NEWS',
        'ANNOUNCEMENT',
        'EVENT',
        'SERVICE',
        'TOURISM',
        'CULTURE',
        'DOCUMENT',
        'GALLERY',
        'INITIATIVE'
    ) NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    UNIQUE KEY uq_category_type_slug (content_type, slug)
);

-- ============================================================================
-- 6. UNIFIED PUBLISHABLE CONTENT TABLE (`contents`)
-- Supports the 3-Role Workflow: DRAFT -> PENDING_REVIEW -> PUBLISHED / RETURNED / REJECTED
-- ============================================================================
CREATE TABLE contents (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    slug VARCHAR(280) NOT NULL UNIQUE,
    summary TEXT,
    body LONGTEXT,
    content_type ENUM(
        'NEWS',
        'ANNOUNCEMENT',
        'EVENT',
        'SERVICE',
        'TOURISM',
        'CULTURE',
        'DOCUMENT',
        'INITIATIVE'
    ) NOT NULL,
    category_id BIGINT UNSIGNED NULL,
    department_id BIGINT UNSIGNED NULL,
    cover_media_id BIGINT UNSIGNED NULL,
    search_tags VARCHAR(255) NULL,
    priority_level ENUM('NORMAL', 'HIGH', 'URGENT') DEFAULT 'NORMAL',
    is_featured BOOLEAN DEFAULT FALSE,
    status ENUM(
        'DRAFT',
        'PENDING_REVIEW',
        'RETURNED',
        'REJECTED',
        'PUBLISHED',
        'ARCHIVED'
    ) DEFAULT 'DRAFT',
    created_by BIGINT UNSIGNED NOT NULL,
    published_by BIGINT UNSIGNED NULL,
    submitted_at DATETIME NULL,
    published_at DATETIME NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_content_category
        FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
    CONSTRAINT fk_content_department
        FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
    CONSTRAINT fk_content_cover_media
        FOREIGN KEY (cover_media_id) REFERENCES media_assets(id) ON DELETE SET NULL,
    CONSTRAINT fk_content_creator
        FOREIGN KEY (created_by) REFERENCES users(id),
    CONSTRAINT fk_content_publisher
        FOREIGN KEY (published_by) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_content_type_status (content_type, status),
    INDEX idx_published_date (published_at),
    INDEX idx_created_by (created_by)
);

-- ============================================================================
-- 7. MODULE-SPECIFIC EXTENSION TABLES (1-to-1 with `contents`)
-- ============================================================================

-- 7A. Official Announcements (`announcement_details`)
CREATE TABLE announcement_details (
    content_id BIGINT UNSIGNED PRIMARY KEY,
    expires_at DATETIME NULL,
    attachment_media_id BIGINT UNSIGNED NULL,
    CONSTRAINT fk_ann_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
    CONSTRAINT fk_ann_attachment
        FOREIGN KEY (attachment_media_id) REFERENCES media_assets(id) ON DELETE SET NULL
);

-- 7B. Official & Community Events (`event_details`)
CREATE TABLE event_details (
    content_id BIGINT UNSIGNED PRIMARY KEY,
    start_at DATETIME NOT NULL,
    end_at DATETIME NULL,
    venue VARCHAR(255) NOT NULL,
    location VARCHAR(255) NULL,
    organizing_department_id BIGINT UNSIGNED NULL,
    CONSTRAINT fk_event_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
    CONSTRAINT fk_event_organizer
        FOREIGN KEY (organizing_department_id) REFERENCES departments(id) ON DELETE SET NULL
);

-- 7C. Citizen Public Services & Pre-Visit Checklists (`service_details`)
CREATE TABLE service_details (
    content_id BIGINT UNSIGNED PRIMARY KEY,
    responsible_department_id BIGINT UNSIGNED NOT NULL,
    service_fee VARCHAR(100) DEFAULT 'Free of Charge',
    processing_time VARCHAR(100) DEFAULT 'Same Day',
    eligibility TEXT,
    required_documents TEXT NOT NULL,
    procedure_steps LONGTEXT NOT NULL,
    service_location VARCHAR(255),
    contact_phone VARCHAR(50),
    application_form_media_id BIGINT UNSIGNED NULL,
    CONSTRAINT fk_srv_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
    CONSTRAINT fk_srv_department
        FOREIGN KEY (responsible_department_id) REFERENCES departments(id),
    CONSTRAINT fk_srv_form
        FOREIGN KEY (application_form_media_id) REFERENCES media_assets(id) ON DELETE SET NULL
);

-- 7D. Tourism Destinations (`tourism_details`)
CREATE TABLE tourism_details (
    content_id BIGINT UNSIGNED PRIMARY KEY,
    location VARCHAR(255) NOT NULL,
    latitude DECIMAL(10,7) NULL,
    longitude DECIMAL(10,7) NULL,
    visitor_highlights TEXT,
    historical_information LONGTEXT,
    visiting_information TEXT,
    CONSTRAINT fk_tourism_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE
);

-- 7E. Culture, Traditions & Heritage (`culture_details`)
CREATE TABLE culture_details (
    content_id BIGINT UNSIGNED PRIMARY KEY,
    culture_type ENUM('CULTURE', 'HISTORY') DEFAULT 'CULTURE',
    location VARCHAR(255) NULL,
    highlights TEXT,
    historical_information LONGTEXT,
    CONSTRAINT fk_culture_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE
);

-- 7F. Downloadable Public Documents (`document_details`)
CREATE TABLE document_details (
    content_id BIGINT UNSIGNED PRIMARY KEY,
    file_media_id BIGINT UNSIGNED NOT NULL,
    document_reference VARCHAR(100) NULL,
    CONSTRAINT fk_doc_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
    CONSTRAINT fk_doc_file
        FOREIGN KEY (file_media_id) REFERENCES media_assets(id)
);

-- 7F-2. Zone Strategic Initiatives (`initiative_details` — 1-to-1 with `contents`)
CREATE TABLE initiative_details (
    content_id BIGINT UNSIGNED PRIMARY KEY,
    location VARCHAR(255) NOT NULL DEFAULT 'Zone-Wide (All 13 Woredas & Hosaena)',
    implementation_status ENUM('PLANNING', 'ONGOING', 'COMPLETED') DEFAULT 'ONGOING',
    start_date DATE NULL,
    target_completion VARCHAR(100) NULL,
    key_metrics VARCHAR(255) NULL,
    impact_highlights TEXT NULL,
    CONSTRAINT fk_initiative_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE
);

-- 7G. Supporting Gallery & Attachments Junction (`content_media`)
CREATE TABLE content_media (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    content_id BIGINT UNSIGNED NOT NULL,
    media_id BIGINT UNSIGNED NOT NULL,
    usage_type ENUM('COVER', 'GALLERY', 'ATTACHMENT') DEFAULT 'GALLERY',
    sort_order INT DEFAULT 0,
    CONSTRAINT fk_cm_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
    CONSTRAINT fk_cm_media
        FOREIGN KEY (media_id) REFERENCES media_assets(id) ON DELETE CASCADE
);

-- ============================================================================
-- 8. APPROVER WORKFLOW DECISIONS (`content_reviews`)
-- Stores Approver decisions: APPROVED, RETURNED (with mandatory note), REJECTED
-- ============================================================================
CREATE TABLE content_reviews (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    content_id BIGINT UNSIGNED NOT NULL,
    reviewer_id BIGINT UNSIGNED NOT NULL,
    decision ENUM('APPROVED', 'RETURNED', 'REJECTED') NOT NULL,
    comment TEXT NULL,
    reviewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_review_content
        FOREIGN KEY (content_id) REFERENCES contents(id) ON DELETE CASCADE,
    CONSTRAINT fk_review_user
        FOREIGN KEY (reviewer_id) REFERENCES users(id),
    INDEX idx_content_review (content_id, reviewed_at)
);

-- ============================================================================
-- 9. CITIZEN FEEDBACK & INQUIRIES (`feedback`)
-- Supports Anonymous-First Citizen Submissions + Reference Tracking Code
-- ============================================================================
CREATE TABLE feedback (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    reference_code VARCHAR(30) NOT NULL UNIQUE, -- e.g. HZ-FDB-9041
    target_department_id BIGINT UNSIGNED NULL,
    category ENUM('GENERAL_INQUIRY', 'SUGGESTION', 'COMPLAINT', 'OTHER') DEFAULT 'GENERAL_INQUIRY',
    subject VARCHAR(255) NOT NULL,
    message TEXT NOT NULL,
    citizen_contact VARCHAR(150) DEFAULT 'Anonymous Citizen',
    status ENUM('NEW', 'UNDER_REVIEW', 'RESPONDED', 'CLOSED') DEFAULT 'NEW',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_feedback_department
        FOREIGN KEY (target_department_id) REFERENCES departments(id) ON DELETE SET NULL
);

-- ============================================================================
-- 10. IMMUTABLE SYSTEM AUDIT LOGS (`audit_logs`)
-- ============================================================================
CREATE TABLE audit_logs (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id BIGINT UNSIGNED NULL,
    action VARCHAR(150) NOT NULL,
    target_type VARCHAR(100) NULL,
    target_id BIGINT UNSIGNED NULL,
    target_title VARCHAR(255) NULL,
    details JSON NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_audit_user
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
    INDEX idx_audit_user_date (user_id, created_at)
);

-- ============================================================================
-- 11. SIMPLIFIED SUPER ADMIN PORTAL SETTINGS (`portal_settings`)
-- Stores strictly: Portal Name, Official Logo, Contact Details & Description
-- ============================================================================
CREATE TABLE portal_settings (
    id TINYINT UNSIGNED PRIMARY KEY DEFAULT 1,
    portal_name VARCHAR(200) NOT NULL DEFAULT 'Hadiya Zone Administration Official Portal',
    portal_description TEXT NOT NULL,
    logo_media_id BIGINT UNSIGNED NULL,
    contact_email VARCHAR(150) NOT NULL DEFAULT 'info@hadiyazone.gov.et',
    contact_phone VARCHAR(50) NOT NULL DEFAULT '+251 46 555 2000',
    secondary_phone VARCHAR(50) NULL DEFAULT '+251 46 555 2101',
    contact_address VARCHAR(255) NOT NULL DEFAULT 'Main Administration Plaza, Hosaena, Central Ethiopia Regional State',
    updated_by BIGINT UNSIGNED NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_single_row CHECK (id = 1),
    CONSTRAINT fk_settings_logo
        FOREIGN KEY (logo_media_id) REFERENCES media_assets(id) ON DELETE SET NULL,
    CONSTRAINT fk_settings_updater
        FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
);

-- ============================================================================
-- 12. INITIAL SEED DATA (ROLES, PERMISSIONS & DEFAULT PORTAL SETTINGS)
-- ============================================================================
INSERT INTO roles (role_name, description) VALUES
('SUPER_ADMIN', 'Full system control, user management, and portal settings'),
('EDITOR', 'Creates content, uploads media/documents, and submits for review'),
('APPROVER', 'Reviews submitted content and authorizes publication');

INSERT INTO permissions (permission_name, description) VALUES
('manage_users', 'Create, edit, and deactivate administrator accounts'),
('manage_roles', 'Assign roles and view permission matrix'),
('manage_settings', 'Update portal name, logo, contact details, and description'),
('manage_offices', 'Create and update government office directory'),
('create_content', 'Create news, announcements, events, services, and tourism items'),
('edit_content', 'Edit own drafts and returned submissions'),
('submit_content', 'Submit content to PENDING_REVIEW queue'),
('review_content', 'Inspect pending submissions in read-only review desk'),
('publish_content', 'Approve and publish content or return/reject with reason'),
('manage_feedback', 'View and update citizen feedback status'),
('manage_media', 'Upload and manage images and PDF files in Media Library'),
('view_audit_logs', 'Inspect system-wide administrative activity logs');

-- Super Admin receives all permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.role_name = 'SUPER_ADMIN';

-- Editor receives content creation, submission, and media permissions
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.role_name = 'EDITOR'
  AND p.permission_name IN ('create_content', 'edit_content', 'submit_content', 'manage_media');

-- Approver receives content inspection and publication authority
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r JOIN permissions p
WHERE r.role_name = 'APPROVER'
  AND p.permission_name IN ('review_content', 'publish_content');

-- Seed Single Row in `portal_settings`
INSERT INTO portal_settings (
    id,
    portal_name,
    portal_description,
    contact_email,
    contact_phone,
    secondary_phone,
    contact_address
) VALUES (
    1,
    'Hadiya Zone Administration Official Portal',
    'Official government information, public services, and digital administration platform of Hadiya Zone.',
    'info@hadiyazone.gov.et',
    '+251 46 555 2000',
    '+251 46 555 2101',
    'Main Administration Plaza, Hosaena, Central Ethiopia Regional State'
);

-- ============================================================================
-- 13. INITIAL DEPARTMENTS, CATEGORIES & 3 ROLE DEMO ACCOUNTS
-- Default Password for all 3 accounts (if using /api/auth/seed): Hadiya@2026
-- ============================================================================
INSERT INTO departments (office_name, slug, sector_category, head_name, description, responsibilities, address, phone, email)
VALUES
('Zone Communication Affairs', 'zone-communication-affairs', 'Administrative Sector', 'W/ro Tigist Lombo', 'Official government communication and public relations office of Hadiya Zone.', 'Publish verified zone news\nCoordinate official public notices', 'Main Administration Plaza, Hosaena', '+251 46 555 2010', 'comm@hadiyazone.gov.et'),
('Agriculture & Natural Resources Department', 'agriculture-natural-resources', 'Economic Sector', 'Ato Tesfaye Ergano', 'Leads crop productivity, highland irrigation, livestock health, and soil conservation.', 'Coordinate seasonal fertilizer distribution\nDevelop small-scale irrigation schemes', 'Sector Complex Block A, Hosaena', '+251 46 555 2101', 'agriculture@hadiyazone.gov.et'),
('Trade, Industry & Market Development Department', 'trade-industry-market-development', 'Economic Sector', 'W/ro Aster Lombo', 'Administers commercial registration, trade licensing, and market linkage.', 'Issue and renew commercial trade licenses\nFacilitate agro-processing investment', 'Main Administration Plaza, 2nd Floor, Hosaena', '+251 46 555 2144', 'trade@hadiyazone.gov.et');

INSERT INTO categories (category_name, slug, content_type) VALUES
('Development', 'development', 'NEWS'),
('Administration', 'administration', 'NEWS'),
('Education', 'education', 'NEWS'),
('Health', 'health', 'NEWS'),
('Agriculture', 'agriculture', 'NEWS'),
('Public Notice', 'public-notice', 'ANNOUNCEMENT'),
('Procurement Bid', 'procurement-bid', 'ANNOUNCEMENT'),
('Official Reports', 'official-reports', 'DOCUMENT'),
('Government Forms', 'government-forms', 'DOCUMENT'),
('Urban Corridor (Corridor Lmat)', 'urban-corridor-lmat', 'INITIATIVE'),
('Rural Corridor Development', 'rural-corridor-development', 'INITIATIVE'),
('Green Legacy', 'green-legacy', 'INITIATIVE'),
('Agricultural Transformation', 'agricultural-transformation', 'INITIATIVE');

-- ============================================================================
-- 13B. NON-BREAKING MIGRATION SCRIPT (Run if your database is already created)
-- ============================================================================
-- ALTER TABLE categories MODIFY COLUMN content_type ENUM('NEWS','ANNOUNCEMENT','EVENT','SERVICE','TOURISM','CULTURE','DOCUMENT','GALLERY','INITIATIVE') NOT NULL;
-- ALTER TABLE contents MODIFY COLUMN content_type ENUM('NEWS','ANNOUNCEMENT','EVENT','SERVICE','TOURISM','CULTURE','DOCUMENT','INITIATIVE') NOT NULL;

-- ============================================================================
-- 14. HOW TO CREATE THE SUPER ADMIN, EDITOR & APPROVER ACCOUNTS
-- Easiest Option: While `node server.js` is running, open your browser and visit:
--   http://localhost:5000/api/auth/seed
-- It will automatically hash "Hadiya@2026" with bcrypt and insert:
--   1. SUPER_ADMIN -> superadmin@hadiyazone.gov.et (Password: Hadiya@2026)
--   2. EDITOR      -> editor@hadiyazone.gov.et     (Password: Hadiya@2026)
--   3. APPROVER    -> approver@hadiyazone.gov.et   (Password: Hadiya@2026)
-- ============================================================================