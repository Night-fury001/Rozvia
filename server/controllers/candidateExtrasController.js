const path = require('path');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { deleteFileIfExists, extractResumeText } = require('../utils/fileUtils');
const { slugify, generateUniqueSlug } = require('../utils/slugify');
const { addSkillsFromResumeText } = require('../utils/skillExtraction');

/**
 * Candidate (CLIENT) node-map endpoints: job alerts, interview list,
 * multi-resume management, and onboarding. Mounted in client.routes.js
 * behind protect + authorize('CLIENT').
 */

function clean(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

async function getOwnProfileOrThrow(userId, include = undefined) {
  const profile = await prisma.jobSeekerProfile.findUnique({ where: { userId }, include });
  if (!profile) {
    throw ApiError.notFound('Job seeker profile not found for this account.');
  }
  return profile;
}

const PROFILE_INCLUDE = {
  location: true,
  skills: { include: { skill: true }, orderBy: { createdAt: 'asc' } },
  educations: { orderBy: { startDate: 'desc' } },
  experiences: { orderBy: { startDate: 'desc' } },
  projects: { orderBy: { createdAt: 'desc' } },
  certifications: { orderBy: { issueDate: 'desc' } },
};

// ============================================================================
// JOB ALERTS
// ============================================================================

async function assertAlertRefs({ categoryId, locationId }) {
  if (categoryId) {
    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) throw ApiError.badRequest('Selected category does not exist.');
  }
  if (locationId) {
    const location = await prisma.location.findUnique({ where: { id: locationId } });
    if (!location) throw ApiError.badRequest('Selected location does not exist.');
  }
}

const ALERT_INCLUDE = {
  category: { select: { id: true, name: true, slug: true } },
  location: { select: { id: true, city: true, state: true, country: true } },
};

// GET /api/client/job-alerts
const listJobAlerts = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const jobAlerts = await prisma.jobAlert.findMany({
    where: { profileId: profile.id },
    include: ALERT_INCLUDE,
    orderBy: { createdAt: 'desc' },
  });
  return new ApiResponse(200, { jobAlerts, alerts: jobAlerts }, 'Job alerts retrieved.').send(res);
});

// POST /api/client/job-alerts
const createJobAlert = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  await assertAlertRefs(req.body);
  const jobAlert = await prisma.jobAlert.create({
    data: { ...clean(req.body), profileId: profile.id },
    include: ALERT_INCLUDE,
  });
  return new ApiResponse(201, { jobAlert, alert: jobAlert }, 'Job alert created.').send(res);
});

// PATCH /api/client/job-alerts/:id
const updateJobAlert = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const existing = await prisma.jobAlert.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.profileId !== profile.id) {
    throw ApiError.notFound('Job alert not found.');
  }
  await assertAlertRefs(req.body);
  const jobAlert = await prisma.jobAlert.update({
    where: { id: existing.id },
    data: clean(req.body),
    include: ALERT_INCLUDE,
  });
  return new ApiResponse(200, { jobAlert, alert: jobAlert }, 'Job alert updated.').send(res);
});

// DELETE /api/client/job-alerts/:id
const deleteJobAlert = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const existing = await prisma.jobAlert.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.profileId !== profile.id) {
    throw ApiError.notFound('Job alert not found.');
  }
  await prisma.jobAlert.delete({ where: { id: existing.id } });
  return new ApiResponse(200, { deleted: true, deletedId: existing.id }, 'Job alert deleted.').send(res);
});

// ============================================================================
// INTERVIEWS (own)
// ============================================================================

// GET /api/client/interviews
const listMyInterviews = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const rows = await prisma.interview.findMany({
    where: { application: { applicantId: profile.id } },
    include: {
      application: {
        select: {
          id: true,
          status: true,
          job: {
            select: {
              id: true,
              title: true,
              slug: true,
              jobType: true,
              workMode: true,
              location: { select: { id: true, city: true, state: true, country: true } },
              category: { select: { id: true, name: true, slug: true } },
              company: { select: { id: true, name: true, slug: true, logo: true } },
            },
          },
        },
      },
    },
    orderBy: { scheduledAt: 'asc' },
  });

  const interviews = rows.map((row) => ({
    ...row,
    applicationId: row.application.id,
    applicationStatus: row.application.status,
    job: row.application.job,
    company: row.application.job.company,
  }));

  return new ApiResponse(200, { interviews }, 'Interviews retrieved.').send(res);
});

// ============================================================================
// MULTI-RESUME
// The default Resume row is mirrored onto JobSeekerProfile.resumeUrl /
// resumeText so existing single-resume flows (apply, AI matching) keep
// working unchanged.
// ============================================================================

async function syncProfileResume(profileId, resume) {
  await prisma.jobSeekerProfile.update({
    where: { id: profileId },
    data: {
      resumeUrl: resume ? resume.fileUrl : null,
      resumeText: resume ? resume.fileText : null,
    },
  });
}

async function makeDefaultResume(profileId, resumeId) {
  const [, resume] = await prisma.$transaction([
    prisma.resume.updateMany({
      where: { profileId, isDefault: true, NOT: { id: resumeId } },
      data: { isDefault: false },
    }),
    prisma.resume.update({ where: { id: resumeId }, data: { isDefault: true } }),
  ]);
  await syncProfileResume(profileId, resume);
  return resume;
}


const RESUME_MIME_BY_EXT = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.doc': 'application/msword',
};

/**
 * Stored resume text first; if that is missing (older upload, extraction
 * failed at upload time), re-parse the stored file. Uploads live under
 * /tmp on Vercel and server/uploads locally.
 */
async function resolveResumeText(fileUrl, storedText) {
  if (storedText && storedText.trim()) return storedText;
  if (!fileUrl) return null;
  const root =
    process.env.UPLOAD_ROOT ||
    (process.env.VERCEL ? '/tmp/uploads' : path.join(__dirname, '..', 'uploads'));
  const relative = fileUrl.replace(/^\/uploads\//, '');
  const absolutePath = path.join(root, relative);
  const mimetype = RESUME_MIME_BY_EXT[path.extname(fileUrl).toLowerCase()];
  if (!mimetype) return null;
  return extractResumeText(absolutePath, mimetype);
}

// GET /api/client/resumes
const listResumes = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const resumes = await prisma.resume.findMany({
    where: { profileId: profile.id },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });
  return new ApiResponse(200, { resumes }, 'Resumes retrieved.').send(res);
});

// POST /api/client/resumes (multipart: field "resume", optional isDefault)
const createResume = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw ApiError.badRequest('No resume file was uploaded. Attach a PDF or DOCX file.');
  }
  const profile = await getOwnProfileOrThrow(req.user.id);
  const fileUrl = `/uploads/resumes/${req.file.filename}`;
  const fileText = await extractResumeText(req.file.path, req.file.mimetype);

  const existingCount = await prisma.resume.count({ where: { profileId: profile.id } });
  const wantsDefault =
    req.body.isDefault === true || req.body.isDefault === 'true' || existingCount === 0;

  let resume = await prisma.resume.create({
    data: {
      profileId: profile.id,
      fileName: req.file.originalname,
      fileUrl,
      fileText,
      isDefault: false,
    },
  });

  if (wantsDefault) {
    resume = await makeDefaultResume(profile.id, resume.id);
  }

  const skillExtraction = await addSkillsFromResumeText(prisma, profile.id, fileText);

  return new ApiResponse(
    201,
    { resume, skillExtraction, addedSkills: skillExtraction.addedSkills },
    skillExtraction.addedSkills.length
      ? `Resume uploaded. ${skillExtraction.message}`
      : 'Resume uploaded successfully.'
  ).send(res);
});

// PATCH /api/client/resumes/:id/default
const setDefaultResume = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const existing = await prisma.resume.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.profileId !== profile.id) {
    throw ApiError.notFound('Resume not found.');
  }
  const resume = await makeDefaultResume(profile.id, existing.id);
  const text = await resolveResumeText(resume.fileUrl, resume.fileText);
  const skillExtraction = await addSkillsFromResumeText(prisma, profile.id, text);
  return new ApiResponse(
    200,
    { resume, skillExtraction, addedSkills: skillExtraction.addedSkills },
    skillExtraction.addedSkills.length
      ? `Default resume updated. ${skillExtraction.message}`
      : 'Default resume updated.'
  ).send(res);
});

// DELETE /api/client/resumes/:id — deleting the default promotes the most
// recent remaining resume (or clears the profile resume if none remain).
const deleteResumeById = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const existing = await prisma.resume.findUnique({ where: { id: req.params.id } });
  if (!existing || existing.profileId !== profile.id) {
    throw ApiError.notFound('Resume not found.');
  }

  await prisma.resume.delete({ where: { id: existing.id } });
  await deleteFileIfExists(existing.fileUrl);

  if (existing.isDefault) {
    const next = await prisma.resume.findFirst({
      where: { profileId: profile.id },
      orderBy: { createdAt: 'desc' },
    });
    if (next) {
      await makeDefaultResume(profile.id, next.id);
    } else if (profile.resumeUrl === existing.fileUrl) {
      await syncProfileResume(profile.id, null);
    }
  }

  return new ApiResponse(200, { deleted: true, deletedId: existing.id }, 'Resume deleted.').send(res);
});


// POST /api/client/resumes/extract-skills — extract skills from the
// candidate's default resume (or profile resume) on demand.
const extractSkillsFromMyResume = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const defaultResume = await prisma.resume.findFirst({
    where: { profileId: profile.id, isDefault: true },
  });
  const fileUrl = (defaultResume && defaultResume.fileUrl) || profile.resumeUrl;
  const storedText = (defaultResume && defaultResume.fileText) || profile.resumeText;
  if (!fileUrl && !storedText) {
    throw ApiError.badRequest('Upload a resume first, then extract skills from it.');
  }
  const text = await resolveResumeText(fileUrl, storedText);
  const skillExtraction = await addSkillsFromResumeText(prisma, profile.id, text);
  return new ApiResponse(
    200,
    { skillExtraction, addedSkills: skillExtraction.addedSkills },
    skillExtraction.message
  ).send(res);
});

// ============================================================================
// ONBOARDING
// ============================================================================

async function findOrCreateSkill(name) {
  const trimmed = name.trim();
  const slug = slugify(trimmed);
  const bySlug = await prisma.skill.findUnique({ where: { slug } });
  if (bySlug) return bySlug;
  const byName = await prisma.skill.findUnique({ where: { name: trimmed } });
  if (byName) return byName;
  const uniqueSlug = await generateUniqueSlug(prisma.skill, trimmed);
  return prisma.skill.create({ data: { name: trimmed, slug: uniqueSlug } });
}

// POST /api/client/onboarding
const candidateOnboarding = asyncHandler(async (req, res) => {
  const profile = await getOwnProfileOrThrow(req.user.id);
  const { skills, ...fields } = req.body;

  if (fields.locationId) {
    const location = await prisma.location.findUnique({ where: { id: fields.locationId } });
    if (!location) throw ApiError.badRequest('Selected location does not exist.');
  }

  await prisma.jobSeekerProfile.update({
    where: { id: profile.id },
    data: { ...clean(fields), onboardingCompleted: true },
  });

  for (const skillName of skills || []) {
    // eslint-disable-next-line no-await-in-loop
    const skill = await findOrCreateSkill(skillName);
    // eslint-disable-next-line no-await-in-loop
    await prisma.userSkill.upsert({
      where: { profileId_skillId: { profileId: profile.id, skillId: skill.id } },
      update: {},
      create: { profileId: profile.id, skillId: skill.id },
    });
  }

  const updated = await prisma.jobSeekerProfile.findUnique({
    where: { id: profile.id },
    include: PROFILE_INCLUDE,
  });

  return new ApiResponse(200, { profile: updated }, 'Onboarding completed.').send(res);
});

module.exports = {
  listJobAlerts,
  createJobAlert,
  updateJobAlert,
  deleteJobAlert,
  listMyInterviews,
  listResumes,
  createResume,
  setDefaultResume,
  deleteResumeById,
  extractSkillsFromMyResume,
  candidateOnboarding,
};
