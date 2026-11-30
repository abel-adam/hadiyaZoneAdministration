-- ============================================================================
-- MIGRATION 008: UNIFY EDITOR & APPROVER INTO `COMMUNICATION_OFFICER`
-- Establishes a clean 3-role government RBAC model:
--   1. SUPER_ADMIN           (IT, Security, Users, Roles, Offices, Woredas, Audit)
--   2. COMMUNICATION_OFFICER (Zone Communication Affairs: CMS Author, Peer Reviewer & Publisher)
--   3. DEPARTMENT_OFFICER    (Sector Office Admin: E-Services, Appointments, Feedback, Vacancies, Bids)
-- ============================================================================

-- 1. Temporarily expand ENUM so COMMUNICATION_OFFICER can coexist during user migration
ALTER TABLE roles
  MODIFY COLUMN role_name ENUM('SUPER_ADMIN', 'EDITOR', 'APPROVER', 'COMMUNICATION_OFFICER', 'DEPARTMENT_OFFICER') NOT NULL UNIQUE;

INSERT IGNORE INTO roles (role_name, description) VALUES
('COMMUNICATION_OFFICER', 'Zone Communication Affairs officer responsible for authoring, peer-reviewing, and publishing portal content and media');

-- 2. Grant full CMS, Media, and Review History permissions to COMMUNICATION_OFFICER
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
INNER JOIN permissions p
  ON p.permission_name IN (
    'create_content',
    'edit_content',
    'submit_content',
    'delete_content',
    'review_content',
    'publish_content',
    'manage_media',
    'view_audit_logs'
  )
WHERE r.role_name = 'COMMUNICATION_OFFICER';

-- 3. Reassign any existing EDITOR or APPROVER accounts to COMMUNICATION_OFFICER
UPDATE users u
INNER JOIN roles old_r ON u.role_id = old_r.id
INNER JOIN roles new_r ON new_r.role_name = 'COMMUNICATION_OFFICER'
SET u.role_id = new_r.id
WHERE old_r.role_name IN ('EDITOR', 'APPROVER');

-- 4. Remove redundant EDITOR & APPROVER roles cleanly
DELETE rp
FROM role_permissions rp
INNER JOIN roles r ON rp.role_id = r.id
WHERE r.role_name IN ('EDITOR', 'APPROVER');

DELETE FROM roles
WHERE role_name IN ('EDITOR', 'APPROVER');

-- 5. Lock ENUM to the 3 canonical roles
ALTER TABLE roles
  MODIFY COLUMN role_name ENUM('SUPER_ADMIN', 'COMMUNICATION_OFFICER', 'DEPARTMENT_OFFICER') NOT NULL UNIQUE;
