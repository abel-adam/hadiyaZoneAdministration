-- ============================================================================
-- HADIYA ZONE ADMINISTRATION OFFICIAL PORTAL
-- Consolidated MySQL 8.0+ Schema & Essential System Bootstrap Data
-- Single-file setup: import directly into MySQL (no separate migrations needed).
-- Default Super Admin: superadmin@hadiyazone.gov.et / Hadiya@2026
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `hadiyaZoneAdministration`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_0900_ai_ci;

USE `hadiyaZoneAdministration`;

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS `about_section_translations`;
DROP TABLE IF EXISTS `about_sections`;
CREATE TABLE `about_sections` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `section_key` varchar(100) NOT NULL,
  `layout_type` enum('IMAGE_RIGHT','IMAGE_LEFT','SPLIT_TWO_COLUMN','TEXT_ONLY') NOT NULL DEFAULT 'IMAGE_RIGHT',
  `sort_order` int NOT NULL DEFAULT '0',
  `eyebrow` varchar(120) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `body` longtext NOT NULL,
  `secondary_eyebrow` varchar(120) DEFAULT NULL,
  `secondary_title` varchar(255) DEFAULT NULL,
  `secondary_body` longtext,
  `highlights_json` json DEFAULT NULL,
  `links_json` json DEFAULT NULL,
  `cover_media_id` bigint unsigned DEFAULT NULL,
  `fallback_image_url` varchar(500) DEFAULT NULL,
  `status` enum('PUBLISHED','DRAFT') NOT NULL DEFAULT 'PUBLISHED',
  `created_by` bigint unsigned DEFAULT NULL,
  `updated_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_about_section_key` (`section_key`),
  KEY `fk_about_cover_media` (`cover_media_id`),
  KEY `idx_about_status_order` (`status`,`sort_order`),
  CONSTRAINT `fk_about_cover_media` FOREIGN KEY (`cover_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_about_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_about_updater` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE `about_section_translations` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `about_section_id` bigint unsigned NOT NULL,
  `lang_code` enum('am','hdy') NOT NULL,
  `eyebrow` varchar(120) DEFAULT NULL,
  `title` varchar(255) NOT NULL DEFAULT '',
  `body` longtext,
  `secondary_eyebrow` varchar(120) DEFAULT NULL,
  `secondary_title` varchar(255) DEFAULT NULL,
  `secondary_body` longtext,
  `highlights_json` json DEFAULT NULL,
  `links_json` json DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_about_trans_lang` (`about_section_id`,`lang_code`),
  CONSTRAINT `fk_about_trans_section` FOREIGN KEY (`about_section_id`) REFERENCES `about_sections` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `announcement_details`;
CREATE TABLE `announcement_details` (
  `content_id` bigint unsigned NOT NULL,
  `announcement_kind` enum('GENERAL_NOTICE','PROCUREMENT_BID','JOB_VACANCY','DIRECTIVE') NOT NULL DEFAULT 'GENERAL_NOTICE',
  `expires_at` datetime DEFAULT NULL,
  `bid_reference` varchar(100) DEFAULT NULL,
  `bid_closing_at` datetime DEFAULT NULL,
  `bid_opening_at` datetime DEFAULT NULL,
  `opened_at` datetime DEFAULT NULL,
  `opened_by` bigint unsigned DEFAULT NULL,
  `estimated_budget` varchar(100) DEFAULT NULL,
  `procurement_method` varchar(100) DEFAULT NULL,
  `awardee_name` varchar(200) DEFAULT NULL,
  `awarded_at` datetime DEFAULT NULL,
  `award_notes` text,
  `award_status` enum('DRAFT','PUBLISHED','OPEN','CLOSED','UNDER_EVALUATION','AWARDED','CANCELLED') DEFAULT 'OPEN',
  `attachment_media_id` bigint unsigned DEFAULT NULL,
  `qr_verification_hash` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`content_id`),
  KEY `fk_ann_attachment` (`attachment_media_id`),
  KEY `fk_ann_opener` (`opened_by`),
  KEY `idx_ann_kind_status_closing` (`announcement_kind`,`award_status`,`bid_closing_at`),
  KEY `idx_ann_bid_ref` (`bid_reference`),
  CONSTRAINT `fk_ann_attachment` FOREIGN KEY (`attachment_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ann_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ann_opener` FOREIGN KEY (`opened_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `appointment_responses`;
CREATE TABLE `appointment_responses` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `appointment_id` bigint unsigned NOT NULL,
  `responder_id` bigint unsigned DEFAULT NULL,
  `response_text` text NOT NULL,
  `is_public` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_ar_appointment` (`appointment_id`),
  KEY `fk_ar_responder` (`responder_id`),
  CONSTRAINT `fk_ar_appointment` FOREIGN KEY (`appointment_id`) REFERENCES `appointments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_ar_responder` FOREIGN KEY (`responder_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `appointments`;
CREATE TABLE `appointments` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `confirmation_code` varchar(30) NOT NULL,
  `service_request_id` bigint unsigned DEFAULT NULL,
  `department_id` bigint unsigned NOT NULL,
  `service_content_id` bigint unsigned DEFAULT NULL,
  `woreda_id` bigint unsigned DEFAULT NULL,
  `citizen_name` varchar(150) NOT NULL,
  `citizen_phone` varchar(40) NOT NULL,
  `phone_last9` varchar(9) DEFAULT NULL,
  `citizen_email` varchar(150) DEFAULT NULL,
  `national_or_kebele_id` varchar(80) DEFAULT NULL,
  `fayda_fin` varchar(24) DEFAULT NULL,
  `fayda_verification_status` enum('UNVERIFIED','PENDING_FAYDA_SYNC','FORMAT_VALIDATED','VERIFIED') NOT NULL DEFAULT 'UNVERIFIED',
  `appointment_date` date NOT NULL,
  `time_slot` enum('08:30-10:00','10:30-12:00','13:30-15:00','15:30-17:00') NOT NULL,
  `purpose` varchar(255) DEFAULT NULL,
  `citizen_notes` text,
  `status` enum('BOOKED','CHECKED_IN','IN_SERVICE','COMPLETED','CANCELLED','NO_SHOW','RESCHEDULED') NOT NULL DEFAULT 'BOOKED',
  `rescheduled_from_id` bigint unsigned DEFAULT NULL,
  `reschedule_count` tinyint unsigned NOT NULL DEFAULT '0',
  `handled_by` bigint unsigned DEFAULT NULL,
  `notes` text,
  `responded_at` datetime DEFAULT NULL,
  `checked_in_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `confirmation_code` (`confirmation_code`),
  KEY `fk_apt_sr` (`service_request_id`),
  KEY `fk_apt_srv` (`service_content_id`),
  KEY `fk_apt_handler` (`handled_by`),
  KEY `idx_apt_dept_slot` (`department_id`,`appointment_date`,`time_slot`,`status`),
  KEY `fk_apt_woreda` (`woreda_id`),
  KEY `idx_apt_status_date` (`status`,`appointment_date`),
  KEY `idx_apt_recovery` (`citizen_phone`,`citizen_email`),
  KEY `idx_apt_phone_last9` (`phone_last9`),
  CONSTRAINT `fk_apt_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`),
  CONSTRAINT `fk_apt_handler` FOREIGN KEY (`handled_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_apt_sr` FOREIGN KEY (`service_request_id`) REFERENCES `service_requests` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_apt_srv` FOREIGN KEY (`service_content_id`) REFERENCES `contents` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_apt_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `audit_logs`;
CREATE TABLE `audit_logs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned DEFAULT NULL,
  `action` varchar(150) NOT NULL,
  `target_type` varchar(100) DEFAULT NULL,
  `target_id` bigint unsigned DEFAULT NULL,
  `target_title` varchar(255) DEFAULT NULL,
  `details` json DEFAULT NULL,
  `ip_address` varchar(64) DEFAULT NULL,
  `user_agent` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_audit_user_date` (`user_id`,`created_at`),
  KEY `idx_audit_target` (`target_type`,`target_id`),
  KEY `idx_audit_created` (`created_at`),
  CONSTRAINT `fk_audit_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `bid_submissions`;
CREATE TABLE `bid_submissions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_code` varchar(30) NOT NULL,
  `announcement_content_id` bigint unsigned NOT NULL,
  `company_name` varchar(200) NOT NULL,
  `tin_number` varchar(60) NOT NULL,
  `trade_license_no` varchar(80) NOT NULL,
  `trade_license_expiry` date DEFAULT NULL,
  `tax_clearance_ref` varchar(120) DEFAULT NULL,
  `tax_clearance_expiry` date DEFAULT NULL,
  `vendor_category` enum('WORKS_CONSTRUCTION','GOODS_SUPPLY','CONSULTANCY','SERVICES') NOT NULL DEFAULT 'WORKS_CONSTRUCTION',
  `contact_person` varchar(150) NOT NULL,
  `contact_email` varchar(150) NOT NULL,
  `contact_phone` varchar(40) NOT NULL,
  `phone_last9` varchar(9) DEFAULT NULL,
  `fayda_fin` varchar(24) DEFAULT NULL,
  `fayda_verification_status` enum('UNVERIFIED','PENDING_FAYDA_SYNC','FORMAT_VALIDATED','VERIFIED') NOT NULL DEFAULT 'UNVERIFIED',
  `woreda_id` bigint unsigned DEFAULT NULL,
  `proposed_amount` varchar(100) NOT NULL,
  `proposed_amount_numeric` decimal(15,2) DEFAULT NULL,
  `bid_security_ref` varchar(120) DEFAULT NULL,
  `delivery_timeline` varchar(120) DEFAULT NULL,
  `technical_summary` text NOT NULL,
  `technical_original_name` varchar(255) NOT NULL,
  `technical_stored_name` varchar(255) NOT NULL,
  `technical_mime_type` varchar(120) DEFAULT NULL,
  `technical_size` bigint unsigned NOT NULL DEFAULT '0',
  `financial_original_name` varchar(255) DEFAULT NULL,
  `financial_stored_name` varchar(255) DEFAULT NULL,
  `financial_mime_type` varchar(120) DEFAULT NULL,
  `financial_size` bigint unsigned DEFAULT NULL,
  `qr_verification_hash` varchar(64) NOT NULL,
  `status` enum('SUBMITTED','UNDER_EVALUATION','TECHNICAL_QUALIFIED','SHORTLISTED','AWARDED','NOT_SELECTED','DISQUALIFIED') NOT NULL DEFAULT 'SUBMITTED',
  `evaluator_remarks` text,
  `evaluated_by` bigint unsigned DEFAULT NULL,
  `opened_at` datetime DEFAULT NULL,
  `submitted_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `reference_code` (`reference_code`),
  UNIQUE KEY `uq_bid_tender_tin` (`announcement_content_id`,`tin_number`),
  KEY `fk_bid_woreda` (`woreda_id`),
  KEY `fk_bid_evaluator` (`evaluated_by`),
  KEY `idx_bid_status` (`status`,`submitted_at`),
  KEY `idx_bid_phone_last9` (`phone_last9`),
  CONSTRAINT `fk_bid_announcement` FOREIGN KEY (`announcement_content_id`) REFERENCES `contents` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_bid_evaluator` FOREIGN KEY (`evaluated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_bid_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `categories`;
CREATE TABLE `categories` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `category_name` varchar(100) NOT NULL,
  `slug` varchar(120) NOT NULL,
  `content_type` enum('NEWS','ANNOUNCEMENT','EVENT','SERVICE','TOURISM','CULTURE','DOCUMENT','GALLERY','INITIATIVE') NOT NULL,
  `is_active` tinyint(1) DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_category_type_slug` (`content_type`,`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `categories` (`id`, `category_name`, `slug`, `content_type`, `is_active`) VALUES
(1, 'Development', 'development', 'NEWS', 1),
(2, 'Administration', 'administration', 'NEWS', 1),
(3, 'Education', 'education', 'NEWS', 1),
(4, 'Health', 'health', 'NEWS', 1),
(5, 'Agriculture', 'agriculture', 'NEWS', 1),
(6, 'Public Notice', 'public-notice', 'ANNOUNCEMENT', 1),
(7, 'Procurement Bid', 'procurement-bid', 'ANNOUNCEMENT', 1),
(8, 'Official Reports', 'official-reports', 'DOCUMENT', 1),
(9, 'Government Forms', 'government-forms', 'DOCUMENT', 1),
(10, 'Urban Corridor (Corridor Lmat)', 'urban-corridor-lmat', 'INITIATIVE', 1),
(11, 'Rural Corridor Development', 'rural-corridor-development', 'INITIATIVE', 1),
(12, 'Green Legacy', 'green-legacy', 'INITIATIVE', 1),
(13, 'Agricultural Transformation', 'agricultural-transformation', 'INITIATIVE', 1),
(14, 'Trade & Economic Services', 'economic-services', 'SERVICE', 1),
(15, 'Administrative & Civil Services', 'admin-services', 'SERVICE', 1),
(16, 'Civic Forums', 'civic-forums', 'EVENT', 1),
(17, 'Cultural Festivals', 'cultural-festivals', 'EVENT', 1),
(18, 'Heritage Sites', 'heritage-sites', 'TOURISM', 1),
(19, 'Eco-Tourism', 'eco-tourism', 'TOURISM', 1);

DROP TABLE IF EXISTS `content_media`;
CREATE TABLE `content_media` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `content_id` bigint unsigned NOT NULL,
  `media_id` bigint unsigned NOT NULL,
  `usage_type` enum('COVER','GALLERY','ATTACHMENT') DEFAULT 'GALLERY',
  `sort_order` int DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `fk_cm_content` (`content_id`),
  KEY `fk_cm_media` (`media_id`),
  CONSTRAINT `fk_cm_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_cm_media` FOREIGN KEY (`media_id`) REFERENCES `media_assets` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `content_reviews`;
CREATE TABLE `content_reviews` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `content_id` bigint unsigned NOT NULL,
  `reviewer_id` bigint unsigned DEFAULT NULL,
  `decision` enum('APPROVED','RETURNED','REJECTED') NOT NULL,
  `comment` text,
  `reviewed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_review_user` (`reviewer_id`),
  KEY `idx_content_review` (`content_id`,`reviewed_at`),
  CONSTRAINT `fk_review_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_review_user` FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `content_translations`;
CREATE TABLE `content_translations` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `content_id` bigint unsigned NOT NULL,
  `lang_code` enum('am','hdy') NOT NULL,
  `title` varchar(255) NOT NULL,
  `summary` text,
  `body` longtext,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_ct_content_lang` (`content_id`,`lang_code`),
  CONSTRAINT `fk_ct_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `contents`;
CREATE TABLE `contents` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(255) NOT NULL,
  `slug` varchar(280) NOT NULL,
  `summary` text,
  `body` longtext,
  `content_type` enum('NEWS','ANNOUNCEMENT','EVENT','SERVICE','TOURISM','CULTURE','DOCUMENT','INITIATIVE') NOT NULL,
  `category_id` bigint unsigned DEFAULT NULL,
  `department_id` bigint unsigned DEFAULT NULL,
  `woreda_id` bigint unsigned DEFAULT NULL,
  `cover_media_id` bigint unsigned DEFAULT NULL,
  `search_tags` varchar(255) DEFAULT NULL,
  `priority_level` enum('NORMAL','HIGH','URGENT') DEFAULT 'NORMAL',
  `is_featured` tinyint(1) DEFAULT '0',
  `status` enum('DRAFT','PENDING_REVIEW','RETURNED','REJECTED','PUBLISHED','ARCHIVED') DEFAULT 'DRAFT',
  `created_by` bigint unsigned DEFAULT NULL,
  `published_by` bigint unsigned DEFAULT NULL,
  `submitted_at` datetime DEFAULT NULL,
  `published_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `fk_content_category` (`category_id`),
  KEY `fk_content_department` (`department_id`),
  KEY `fk_content_cover_media` (`cover_media_id`),
  KEY `fk_content_publisher` (`published_by`),
  KEY `idx_content_type_status` (`content_type`,`status`),
  KEY `idx_published_date` (`published_at`),
  KEY `idx_created_by` (`created_by`),
  KEY `fk_content_woreda` (`woreda_id`),
  FULLTEXT KEY `ft_contents_search` (`title`,`summary`,`body`,`search_tags`),
  CONSTRAINT `fk_content_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_content_cover_media` FOREIGN KEY (`cover_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_content_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_content_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_content_publisher` FOREIGN KEY (`published_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_content_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `culture_details`;
CREATE TABLE `culture_details` (
  `content_id` bigint unsigned NOT NULL,
  `culture_type` enum('CULTURE','HISTORY') DEFAULT 'CULTURE',
  `location` varchar(255) DEFAULT NULL,
  `highlights` text,
  `historical_information` longtext,
  PRIMARY KEY (`content_id`),
  CONSTRAINT `fk_culture_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `departments`;
CREATE TABLE `departments` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `office_name` varchar(200) NOT NULL,
  `slug` varchar(220) NOT NULL,
  `sector_category` varchar(100) DEFAULT NULL,
  `head_name` varchar(150) DEFAULT NULL,
  `description` text,
  `responsibilities` text,
  `address` varchar(255) DEFAULT NULL,
  `phone` varchar(30) DEFAULT NULL,
  `email` varchar(150) DEFAULT NULL,
  `logo_media_id` bigint unsigned DEFAULT NULL,
  `status` enum('ACTIVE','INACTIVE') DEFAULT 'ACTIVE',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`),
  KEY `fk_department_logo` (`logo_media_id`),
  FULLTEXT KEY `ft_departments_search` (`office_name`,`description`,`responsibilities`),
  CONSTRAINT `fk_department_logo` FOREIGN KEY (`logo_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `document_details`;
CREATE TABLE `document_details` (
  `content_id` bigint unsigned NOT NULL,
  `file_media_id` bigint unsigned NOT NULL,
  `document_reference` varchar(100) DEFAULT NULL,
  `qr_verification_hash` varchar(64) DEFAULT NULL,
  PRIMARY KEY (`content_id`),
  KEY `fk_doc_file` (`file_media_id`),
  CONSTRAINT `fk_doc_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_doc_file` FOREIGN KEY (`file_media_id`) REFERENCES `media_assets` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `document_verifications`;
CREATE TABLE `document_verifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `verification_code` varchar(40) NOT NULL,
  `entity_type` enum('CONTENT_DOCUMENT','ANNOUNCEMENT_NOTICE','TENDER_AWARD','SERVICE_RECEIPT','APPOINTMENT_SLIP','VACANCY_RECEIPT','BID_RECEIPT') NOT NULL,
  `entity_id` bigint unsigned NOT NULL,
  `reference_code` varchar(60) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `issuing_department_id` bigint unsigned DEFAULT NULL,
  `document_hash` varchar(64) NOT NULL,
  `status` enum('VALID','REVOKED','SUPERSEDED') NOT NULL DEFAULT 'VALID',
  `issued_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `expires_at` datetime DEFAULT NULL,
  `metadata` json DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `verification_code` (`verification_code`),
  UNIQUE KEY `uq_dv_entity` (`entity_type`,`entity_id`),
  KEY `idx_dv_hash` (`document_hash`),
  KEY `idx_dv_ref` (`reference_code`),
  KEY `fk_dv_dept` (`issuing_department_id`),
  CONSTRAINT `fk_dv_dept` FOREIGN KEY (`issuing_department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `event_details`;
CREATE TABLE `event_details` (
  `content_id` bigint unsigned NOT NULL,
  `start_at` datetime NOT NULL,
  `end_at` datetime DEFAULT NULL,
  `venue` varchar(255) NOT NULL,
  `location` varchar(255) DEFAULT NULL,
  `organizing_department_id` bigint unsigned DEFAULT NULL,
  PRIMARY KEY (`content_id`),
  KEY `fk_event_organizer` (`organizing_department_id`),
  CONSTRAINT `fk_event_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_event_organizer` FOREIGN KEY (`organizing_department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `feedback`;
CREATE TABLE `feedback` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_code` varchar(30) NOT NULL,
  `target_department_id` bigint unsigned DEFAULT NULL,
  `woreda_id` bigint unsigned DEFAULT NULL,
  `category` enum('GENERAL_INQUIRY','SUGGESTION','COMPLAINT','OTHER') DEFAULT 'GENERAL_INQUIRY',
  `subject` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `citizen_contact` varchar(150) DEFAULT 'Anonymous Citizen',
  `citizen_name` varchar(150) DEFAULT NULL,
  `citizen_phone` varchar(40) DEFAULT NULL,
  `phone_last9` varchar(9) DEFAULT NULL,
  `citizen_email` varchar(150) DEFAULT NULL,
  `fayda_fin` varchar(24) DEFAULT NULL,
  `fayda_verification_status` enum('UNVERIFIED','PENDING_FAYDA_SYNC','FORMAT_VALIDATED','VERIFIED') NOT NULL DEFAULT 'UNVERIFIED',
  `is_anonymous` tinyint(1) NOT NULL DEFAULT '0',
  `status` enum('NEW','UNDER_REVIEW','RESPONDED','CLOSED') DEFAULT 'NEW',
  `sla_due_at` datetime DEFAULT NULL,
  `responded_at` datetime DEFAULT NULL,
  `escalated_at` datetime DEFAULT NULL,
  `escalation_level` tinyint unsigned NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `reference_code` (`reference_code`),
  KEY `fk_feedback_department` (`target_department_id`),
  KEY `fk_feedback_woreda` (`woreda_id`),
  KEY `idx_feedback_recovery` (`citizen_phone`,`citizen_email`),
  KEY `idx_fb_status_sla` (`status`,`sla_due_at`),
  KEY `idx_fb_dept_status` (`target_department_id`,`status`),
  KEY `idx_fdb_phone_last9` (`phone_last9`),
  CONSTRAINT `fk_feedback_department` FOREIGN KEY (`target_department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_feedback_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `feedback_responses`;
CREATE TABLE `feedback_responses` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `feedback_id` bigint unsigned NOT NULL,
  `responder_id` bigint unsigned DEFAULT NULL,
  `response_text` text NOT NULL,
  `is_public` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_fr_feedback` (`feedback_id`),
  KEY `fk_fr_responder` (`responder_id`),
  CONSTRAINT `fk_fr_feedback` FOREIGN KEY (`feedback_id`) REFERENCES `feedback` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_fr_responder` FOREIGN KEY (`responder_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `initiative_details`;
CREATE TABLE `initiative_details` (
  `content_id` bigint unsigned NOT NULL,
  `location` varchar(255) NOT NULL DEFAULT 'Zone-Wide (All 13 Woredas & Hosaena)',
  `implementation_status` enum('PLANNING','ONGOING','COMPLETED') DEFAULT 'ONGOING',
  `start_date` date DEFAULT NULL,
  `target_completion` varchar(100) DEFAULT NULL,
  `allocated_budget` varchar(100) DEFAULT NULL,
  `disbursed_budget` varchar(100) DEFAULT NULL,
  `progress_percent` tinyint unsigned NOT NULL DEFAULT '0',
  `contractor_or_lead` varchar(200) DEFAULT NULL,
  `funding_source` varchar(150) DEFAULT NULL,
  `key_metrics` varchar(255) DEFAULT NULL,
  `impact_highlights` text,
  PRIMARY KEY (`content_id`),
  CONSTRAINT `fk_initiative_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `media_assets`;
CREATE TABLE `media_assets` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `title` varchar(200) NOT NULL,
  `alt_text` varchar(255) DEFAULT NULL,
  `media_category` varchar(100) DEFAULT 'General',
  `is_public_gallery` tinyint(1) NOT NULL DEFAULT '0',
  `file_name` varchar(255) NOT NULL,
  `original_file_name` varchar(255) DEFAULT NULL,
  `file_path` varchar(500) NOT NULL,
  `file_type` varchar(50) NOT NULL,
  `mime_type` varchar(100) DEFAULT NULL,
  `file_size` bigint unsigned NOT NULL,
  `uploaded_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_media_uploader` (`uploaded_by`),
  CONSTRAINT `fk_media_uploader` FOREIGN KEY (`uploaded_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `notification_outbox`;
CREATE TABLE `notification_outbox` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `channel` enum('SMS','EMAIL') NOT NULL,
  `recipient` varchar(160) NOT NULL,
  `reference_code` varchar(40) NOT NULL,
  `entity_type` varchar(40) NOT NULL,
  `event_status` varchar(40) NOT NULL,
  `subject` varchar(200) DEFAULT NULL,
  `message_body` text NOT NULL,
  `status` enum('PENDING','SENT','FAILED','SKIPPED_UNCONFIGURED') NOT NULL DEFAULT 'PENDING',
  `attempts` int unsigned NOT NULL DEFAULT '0',
  `provider_message_id` varchar(120) DEFAULT NULL,
  `error_message` varchar(500) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `sent_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_notif_status` (`status`,`created_at`),
  KEY `idx_notif_ref` (`reference_code`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `office_holiday_blocks`;
CREATE TABLE `office_holiday_blocks` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `department_id` bigint unsigned DEFAULT NULL,
  `holiday_date` date NOT NULL,
  `reason` varchar(200) NOT NULL,
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ohb_date` (`holiday_date`,`department_id`),
  KEY `fk_ohb_dept` (`department_id`),
  KEY `fk_ohb_creator` (`created_by`),
  CONSTRAINT `fk_ohb_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_ohb_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `office_slot_configs`;
CREATE TABLE `office_slot_configs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `department_id` bigint unsigned NOT NULL,
  `time_slot` enum('08:30-10:00','10:30-12:00','13:30-15:00','15:30-17:00') NOT NULL,
  `capacity` tinyint unsigned NOT NULL DEFAULT '4',
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_osc_dept_slot` (`department_id`,`time_slot`),
  CONSTRAINT `fk_osc_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `password_reset_requests`;
CREATE TABLE `password_reset_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `user_id` bigint unsigned DEFAULT NULL,
  `requested_email` varchar(150) NOT NULL,
  `note` varchar(255) DEFAULT NULL,
  `status` enum('PENDING','RESOLVED','DISMISSED') DEFAULT 'PENDING',
  `resolved_by` bigint unsigned DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_prr_user` (`user_id`),
  KEY `fk_prr_resolver` (`resolved_by`),
  KEY `idx_prr_status_created` (`status`,`created_at`),
  CONSTRAINT `fk_prr_resolver` FOREIGN KEY (`resolved_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_prr_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `permissions`;
CREATE TABLE `permissions` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `permission_name` varchar(100) NOT NULL,
  `description` varchar(255) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `permission_name` (`permission_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `permissions` (`id`, `permission_name`, `description`) VALUES
(1, 'manage_users', 'Create, edit, and deactivate administrator accounts'),
(2, 'manage_roles', 'Assign roles and view permission matrix'),
(3, 'manage_settings', 'Update portal name, logo, contact details, and description'),
(4, 'manage_offices', 'Create and update government office directory'),
(5, 'create_content', 'Create news, announcements, events, services, and tourism items'),
(6, 'edit_content', 'Edit own drafts and returned submissions'),
(7, 'submit_content', 'Submit content to PENDING_REVIEW queue'),
(8, 'review_content', 'Inspect pending submissions in read-only review desk'),
(9, 'publish_content', 'Approve and publish content or return/reject with reason'),
(10, 'manage_feedback', 'View and update citizen feedback status'),
(11, 'manage_media', 'Upload and manage images and PDF files in Media Library'),
(12, 'view_audit_logs', 'Inspect system-wide administrative activity logs'),
(13, 'delete_content', 'Delete own drafts/returned submissions or manage content deletion'),
(14, 'manage_service_requests', 'Process and update citizen e-service applications for assigned department'),
(15, 'manage_appointments', 'Manage office visit appointments and slot capacities'),
(16, 'respond_feedback', 'Respond publicly or internally to routed citizen feedback tickets'),
(17, 'manage_woredas', 'Create and update woredas and municipal administrations'),
(18, 'manage_vacancies', 'Publish job vacancies, screen online applicants, schedule interviews, and download candidate CVs'),
(19, 'manage_procurement', 'Review supplier bid submissions, download tender proposals, and record evaluation decisions'),
(20, 'triage_tickets', 'View redacted feedback/request routing metadata, monitor SLAs, and reassign misrouted tickets to departments');

DROP TABLE IF EXISTS `portal_hero_images`;
CREATE TABLE `portal_hero_images` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `media_id` bigint unsigned NOT NULL,
  `sort_order` int NOT NULL DEFAULT '0',
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_portal_hero_media` (`media_id`),
  KEY `fk_phi_user` (`created_by`),
  CONSTRAINT `fk_phi_media` FOREIGN KEY (`media_id`) REFERENCES `media_assets` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_phi_user` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `portal_settings`;
CREATE TABLE `portal_settings` (
  `id` tinyint unsigned NOT NULL DEFAULT '1',
  `portal_name` varchar(200) NOT NULL DEFAULT 'Hadiya Zone Administration Official Portal',
  `portal_description` text NOT NULL,
  `chief_admin_name` varchar(150) NOT NULL DEFAULT 'Office of the Chief Administrator',
  `chief_admin_message` text,
  `chief_admin_photo_media_id` bigint unsigned DEFAULT NULL,
  `logo_media_id` bigint unsigned DEFAULT NULL,
  `hero_media_id` bigint unsigned DEFAULT NULL,
  `contact_email` varchar(150) NOT NULL DEFAULT 'info@hadiyazone.gov.et',
  `contact_phone` varchar(50) NOT NULL DEFAULT '+251 46 555 2000',
  `secondary_phone` varchar(50) DEFAULT '+251 46 555 2101',
  `contact_address` varchar(255) NOT NULL DEFAULT 'Main Administration Plaza, Hosaena, Central Ethiopia Regional State',
  `facebook_url` varchar(255) DEFAULT NULL,
  `x_url` varchar(255) DEFAULT NULL,
  `youtube_url` varchar(255) DEFAULT NULL,
  `telegram_url` varchar(255) DEFAULT NULL,
  `updated_by` bigint unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_settings_logo` (`logo_media_id`),
  KEY `fk_settings_updater` (`updated_by`),
  KEY `fk_settings_hero_media` (`hero_media_id`),
  KEY `fk_settings_chief_photo` (`chief_admin_photo_media_id`),
  CONSTRAINT `fk_settings_chief_photo` FOREIGN KEY (`chief_admin_photo_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_settings_hero_media` FOREIGN KEY (`hero_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_settings_logo` FOREIGN KEY (`logo_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_settings_updater` FOREIGN KEY (`updated_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `chk_single_row` CHECK ((`id` = 1))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `portal_settings` (`id`, `portal_name`, `portal_description`, `chief_admin_name`, `chief_admin_message`, `chief_admin_photo_media_id`, `logo_media_id`, `hero_media_id`, `contact_email`, `contact_phone`, `secondary_phone`, `contact_address`, `facebook_url`, `x_url`, `youtube_url`, `telegram_url`, `updated_by`, `updated_at`) VALUES
(1, 'Hadiya Zone Administration Official Portal', 'Official government information, public services, and digital administration platform of Hadiya Zone.', 'Office of the Chief Administrator', 'Welcome to the official Hadiya Zone Administration Website. Our administration is committed to modernizing urban and rural infrastructure, expanding agricultural productivity, and ensuring every citizen can access clear, verified government information online.', NULL, NULL, NULL, 'info@hadiyazone.gov.et', '+251 46 555 2000', '+251 46 555 2101', 'Main Administration Plaza, Hosaena, Central Ethiopia Regional State', 'https://facebook.com/HadiyaZoneAdministration', 'https://x.com/HadiyaZoneGov', 'https://www.youtube.com/@HadiyaZoneCommunication', 'https://t.me/HadiyaZoneAdmin', 1, '2026-12-01 14:11:33');

DROP TABLE IF EXISTS `rate_limits`;
CREATE TABLE `rate_limits` (
  `rate_key` varchar(190) NOT NULL,
  `attempts` int unsigned NOT NULL DEFAULT '0',
  `first_attempt_at` bigint unsigned NOT NULL,
  `locked_until` bigint unsigned DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`rate_key`),
  KEY `idx_rl_locked` (`locked_until`),
  KEY `idx_rl_first_attempt` (`first_attempt_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `role_permissions`;
CREATE TABLE `role_permissions` (
  `role_id` bigint unsigned NOT NULL,
  `permission_id` bigint unsigned NOT NULL,
  PRIMARY KEY (`role_id`,`permission_id`),
  KEY `fk_rp_permission` (`permission_id`),
  CONSTRAINT `fk_rp_permission` FOREIGN KEY (`permission_id`) REFERENCES `permissions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_rp_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `role_permissions` (`role_id`, `permission_id`) VALUES
(1, 1),
(1, 2),
(1, 3),
(1, 4),
(5, 5),
(5, 6),
(5, 7),
(5, 8),
(5, 9),
(5, 11),
(1, 12),
(5, 12),
(5, 13),
(4, 14),
(4, 15),
(4, 16),
(1, 17),
(4, 18),
(4, 19);

DROP TABLE IF EXISTS `roles`;
CREATE TABLE `roles` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `role_name` enum('SUPER_ADMIN','COMMUNICATION_OFFICER','DEPARTMENT_OFFICER') NOT NULL,
  `description` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `role_name` (`role_name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `roles` (`id`, `role_name`, `description`, `created_at`) VALUES
(1, 'SUPER_ADMIN', 'Full system control, user management, and portal settings', '2026-11-11 21:44:37'),
(4, 'DEPARTMENT_OFFICER', 'Department case officer managing e-service requests, appointments, and sector feedback', '2026-11-28 16:17:31'),
(5, 'COMMUNICATION_OFFICER', 'Zone Communication Affairs officer responsible for authoring, peer-reviewing, and publishing portal content and media', '2026-11-29 22:56:16');

DROP TABLE IF EXISTS `service_details`;
CREATE TABLE `service_details` (
  `content_id` bigint unsigned NOT NULL,
  `responsible_department_id` bigint unsigned NOT NULL,
  `service_fee` varchar(100) DEFAULT 'Free of Charge',
  `processing_time` varchar(100) DEFAULT 'Same Day',
  `sla_hours` int unsigned NOT NULL DEFAULT '48',
  `eligibility` text,
  `required_documents` text NOT NULL,
  `procedure_steps` longtext NOT NULL,
  `service_location` varchar(255) DEFAULT NULL,
  `contact_phone` varchar(50) DEFAULT NULL,
  `application_form_media_id` bigint unsigned DEFAULT NULL,
  PRIMARY KEY (`content_id`),
  KEY `fk_srv_department` (`responsible_department_id`),
  KEY `fk_srv_form` (`application_form_media_id`),
  CONSTRAINT `fk_srv_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_srv_department` FOREIGN KEY (`responsible_department_id`) REFERENCES `departments` (`id`),
  CONSTRAINT `fk_srv_form` FOREIGN KEY (`application_form_media_id`) REFERENCES `media_assets` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `service_request_attachments`;
CREATE TABLE `service_request_attachments` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `request_id` bigint unsigned NOT NULL,
  `original_file_name` varchar(255) NOT NULL,
  `stored_file_name` varchar(255) NOT NULL,
  `file_path` varchar(500) NOT NULL,
  `mime_type` varchar(120) DEFAULT NULL,
  `file_size` bigint unsigned NOT NULL,
  `uploaded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_sra_request` (`request_id`),
  CONSTRAINT `fk_sra_request` FOREIGN KEY (`request_id`) REFERENCES `service_requests` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `service_requests`;
CREATE TABLE `service_requests` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_code` varchar(30) NOT NULL,
  `service_content_id` bigint unsigned NOT NULL,
  `department_id` bigint unsigned NOT NULL,
  `woreda_id` bigint unsigned DEFAULT NULL,
  `applicant_name` varchar(150) NOT NULL,
  `applicant_phone` varchar(40) NOT NULL,
  `phone_last9` varchar(9) DEFAULT NULL,
  `applicant_email` varchar(150) DEFAULT NULL,
  `national_or_kebele_id` varchar(80) DEFAULT NULL,
  `fayda_fin` varchar(24) DEFAULT NULL,
  `fayda_verification_status` enum('UNVERIFIED','PENDING_FAYDA_SYNC','FORMAT_VALIDATED','VERIFIED') NOT NULL DEFAULT 'UNVERIFIED',
  `applicant_notes` text,
  `status` enum('SUBMITTED','UNDER_VERIFICATION','ACTION_REQUIRED','APPROVED','READY_FOR_PICKUP','COMPLETED','REJECTED') NOT NULL DEFAULT 'SUBMITTED',
  `assigned_officer_id` bigint unsigned DEFAULT NULL,
  `officer_remarks` text,
  `qr_verification_hash` varchar(64) NOT NULL,
  `sla_hours_target` int unsigned NOT NULL DEFAULT '48',
  `sla_due_at` datetime DEFAULT NULL,
  `resolved_at` datetime DEFAULT NULL,
  `escalated_at` datetime DEFAULT NULL,
  `escalation_level` tinyint unsigned NOT NULL DEFAULT '0',
  `submitted_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `reference_code` (`reference_code`),
  KEY `fk_sr_service` (`service_content_id`),
  KEY `fk_sr_woreda` (`woreda_id`),
  KEY `fk_sr_officer` (`assigned_officer_id`),
  KEY `idx_sr_dept_status` (`department_id`,`status`),
  KEY `idx_sr_status_submitted` (`status`,`submitted_at`),
  KEY `idx_sr_woreda_status` (`woreda_id`,`status`),
  KEY `idx_sr_sla_due` (`sla_due_at`,`escalated_at`),
  KEY `idx_sr_phone_last9` (`phone_last9`),
  CONSTRAINT `fk_sr_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`),
  CONSTRAINT `fk_sr_officer` FOREIGN KEY (`assigned_officer_id`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sr_service` FOREIGN KEY (`service_content_id`) REFERENCES `contents` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_sr_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `sla_escalation_events`;
CREATE TABLE `sla_escalation_events` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `entity_type` enum('SERVICE_REQUEST','FEEDBACK') NOT NULL,
  `entity_id` bigint unsigned NOT NULL,
  `reference_code` varchar(30) NOT NULL,
  `department_id` bigint unsigned DEFAULT NULL,
  `woreda_id` bigint unsigned DEFAULT NULL,
  `escalation_level` tinyint unsigned NOT NULL DEFAULT '1',
  `hours_overdue` int unsigned NOT NULL DEFAULT '0',
  `reason` varchar(255) NOT NULL,
  `status` enum('ACTIVE','ACKNOWLEDGED','RESOLVED') NOT NULL DEFAULT 'ACTIVE',
  `acknowledged_by` bigint unsigned DEFAULT NULL,
  `acknowledged_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_sla_entity_level` (`entity_type`,`entity_id`,`escalation_level`),
  KEY `idx_sla_status_created` (`status`,`escalation_level`,`created_at`),
  KEY `idx_sla_woreda` (`woreda_id`,`status`),
  KEY `fk_sla_dept` (`department_id`),
  KEY `fk_sla_ack_user` (`acknowledged_by`),
  CONSTRAINT `fk_sla_ack_user` FOREIGN KEY (`acknowledged_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sla_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_sla_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `sla_job_runs`;
CREATE TABLE `sla_job_runs` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `started_at` datetime NOT NULL,
  `finished_at` datetime DEFAULT NULL,
  `status` enum('RUNNING','SUCCEEDED','FAILED') NOT NULL DEFAULT 'RUNNING',
  `escalated_service_requests` int unsigned NOT NULL DEFAULT '0',
  `escalated_feedback` int unsigned NOT NULL DEFAULT '0',
  `resolved_escalations` int unsigned NOT NULL DEFAULT '0',
  `error_message` varchar(500) DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_sla_runs_started` (`started_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `tender_clarifications`;
CREATE TABLE `tender_clarifications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `announcement_content_id` bigint unsigned NOT NULL,
  `company_name` varchar(180) DEFAULT NULL,
  `question_text` text NOT NULL,
  `answer_text` text,
  `answered_by` bigint unsigned DEFAULT NULL,
  `is_published` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `answered_at` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_tc_tender_pub` (`announcement_content_id`,`is_published`,`created_at`),
  KEY `fk_tc_answerer` (`answered_by`),
  CONSTRAINT `fk_tc_answerer` FOREIGN KEY (`answered_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_tc_tender` FOREIGN KEY (`announcement_content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `tourism_details`;
CREATE TABLE `tourism_details` (
  `content_id` bigint unsigned NOT NULL,
  `location` varchar(255) NOT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `visitor_highlights` text,
  `historical_information` longtext,
  `visiting_information` text,
  PRIMARY KEY (`content_id`),
  CONSTRAINT `fk_tourism_content` FOREIGN KEY (`content_id`) REFERENCES `contents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `users`;
CREATE TABLE `users` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `full_name` varchar(150) NOT NULL,
  `username` varchar(100) NOT NULL,
  `email` varchar(150) NOT NULL,
  `password_hash` varchar(255) NOT NULL,
  `role_id` bigint unsigned NOT NULL,
  `department_id` bigint unsigned DEFAULT NULL,
  `is_office_head` tinyint(1) NOT NULL DEFAULT '0',
  `status` enum('ACTIVE','INACTIVE','SUSPENDED') DEFAULT 'ACTIVE',
  `token_version` int unsigned NOT NULL DEFAULT '1',
  `must_change_password` tinyint(1) NOT NULL DEFAULT '0',
  `last_login_at` datetime DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`),
  KEY `fk_user_role` (`role_id`),
  KEY `fk_user_department` (`department_id`),
  KEY `idx_users_department` (`department_id`),
  KEY `idx_users_dept_head` (`department_id`,`is_office_head`),
  CONSTRAINT `fk_user_department` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_user_role` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

INSERT INTO `users` (`id`, `full_name`, `username`, `email`, `password_hash`, `role_id`, `department_id`, `is_office_head`, `status`, `token_version`, `must_change_password`, `last_login_at`, `created_at`, `updated_at`) VALUES
(1, 'Mr. Abel Adam', 'abel.superadmin', 'superadmin@hadiyazone.gov.et', '$2b$10$Nov331xIbk5Iw36eIFi5jesH0NsuikxQ2D7N/9MpNgsSNyiJ9ByIa', 1, NULL, 0, 'ACTIVE', 10, 0, '2026-12-02 22:39:30', '2026-11-12 18:23:34', '2026-12-02 22:39:30');

DROP TABLE IF EXISTS `vacancies`;
CREATE TABLE `vacancies` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `vacancy_code` varchar(40) NOT NULL,
  `title` varchar(220) NOT NULL,
  `title_am` varchar(220) DEFAULT NULL,
  `title_hdy` varchar(220) DEFAULT NULL,
  `slug` varchar(240) NOT NULL,
  `department_id` bigint unsigned NOT NULL,
  `woreda_id` bigint unsigned DEFAULT NULL,
  `employment_type` enum('FULL_TIME','CONTRACT','TEMPORARY','INTERNSHIP') NOT NULL DEFAULT 'FULL_TIME',
  `workplace_location` varchar(200) NOT NULL,
  `job_grade` varchar(80) DEFAULT NULL,
  `salary_scale` varchar(140) DEFAULT NULL,
  `openings_count` int unsigned NOT NULL DEFAULT '1',
  `min_education` varchar(200) NOT NULL,
  `min_experience` varchar(200) NOT NULL,
  `required_skills` text,
  `summary` text NOT NULL,
  `summary_am` text,
  `summary_hdy` text,
  `responsibilities` text NOT NULL,
  `qualifications` text NOT NULL,
  `benefits` text,
  `deadline_at` datetime NOT NULL,
  `status` enum('DRAFT','OPEN','CLOSED','ARCHIVED') NOT NULL DEFAULT 'OPEN',
  `is_featured` tinyint(1) NOT NULL DEFAULT '0',
  `created_by` bigint unsigned DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `vacancy_code` (`vacancy_code`),
  UNIQUE KEY `slug` (`slug`),
  KEY `fk_vac_woreda` (`woreda_id`),
  KEY `fk_vac_creator` (`created_by`),
  KEY `idx_vac_status_deadline` (`status`,`deadline_at`),
  KEY `idx_vac_dept` (`department_id`),
  CONSTRAINT `fk_vac_creator` FOREIGN KEY (`created_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vac_dept` FOREIGN KEY (`department_id`) REFERENCES `departments` (`id`),
  CONSTRAINT `fk_vac_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `vacancy_applications`;
CREATE TABLE `vacancy_applications` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `reference_code` varchar(30) NOT NULL,
  `vacancy_id` bigint unsigned NOT NULL,
  `applicant_name` varchar(150) NOT NULL,
  `applicant_email` varchar(150) NOT NULL,
  `applicant_phone` varchar(40) NOT NULL,
  `phone_last9` varchar(9) DEFAULT NULL,
  `gender` enum('MALE','FEMALE','OTHER','PREFER_NOT_TO_SAY') NOT NULL DEFAULT 'PREFER_NOT_TO_SAY',
  `woreda_id` bigint unsigned DEFAULT NULL,
  `national_or_kebele_id` varchar(80) DEFAULT NULL,
  `fayda_fin` varchar(24) DEFAULT NULL,
  `fayda_verification_status` enum('UNVERIFIED','PENDING_FAYDA_SYNC','FORMAT_VALIDATED','VERIFIED') NOT NULL DEFAULT 'UNVERIFIED',
  `education_level` varchar(120) NOT NULL,
  `field_of_study` varchar(150) NOT NULL,
  `institution_name` varchar(180) DEFAULT NULL,
  `graduation_year` smallint unsigned DEFAULT NULL,
  `gpa` varchar(20) DEFAULT NULL,
  `years_experience` decimal(4,1) NOT NULL DEFAULT '0.0',
  `current_employer` varchar(180) DEFAULT NULL,
  `current_role` varchar(180) DEFAULT NULL,
  `cover_letter` text NOT NULL,
  `portfolio_or_linkedin` varchar(255) DEFAULT NULL,
  `cv_original_name` varchar(255) NOT NULL,
  `cv_stored_name` varchar(255) NOT NULL,
  `cv_mime_type` varchar(120) DEFAULT NULL,
  `cv_size` bigint unsigned NOT NULL DEFAULT '0',
  `credentials_original_name` varchar(255) DEFAULT NULL,
  `credentials_stored_name` varchar(255) DEFAULT NULL,
  `credentials_mime_type` varchar(120) DEFAULT NULL,
  `credentials_size` bigint unsigned DEFAULT NULL,
  `qr_verification_hash` varchar(64) NOT NULL,
  `status` enum('SUBMITTED','UNDER_SCREENING','ELIGIBLE','DISQUALIFIED','SHORTLISTED','EXAM','INTERVIEW_SCHEDULED','OFFER_EXTENDED','SELECTED','HIRED','NOT_SELECTED') NOT NULL DEFAULT 'SUBMITTED',
  `interview_date` datetime DEFAULT NULL,
  `interview_location` varchar(255) DEFAULT NULL,
  `reviewer_remarks` text,
  `reviewed_by` bigint unsigned DEFAULT NULL,
  `submitted_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `reference_code` (`reference_code`),
  UNIQUE KEY `uq_vapp_vacancy_email` (`vacancy_id`,`applicant_email`),
  UNIQUE KEY `uq_vapp_vacancy_phone` (`vacancy_id`,`applicant_phone`),
  UNIQUE KEY `uq_vapp_vacancy_fayda` (`vacancy_id`,`fayda_fin`),
  KEY `fk_vapp_woreda` (`woreda_id`),
  KEY `fk_vapp_reviewer` (`reviewed_by`),
  KEY `idx_vapp_status` (`status`,`submitted_at`),
  KEY `idx_vapp_vacancy_status` (`vacancy_id`,`status`),
  KEY `idx_vapp_phone_last9` (`phone_last9`),
  CONSTRAINT `fk_vapp_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `users` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_vapp_vacancy` FOREIGN KEY (`vacancy_id`) REFERENCES `vacancies` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_vapp_woreda` FOREIGN KEY (`woreda_id`) REFERENCES `woredas` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

DROP TABLE IF EXISTS `woredas`;
CREATE TABLE `woredas` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  `name_am` varchar(150) DEFAULT NULL,
  `name_hdy` varchar(150) DEFAULT NULL,
  `slug` varchar(160) NOT NULL,
  `woreda_type` enum('WOREDA','CITY_ADMIN') NOT NULL DEFAULT 'WOREDA',
  `capital_town` varchar(120) NOT NULL,
  `administrator_name` varchar(150) DEFAULT NULL,
  `population_estimate` varchar(60) DEFAULT NULL,
  `area_sq_km` varchar(60) DEFAULT NULL,
  `contact_phone` varchar(50) DEFAULT NULL,
  `contact_email` varchar(150) DEFAULT NULL,
  `address` varchar(255) DEFAULT NULL,
  `description` text,
  `is_active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `slug` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

SET FOREIGN_KEY_CHECKS = 1;
