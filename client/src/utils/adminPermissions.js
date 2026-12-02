const DEFAULT_ROLE_PERMS = {
  SUPER_ADMIN: [
    "manage_users",
    "manage_roles",
    "manage_settings",
    "manage_offices",
    "manage_woredas",
    "view_audit_logs",
  ],
  DEPARTMENT_OFFICER: [
    "manage_service_requests",
    "manage_appointments",
    "respond_feedback",
    "manage_vacancies",
    "manage_procurement",
  ],
  COMMUNICATION_OFFICER: [
    "create_content",
    "edit_content",
    "submit_content",
    "delete_content",
    "review_content",
    "publish_content",
    "manage_media",
    "view_audit_logs",
  ],
};

export function getUserPermissions(user) {
  if (Array.isArray(user?.permissions)) {
    return user.permissions;
  }
  return DEFAULT_ROLE_PERMS[user?.role] || [];
}

export function hasPerm(user, permissionName) {
  return getUserPermissions(user).includes(permissionName);
}

export function hasAnyPerm(user, ...permissionNames) {
  const perms = getUserPermissions(user);
  return permissionNames.flat().some((name) => perms.includes(name));
}
