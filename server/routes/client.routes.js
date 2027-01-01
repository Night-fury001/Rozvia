const express = require('express');
const clientController = require('../controllers/clientController');
const candidateExtras = require('../controllers/candidateExtrasController');
const accountController = require('../controllers/accountController');
const jobController = require('../controllers/jobController');
const candidateTools = require('../controllers/candidateToolsController');
const { protect, optionalAuth } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/rbacMiddleware');
const { resumeUpload, imageUpload } = require('../middleware/uploadMiddleware');
const { uploadLimiter } = require('../middleware/rateLimiters');
const validate = require('../middleware/validateMiddleware');
const { idParamSchema, jobIdParamSchema, paginationQuerySchema } = require('../validators/common.validators');
const { jobSearchQuerySchema } = require('../validators/job.validators');
const {
  updateProfileSchema,
  educationSchema,
  updateEducationSchema,
  experienceSchema,
  updateExperienceSchema,
  projectSchema,
  updateProjectSchema,
  certificationSchema,
  updateCertificationSchema,
  addSkillSchema,
  updateSkillSchema,
} = require('../validators/client.validators');
const { applySchema, myApplicationsQuerySchema } = require('../validators/application.validators');
const { recommendationsQuerySchema } = require('../validators/ai.validators');
const {
  createJobAlertSchema,
  updateJobAlertSchema,
  candidateOnboardingSchema,
  updateSettingsSchema,
  deleteAccountSchema,
} = require('../validators/platform.validators');

const router = express.Router();

// --- Public job browsing (optional auth — used to flag "isSaved" for logged-in job seekers) ---
// Mounted BEFORE the auth gate below so anonymous visitors can browse jobs.
router.get('/jobs', optionalAuth, validate(jobSearchQuerySchema, 'query'), jobController.searchJobs);
router.get('/jobs/:slug', optionalAuth, jobController.getJobBySlug);

// Achievement proof: owner or Achievement Verifier admin (checked in controller).
router.get('/achievements/:id/proof', protect, validate(idParamSchema, 'params'), candidateTools.downloadAchievementProof);

// Every route below this line requires an authenticated CLIENT (job seeker).
router.use(protect, authorize('CLIENT'));

// Note: category/location/skill dropdown lookups are served by the shared
// public /api/taxonomy/* endpoints, not duplicated here.

// --- Profile ---
router.get('/profile', clientController.getMyProfile);
router.put('/profile', validate(updateProfileSchema), clientController.updateMyProfile);

// --- Resume upload ---
router.post('/profile/resume', uploadLimiter, resumeUpload.single('resume'), clientController.uploadResume);
router.delete('/profile/resume', clientController.deleteResume);

// --- Avatar upload ---
router.post('/profile/avatar', uploadLimiter, imageUpload.single('avatar'), clientController.uploadAvatar);
router.delete('/profile/avatar', clientController.deleteAvatar);

// --- Education ---
router.post('/educations', validate(educationSchema), clientController.addEducation);
router.put(
  '/educations/:id',
  validate(idParamSchema, 'params'),
  validate(updateEducationSchema),
  clientController.updateEducation
);
router.delete('/educations/:id', validate(idParamSchema, 'params'), clientController.deleteEducation);

// --- Experience ---
router.post('/experiences', validate(experienceSchema), clientController.addExperience);
router.put(
  '/experiences/:id',
  validate(idParamSchema, 'params'),
  validate(updateExperienceSchema),
  clientController.updateExperience
);
router.delete('/experiences/:id', validate(idParamSchema, 'params'), clientController.deleteExperience);

// --- Projects ---
router.post('/projects', validate(projectSchema), clientController.addProject);
router.put(
  '/projects/:id',
  validate(idParamSchema, 'params'),
  validate(updateProjectSchema),
  clientController.updateProject
);
router.delete('/projects/:id', validate(idParamSchema, 'params'), clientController.deleteProject);

// --- Certifications ---
router.post('/certifications', validate(certificationSchema), clientController.addCertification);
router.put(
  '/certifications/:id',
  validate(idParamSchema, 'params'),
  validate(updateCertificationSchema),
  clientController.updateCertification
);
router.delete(
  '/certifications/:id',
  validate(idParamSchema, 'params'),
  clientController.deleteCertification
);

// --- Skills ---
router.post('/skills', validate(addSkillSchema), clientController.addSkill);
router.put(
  '/skills/:id',
  validate(idParamSchema, 'params'),
  validate(updateSkillSchema),
  clientController.updateSkill
);
router.delete('/skills/:id', validate(idParamSchema, 'params'), clientController.removeSkill);

// --- Applications ---
router.post(
  '/jobs/:jobId/apply',
  validate(jobIdParamSchema, 'params'),
  validate(applySchema),
  clientController.applyToJob
);
router.get('/applications', validate(myApplicationsQuerySchema, 'query'), clientController.getMyApplications);
router.get('/applications/:id', validate(idParamSchema, 'params'), clientController.getApplicationById);
router.patch(
  '/applications/:id/withdraw',
  validate(idParamSchema, 'params'),
  clientController.withdrawApplication
);
router.get(
  '/applications/:id/analysis',
  validate(idParamSchema, 'params'),
  clientController.getApplicationAnalysis
);

// --- AI matching ---
router.get('/jobs/:jobId/match', validate(jobIdParamSchema, 'params'), clientController.getJobMatch);
router.get(
  '/recommendations',
  validate(recommendationsQuerySchema, 'query'),
  clientController.getRecommendedJobs
);

// --- Saved jobs ---
router.post('/jobs/:jobId/save', validate(jobIdParamSchema, 'params'), clientController.saveJob);
router.delete('/jobs/:jobId/save', validate(jobIdParamSchema, 'params'), clientController.unsaveJob);
router.get('/saved-jobs', validate(paginationQuerySchema, 'query'), clientController.getSavedJobs);

// --- Dashboard ---
router.get('/dashboard', clientController.getDashboard);

// --- Job alerts ---
router.get('/job-alerts', candidateExtras.listJobAlerts);
router.post('/job-alerts', validate(createJobAlertSchema), candidateExtras.createJobAlert);
router.patch(
  '/job-alerts/:id',
  validate(idParamSchema, 'params'),
  validate(updateJobAlertSchema),
  candidateExtras.updateJobAlert
);
router.delete('/job-alerts/:id', validate(idParamSchema, 'params'), candidateExtras.deleteJobAlert);

// --- Interviews (own) ---
router.get('/interviews', candidateExtras.listMyInterviews);

// --- Multi-resume (default mirrors onto profile resumeUrl/resumeText) ---
router.get('/resumes', candidateExtras.listResumes);
router.post('/resumes', uploadLimiter, resumeUpload.single('resume'), candidateExtras.createResume);
router.post('/resumes/extract-skills', candidateExtras.extractSkillsFromMyResume);
router.patch('/resumes/:id/default', validate(idParamSchema, 'params'), candidateExtras.setDefaultResume);
router.delete('/resumes/:id', validate(idParamSchema, 'params'), candidateExtras.deleteResumeById);

// --- Settings / account / onboarding ---
router.get('/settings', accountController.getSettings);
router.put('/settings', validate(updateSettingsSchema), accountController.updateSettings);
router.delete('/account', validate(deleteAccountSchema), accountController.deleteAccount);
router.post('/onboarding', validate(candidateOnboardingSchema), candidateExtras.candidateOnboarding);

// --- Resume score / builder / mock interview ---
router.get('/tools/resume-score', candidateTools.getResumeScore);
router.get('/tools/resume-drafts', candidateTools.listDrafts);
router.post('/tools/resume-drafts', candidateTools.saveDraft);
router.patch('/tools/resume-drafts/:id/default', validate(idParamSchema, 'params'), candidateTools.setDefaultDraft);
router.post('/tools/mock-interview/start', candidateTools.startMock);
router.post('/tools/mock-interview/submit', candidateTools.submitMock);

// --- Skill verification tests ---
router.post('/tools/skill-test/start', candidateTools.startSkillTest);
router.post('/tools/skill-test/answer', candidateTools.answerSkillTest);
router.get('/tools/skill-test/history', candidateTools.skillTestHistory);

// --- Achievements (proof + verification) ---
router.post('/achievements', candidateTools.createAchievement);
router.put('/achievements/:id', validate(idParamSchema, 'params'), candidateTools.updateAchievement);
router.delete('/achievements/:id', validate(idParamSchema, 'params'), candidateTools.deleteAchievement);

// --- Career Plus: govt exams, cover letter, roadmap, referral, tracker ---
router.get('/gov-exams', candidateTools.listGovExams);
router.get('/gov-exams/reminders', candidateTools.myExamReminders);
router.post('/gov-exams/:id/remind', validate(idParamSchema, 'params'), candidateTools.toggleExamReminder);
router.post('/tools/cover-letter', candidateTools.generateCoverLetter);
router.get('/tools/roadmap', candidateTools.getRoadmap);
router.post('/tools/roadmap', candidateTools.saveRoadmap);
router.get('/referral', candidateTools.getReferral);
router.get('/tracker', candidateTools.listTracker);
router.post('/tracker', candidateTools.createTracker);
router.patch('/tracker/:id', validate(idParamSchema, 'params'), candidateTools.updateTracker);
router.delete('/tracker/:id', validate(idParamSchema, 'params'), candidateTools.deleteTracker);

module.exports = router;
