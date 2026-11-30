-- ============================================================================
-- MIGRATION 005: OPTION A CLEAN 4-ROLE SEPARATION OF DUTIES
-- Scopes SUPER_ADMIN to Governance, Security, CMS Oversight & Ticket Triage,
-- reserving Citizen Feedback Replies, E-Services, Appointments, Vacancies,
-- and Procurement Evaluation strictly to responsible Department Officers.
-- ============================================================================

-- 1. Introduce granular `triage_tickets` permission for routing & SLA oversight
INSERT IGNORE INTO permissions (permission_name, description) VALUES
('triage_tickets', 'View redacted feedback/request routing metadata, monitor SLAs, and reassign misrouted tickets to departments');

INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
INNER JOIN permissions p ON p.permission_name = 'triage_tickets'
WHERE r.role_name = 'SUPER_ADMIN';

-- 2. Revoke direct operational execution permissions from SUPER_ADMIN (Least Privilege)
DELETE rp
FROM role_permissions rp
INNER JOIN roles r ON rp.role_id = r.id
INNER JOIN permissions p ON rp.permission_id = p.id
WHERE r.role_name = 'SUPER_ADMIN'
  AND p.permission_name IN (
    'manage_feedback',
    'respond_feedback',
    'manage_service_requests',
    'manage_appointments',
    'manage_vacancies',
    'manage_procurement'
  );

-- 3. Ensure DEPARTMENT_OFFICER holds all 5 department operational permissions
INSERT IGNORE INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
INNER JOIN permissions p
  ON p.permission_name IN (
    'manage_service_requests',
    'manage_appointments',
    'respond_feedback',
    'manage_vacancies',
    'manage_procurement'
  )
WHERE r.role_name = 'DEPARTMENT_OFFICER';
