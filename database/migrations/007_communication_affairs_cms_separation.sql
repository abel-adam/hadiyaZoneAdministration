-- ============================================================================
-- MIGRATION 007: ZONE COMMUNICATION AFFAIRS CMS SEPARATION OF DUTIES
-- Reserves content authoring/media to EDITOR (`Zone Communication Affairs`)
-- and content verification/publishing to APPROVER (`Communication Approver`).
-- Keeps SUPER_ADMIN strictly as IT, Security, User, Role, Directory & Audit Admin.
-- ============================================================================

DELETE rp
FROM role_permissions rp
INNER JOIN roles r ON rp.role_id = r.id
INNER JOIN permissions p ON rp.permission_id = p.id
WHERE r.role_name = 'SUPER_ADMIN'
  AND p.permission_name IN (
    'create_content',
    'edit_content',
    'submit_content',
    'delete_content',
    'review_content',
    'publish_content',
    'manage_media'
  );
