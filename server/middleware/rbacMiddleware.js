const ApiError = require('../utils/ApiError');
const { hasPermission } = require('../utils/adminPermissions');

/**
 * authorize(...allowedRoles)
 * Must run AFTER `protect` (relies on req.user being populated).
 * Rejects the request with 403 if the current user's role is not in the
 * allowed list.
 *
 * Usage: router.get('/admin/users', protect, authorize('ADMIN'), handler)
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(ApiError.unauthorized('Authentication required.'));
    }
    // Super admin (ADMIN + isSuperAdmin) passes every ADMIN gate.
    const isSuperAdmin = req.user.isSuperAdmin === true;
    if (!allowedRoles.includes(req.user.role) && !(isSuperAdmin && allowedRoles.includes('ADMIN'))) {
      return next(
        ApiError.forbidden(
          `Access denied. This action requires one of the following roles: ${allowedRoles.join(', ')}.`
        )
      );
    }
    next();
  };
}

/**
 * requireVerified
 * Guards routes that should only be accessible to users who have
 * confirmed their email address.
 */
function requireVerified(req, res, next) {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required.'));
  }
  if (!req.user.isVerified) {
    return next(ApiError.forbidden('Please verify your email address to access this resource.'));
  }
  next();
}

/** requireSuperAdmin — only the seeded super admin (admin management). */
function requireSuperAdmin(req, res, next) {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required.'));
  }
  if (req.user.isSuperAdmin !== true) {
    return next(ApiError.forbidden('Only the super admin can manage admin accounts.'));
  }
  next();
}

/** requireAdminLevel(...levels) — SUPER_ADMIN passes everything. */
function requireAdminLevel(...levels) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized('Authentication required.'));
    const level = req.user.isSuperAdmin ? 'SUPER_ADMIN' : (req.user.adminLevel || (req.user.role === 'ADMIN' ? 'ADMIN' : null));
    if (level === 'SUPER_ADMIN' || levels.includes(level)) return next();
    return next(ApiError.forbidden('Your admin type cannot access this section.'));
  };
}

/** requirePermission('JOB_REVIEW') — granular admin jobs. Super/General admin pass. */
function requirePermission(perm) {
  return (req, res, next) => {
    if (!req.user) return next(ApiError.unauthorized('Authentication required.'));
    if (hasPermission(req.user, perm)) return next();
    return next(ApiError.forbidden('Your admin job does not include this section.'));
  };
}

module.exports = { authorize, requireVerified, requireSuperAdmin, requireAdminLevel, requirePermission };
