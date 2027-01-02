const express = require('express');
const adminController = require('../controllers/adminController');
const platformAdmin = require('../controllers/platformAdminController');
const { protect } = require('../middleware/authMiddleware');
const { authorize, requireSuperAdmin, requirePermission } = require('../middleware/rbacMiddleware');
// Granular admin jobs: each permission is a separate admin job.
// GENERAL_ADMIN and SUPER_ADMIN pass every permission check.
const content = requirePermission('CONTENT');
const userManage = requirePermission('USER_MANAGE');
const companyVerify = requirePermission('COMPANY_VERIFY');
const jobReview = requirePermission('JOB_REVIEW');
const reports = requirePermission('REPORTS');
const support = requirePermission('SUPPORT');
const general = requirePermission('GENERAL_ADMIN');
const achievementVerify = requirePermission('ACHIEVEMENT_VERIFY');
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
  reviewJobSchema,
  supportResetSchema,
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
router.get('/taxonomy/categories', content, adminController.listCategories);
router.post('/taxonomy/categories', content, validate(categorySchema), adminController.createCategory);
router.put(
  '/taxonomy/categories/:id',
  content, validate(idParamSchema, 'params'),
  validate(updateCategorySchema),
  adminController.updateCategory
);
router.delete(
  '/taxonomy/categories/:id',
  content, validate(idParamSchema, 'params'),
  adminController.deleteCategory
);

// --- Taxonomy: Locations ---
router.get('/taxonomy/locations', content, adminController.listLocations);
router.post('/taxonomy/locations', content, validate(locationSchema), adminController.createLocation);
router.put(
  '/taxonomy/locations/:id',
  content, validate(idParamSchema, 'params'),
  validate(updateLocationSchema),
  adminController.updateLocation
);
router.delete(
  '/taxonomy/locations/:id',
  content, validate(idParamSchema, 'params'),
  adminController.deleteLocation
);

// --- Taxonomy: Skills ---
router.get('/taxonomy/skills', content, adminController.listSkills);
router.post('/taxonomy/skills', content, validate(skillSchema), adminController.createSkill);
router.put(
  '/taxonomy/skills/:id',
  content, validate(idParamSchema, 'params'),
  validate(updateSkillSchema),
  adminController.updateSkill
);
router.delete('/taxonomy/skills/:id', content, validate(idParamSchema, 'params'), adminController.deleteSkill);

// --- User governance ---
router.get('/users', userManage, validate(listUsersQuerySchema, 'query'), adminController.listUsers);
router.patch(
  '/users/:id/status',
  userManage, validate(idParamSchema, 'params'),
  validate(toggleUserActiveSchema),
  adminController.toggleUserActive
);
router.delete('/users/:id', userManage, validate(idParamSchema, 'params'), adminController.deleteUser);
// Only the super admin can promote/demote admins.
router.patch(
  '/users/:id/role',
  requireSuperAdmin,
  validate(idParamSchema, 'params'),
  validate(updateUserRoleSchema),
  adminController.updateUserRole
);

// --- Company verification ---
router.get('/companies', companyVerify, validate(listCompaniesQuerySchema, 'query'), adminController.listCompanies);
router.patch(
  '/companies/:id/verify',
  companyVerify, validate(idParamSchema, 'params'),
  adminController.verifyCompany
);
router.patch(
  '/companies/:id/reject',
  companyVerify, validate(idParamSchema, 'params'),
  validate(rejectCompanySchema),
  adminController.rejectCompany
);

// --- Job moderation ---
router.get('/jobs', jobReview, validate(listJobsQuerySchema, 'query'), adminController.listJobs);
router.post('/jobs/import', general, async (req, res, next) => {
  try {
    const { importExternalJobs } = require('../utils/jobImporter');
    const result = await importExternalJobs();
    return res.json({ success: true, statusCode: 200, message: 'External jobs imported.', data: result });
  } catch (e) { return next(e); }
});
router.patch('/jobs/:id/approve', jobReview, validate(idParamSchema, 'params'), validate(reviewJobSchema), adminController.approveJob);
router.patch('/jobs/:id/reject', jobReview, validate(idParamSchema, 'params'), validate(reviewJobSchema), adminController.rejectJob);
router.get('/gov-exams', content, adminController.listGovExamsAdmin);
router.post('/gov-exams', content, adminController.createGovExam);
router.delete('/gov-exams/:id', content, validate(idParamSchema, 'params'), adminController.deleteGovExam);
router.get('/achievements', achievementVerify, adminController.listAchievements);
router.patch('/achievements/:id/approve', achievementVerify, validate(idParamSchema, 'params'), adminController.approveAchievement);
router.patch('/achievements/:id/reject', achievementVerify, validate(idParamSchema, 'params'), adminController.rejectAchievement);
router.patch('/jobs/:id/feature', jobReview, validate(idParamSchema, 'params'), adminController.grantFeatured);
router.patch('/jobs/:id/reject-featured', jobReview, validate(idParamSchema, 'params'), adminController.rejectFeatured);
router.patch(
  '/jobs/:id/flag',
  jobReview, validate(idParamSchema, 'params'),
  validate(flagJobSchema),
  adminController.flagJob
);
router.patch(
  '/jobs/:id/resolve-flag',
  jobReview, validate(idParamSchema, 'params'),
  validate(resolveJobFlagSchema),
  adminController.resolveJobFlag
);

// --- Activity log ---
router.get(
  '/activity-logs',
  general, validate(listActivityLogsQuerySchema, 'query'),
  adminController.listActivityLogs
);

// --- Dashboard ---
router.get('/dashboard', adminController.getAdminDashboard); // any admin; cards filtered in UI
router.get('/dashboard-full', general, adminController.getAdminDashboard);

// --- Reports queue ---
router.get('/reports', reports, validate(adminReportsQuerySchema, 'query'), platformAdmin.listReports);
router.patch(
  '/reports/:id',
  reports,
  validate(idParamSchema, 'params'),
  validate(updateReportStatusSchema),
  platformAdmin.updateReportStatus
);

// --- CMS (SiteContent) ---
router.get('/cms', content, platformAdmin.listCmsContent);
router.get('/cms/:key', content, validate(contentKeyParamSchema, 'params'), platformAdmin.getCmsContent);
router.put(
  '/cms/:key',
  content, validate(contentKeyParamSchema, 'params'),
  validate(cmsUpsertSchema),
  platformAdmin.upsertCmsContent
);

// --- Payments (honest empty until a provider is integrated) ---
router.get('/payments', general, platformAdmin.getPayments);

// --- Contact messages ---
router.get(
  '/contact-messages',
  content, validate(adminContactMessagesQuerySchema, 'query'),
  platformAdmin.listContactMessages
);
router.get('/feedback', content, platformAdmin.listFeedback);
router.get('/feedback/:id/image', content, validate(idParamSchema, 'params'), platformAdmin.getFeedbackImage);
router.patch('/feedback/:id', content, validate(idParamSchema, 'params'), platformAdmin.updateFeedbackStatus);
router.delete('/feedback/:id', content, validate(idParamSchema, 'params'), platformAdmin.deleteFeedback);
router.patch(
  '/contact-messages/:id',
  content, validate(idParamSchema, 'params'),
  validate(updateContactMessageStatusSchema),
  platformAdmin.updateContactMessageStatus
);

// --- Support: password reset only ---
router.get('/support/users', support, adminController.supportSearchUsers);
router.post('/support/users/:id/reset-password', support, validate(idParamSchema, 'params'), validate(supportResetSchema), adminController.supportResetPassword);

module.exports = router;
