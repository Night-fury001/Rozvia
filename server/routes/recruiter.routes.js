const express = require('express');
const recruiterController = require('../controllers/recruiterController');
const recruiterExtras = require('../controllers/recruiterExtrasController');
const accountController = require('../controllers/accountController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');
const { imageUpload } = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
const validate = require('../middleware/validateMiddleware');
const {
  idParamSchema,
  jobIdParamSchema,
  applicationIdParamSchema,
} = require('../validators/common.validators');
const {
  companySchema,
  updateCompanySchema,
  jobCreateSchema,
  jobUpdateSchema,
  jobStatusSchema,
  myJobsQuerySchema,
} = require('../validators/recruiter.validators');
const {
  jobApplicationsQuerySchema,
  allApplicationsQuerySchema,
  updateApplicationStatusSchema,
  scheduleInterviewSchema,
  updateInterviewSchema,
  interviewStatusSchema,
} = require('../validators/application.validators');
const {
  candidatesQuerySchema,
  recruiterOnboardingSchema,
  createTeamInviteSchema,
  teamInvitesQuerySchema,
  updateSettingsSchema,
  deleteAccountSchema,
} = require('../validators/platform.validators');

const router = express.Router();

// Every route in this file requires an authenticated RECRUITER.
router.use(protect, authorize('RECRUITER'));

// --- Companies ---
router.get('/companies', recruiterController.getMyCompanies);
router.post('/companies', validate(companySchema), recruiterController.createCompany);
router.get('/companies/:id', validate(idParamSchema, 'params'), recruiterController.getCompanyById);
router.put(
  '/companies/:id',
  validate(idParamSchema, 'params'),
  validate(updateCompanySchema),
  recruiterController.updateCompany
);
router.post(
  '/companies/:id/logo',
  validate(idParamSchema, 'params'),
  uploadLimiter, imageUpload.single('logo'),
  recruiterController.uploadCompanyLogo
);

// --- Jobs ---
router.get('/jobs', validate(myJobsQuerySchema, 'query'), recruiterController.getMyJobs);
router.post('/jobs', validate(jobCreateSchema), recruiterController.createJob);
router.get('/jobs/:id', validate(idParamSchema, 'params'), recruiterController.getJobById);
router.put(
  '/jobs/:id',
  validate(idParamSchema, 'params'),
  validate(jobUpdateSchema),
  recruiterController.updateJob
);
router.patch(
  '/jobs/:id/status',
  validate(idParamSchema, 'params'),
  validate(jobStatusSchema),
  recruiterController.updateJobStatus
);
router.post('/jobs/:id/request-featured', validate(idParamSchema, 'params'), recruiterController.requestFeatured);
router.delete('/jobs/:id', validate(idParamSchema, 'params'), recruiterController.deleteJob);

// --- Applications (AI-ranked ATS pipeline) ---
router.get(
  '/jobs/:jobId/applications',
  validate(jobIdParamSchema, 'params'),
  validate(jobApplicationsQuerySchema, 'query'),
  recruiterController.getJobApplications
);
router.get(
  '/applications',
  validate(allApplicationsQuerySchema, 'query'),
  recruiterController.getAllApplications
);
router.get(
  '/applications/:id',
  validate(idParamSchema, 'params'),
  recruiterController.getApplicationDetail
);
router.patch(
  '/applications/:id/status',
  validate(idParamSchema, 'params'),
  validate(updateApplicationStatusSchema),
  recruiterController.updateApplicationStatus
);

// --- Interviews ---
router.post(
  '/applications/:applicationId/interviews',
  validate(applicationIdParamSchema, 'params'),
  validate(scheduleInterviewSchema),
  recruiterController.scheduleInterview
);
router.get(
  '/applications/:applicationId/interviews',
  validate(applicationIdParamSchema, 'params'),
  recruiterController.getApplicationInterviews
);
router.put(
  '/interviews/:id',
  validate(idParamSchema, 'params'),
  validate(updateInterviewSchema),
  recruiterController.updateInterview
);
router.patch(
  '/interviews/:id/status',
  validate(idParamSchema, 'params'),
  validate(interviewStatusSchema),
  recruiterController.updateInterviewStatus
);

// --- Skills (recruiter can add custom skills to the catalog) ---
router.post('/skills', recruiterController.createSkill);

// --- Dashboard ---
router.get('/dashboard', recruiterController.getRecruiterDashboard);

// --- AI matching ---
router.get(
  '/applications/:id/analysis',
  validate(idParamSchema, 'params'),
  recruiterController.getApplicationAnalysis
);
router.post(
  '/applications/:id/analysis/refresh',
  validate(idParamSchema, 'params'),
  recruiterController.refreshApplicationAnalysis
);

// --- Candidate search (visible profiles only) ---
router.get('/candidates', validate(candidatesQuerySchema, 'query'), recruiterExtras.listCandidates);
router.get('/candidates/:id', validate(idParamSchema, 'params'), recruiterExtras.getCandidateById);

// --- Analytics / billing ---
router.get('/analytics', recruiterExtras.getAnalytics);
router.get('/billing', recruiterExtras.getBilling);

// --- Settings / account / onboarding ---
router.get('/settings', accountController.getSettings);
router.put('/settings', validate(updateSettingsSchema), accountController.updateSettings);
router.delete('/account', validate(deleteAccountSchema), accountController.deleteAccount);
router.post('/onboarding', validate(recruiterOnboardingSchema), recruiterExtras.recruiterOnboarding);

// --- Team invites ---
router.get('/team/invites', validate(teamInvitesQuerySchema, 'query'), recruiterExtras.listTeamInvites);
router.post('/team/invites', validate(createTeamInviteSchema), recruiterExtras.createTeamInvite);
router.delete('/team/invites/:id', validate(idParamSchema, 'params'), recruiterExtras.deleteTeamInvite);

module.exports = router;
