-- ============================================================================
-- MIGRATION 006: IT SUPER ADMIN GOVERNANCE SCOPE + AUTOMATIC FEEDBACK ROUTING
-- Removes ticket triage access from SUPER_ADMIN and backfills any unassigned
-- feedback records to an active responsible department.
-- ============================================================================

-- 1. Revoke triage_tickets from SUPER_ADMIN (all citizen tickets are auto-routed to departments)
DELETE rp
FROM role_permissions rp
INNER JOIN roles r ON rp.role_id = r.id
INNER JOIN permissions p ON rp.permission_id = p.id
WHERE r.role_name = 'SUPER_ADMIN'
  AND p.permission_name = 'triage_tickets';

-- 2. Backfill any unassigned ("General Zone") citizen feedback to the default Communication / Zone Affairs office
UPDATE feedback
SET target_department_id = (
  SELECT d.id
  FROM departments d
  WHERE d.status = 'ACTIVE'
  ORDER BY
    CASE
      WHEN d.slug IN ('zone-communication-affairs', 'communication-affairs', 'public-relations') THEN 0
      WHEN LOWER(d.office_name) LIKE '%communication%' THEN 1
      WHEN LOWER(d.office_name) LIKE '%chief%' THEN 2
      ELSE 3
    END,
    d.id ASC
  LIMIT 1
)
WHERE target_department_id IS NULL;
