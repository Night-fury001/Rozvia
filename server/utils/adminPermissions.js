const ALL = ['JOB_REVIEW', 'COMPANY_VERIFY', 'SUPPORT', 'USER_MANAGE', 'REPORTS', 'CONTENT', 'ACHIEVEMENT_VERIFY', 'GENERAL_ADMIN'];
function permissionsOf(user) {
  if (!user || user.role !== 'ADMIN') return [];
  if (user.isSuperAdmin || user.adminLevel === 'SUPER_ADMIN') return ALL;
  if (Array.isArray(user.adminPermissions) && user.adminPermissions.length) return user.adminPermissions;
  switch (user.adminLevel) {
    case 'MODERATOR': return ['JOB_REVIEW', 'COMPANY_VERIFY', 'REPORTS'];
    case 'SUPPORT': return ['SUPPORT'];
    default: return ['GENERAL_ADMIN'];
  }
}
function hasPermission(user, perm) {
  const perms = permissionsOf(user);
  return perms.includes('GENERAL_ADMIN') || perms.includes(perm);
}
module.exports = { ALL, permissionsOf, hasPermission };
