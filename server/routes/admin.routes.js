const express = require('express');
const adminController = require('../controllers/adminController');
const platformAdmin = require('../controllers/platformAdminController');
const { protect } = require('../middleware/authMiddleware');
const { authorize, requireSuperAdmin } = require('../middleware/rbacMiddleware');
const validate = require('../middleware/validateMiddleware');
const { idParamSchema } = require('../validators/common.validators');
const {
  categorySchema,
  updateCategorySchema,
  locationSchema,
  updateLocationSchema,
  skillSchema,
  updateSkillSchema,
  listUsersQuerySchema,
  toggleUserActiveSchema,
  updateUserRoleSchema,
  listCompaniesQuerySchema,
  rejectCompanySchema,
  flagJobSchema,
  resolveJobFlagSchema,
  listJobsQuerySchema,
  listActivityLogsQuerySchema,
} = require('../validators/admin.validators');
const {
  adminReportsQuerySchema,
  updateReportStatusSchema,
  contentKeyParamSchema,
  cmsUpsertSchema,
  adminContactMessagesQuerySchema,
  updateContactMessageStatusSchema,
} = require('../validators/platform.validators');

const router = express.Router();

// Every route in this file requires an authenticated ADMIN.
router.use(protect, authorize('ADMIN'));

// --- Taxonomy: Categories ---
router.get('/taxonomy/categories', adminController.listCategories);
router.post('/taxonomy/categories', validate(categorySchema), adminController.createCategory);
router.put(
  '/taxonomy/categories/:id',
  validate(idParamSchema, 'params'),
  validate(updateCategorySchema),
  adminController.updateCategory
);
router.delete(
  '/taxonomy/categories/:id',
  validate(idParamSchema, 'params'),
  adminController.deleteCategory
);

// --- Taxonomy: Locations ---
router.get('/taxonomy/locations', adminController.listLocations);
router.post('/taxonomy/locations', validate(locationSchema), adminController.createLocation);
router.put(
  '/taxonomy/locations/:id',
  validate(idParamSchema, 'params'),
  validate(updateLocationSchema),
  adminController.updateLocation
);
router.delete(
  '/taxonomy/locations/:id',
  validate(idParamSchema, 'params'),
  adminController.deleteLocation
);

// --- Taxonomy: Skills ---
router.get('/taxonomy/skills', adminController.listSkills);
router.post('/taxonomy/skills', validate(skillSchema), adminController.createSkill);
router.put(
  '/taxonomy/skills/:id',
  validate(idParamSchema, 'params'),
  validate(updateSkillSchema),
  adminController.updateSkill
);
router.delete('/taxonomy/skills/:id', validate(idParamSchema, 'params'), adminController.deleteSkill);

// --- User governance ---
router.get('/users', validate(listUsersQuerySchema, 'query'), adminController.listUsers);
router.patch(
  '/users/:id/status',
  validate(idParamSchema, 'params'),
  validate(toggleUserActiveSchema),
  adminController.toggleUserActive
);
router.delete('/users/:id', validate(idParamSchema, 'params'), adminController.deleteUser);
// Only the super admin can promote/demote admins.
router.patch(
  '/users/:id/role',
  requireSuperAdmin,
  validate(idParamSchema, 'params'),
  validate(updateUserRoleSchema),
  adminController.updateUserRole
);

// --- Company verification ---
router.get('/companies', validate(listCompaniesQuerySchema, 'query'), adminController.listCompanies);
router.patch(
  '/companies/:id/verify',
  validate(idParamSchema, 'params'),
  adminController.verifyCompany
);
router.patch(
  '/companies/:id/reject',
  validate(idParamSchema, 'params'),
  validate(rejectCompanySchema),
  adminController.rejectCompany
);

// --- Job moderation ---
router.get('/jobs', validate(listJobsQuerySchema, 'query'), adminController.listJobs);
router.post('/jobs/import', async (req, res, next) => {
  try {
    const { importExternalJobs } = require('../utils/jobImporter');
    const result = await importExternalJobs();
    return res.json({ success: true, statusCode: 200, message: 'External jobs imported.', data: result });
  } catch (e) { return next(e); }
});
router.patch(
  '/jobs/:id/flag',
  validate(idParamSchema, 'params'),
  validate(flagJobSchema),
  adminController.flagJob
);
router.patch(
  '/jobs/:id/resolve-flag',
  validate(idParamSchema, 'params'),
  validate(resolveJobFlagSchema),
  adminController.resolveJobFlag
);

// --- Activity log ---
router.get(
  '/activity-logs',
  validate(listActivityLogsQuerySchema, 'query'),
  adminController.listActivityLogs
);

// --- Dashboard ---
router.get('/dashboard', adminController.getAdminDashboard);

// --- Reports queue ---
router.get('/reports', validate(adminReportsQuerySchema, 'query'), platformAdmin.listReports);
router.patch(
  '/reports/:id',
  validate(idParamSchema, 'params'),
  validate(updateReportStatusSchema),
  platformAdmin.updateReportStatus
);

// --- CMS (SiteContent) ---
router.get('/cms', platformAdmin.listCmsContent);
router.get('/cms/:key', validate(contentKeyParamSchema, 'params'), platformAdmin.getCmsContent);
router.put(
  '/cms/:key',
  validate(contentKeyParamSchema, 'params'),
  validate(cmsUpsertSchema),
  platformAdmin.upsertCmsContent
);

// --- Payments (honest empty until a provider is integrated) ---
router.get('/payments', platformAdmin.getPayments);

// --- Contact messages ---
router.get(
  '/contact-messages',
  validate(adminContactMessagesQuerySchema, 'query'),
  platformAdmin.listContactMessages
);
router.patch(
  '/contact-messages/:id',
  validate(idParamSchema, 'params'),
  validate(updateContactMessageStatusSchema),
  platformAdmin.updateContactMessageStatus
);

module.exports = router;
