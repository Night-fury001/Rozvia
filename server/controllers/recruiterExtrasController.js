const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { generateUniqueSlug } = require('../utils/slugify');
const { logActivity } = require('../utils/activityLogger');

/**
 * Recruiter (RECRUITER) node-map endpoints: candidate search, analytics,
 * billing placeholder, onboarding, and team invites. Mounted in
 * recruiter.routes.js behind protect + authorize('RECRUITER').
 */

function clean(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined));
}

async function getRecruiterProfileOrThrow(userId) {
  const profile = await prisma.recruiterProfile.findUnique({ where: { userId } });
  if (!profile) {
    throw ApiError.notFound('Recruiter profile not found for this account.');
  }
  return profile;
}

// Candidates are discoverable unless they explicitly hid their profile in
// settings (no settings row = visible, matching the schema default).
const VISIBLE_CANDIDATE = {
  user: {
    isActive: true,
    OR: [{ settings: null }, { settings: { profileVisible: true } }],
  },
};

const CANDIDATE_SUMMARY_SELECT = {
  id: true,
  userId: true,
  fullName: true,
  headline: true,
  avatarUrl: true,
  openToRemote: true,
  yearsExperience: true,
  expectedSalaryMin: true,
  expectedSalaryMax: true,
  preferredRoles: true,
  noticePeriodDays: true,
  updatedAt: true,
  location: { select: { id: true, city: true, state: true, country: true } },
  user: { select: { id: true } },
  skills: {
    select: {
      id: true,
      level: true,
      yearsUsed: true,
      skill: { select: { id: true, name: true, slug: true } },
    },
    orderBy: { createdAt: 'asc' },
  },
};

// GET /api/recruiter/candidates?search&skill&locationId&minExperience&page&limit
const listCandidates = asyncHandler(async (req, res) => {
  const { search, skill, locationId, minExperience, page, limit } = req.query;

  const where = { ...VISIBLE_CANDIDATE };
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: 'insensitive' } },
      { headline: { contains: search, mode: 'insensitive' } },
      { bio: { contains: search, mode: 'insensitive' } },
    ];
  }
  if (skill) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(skill);
    where.skills = {
      some: {
        skill: isUuid
          ? { OR: [{ id: skill }, { name: { contains: skill, mode: 'insensitive' } }] }
          : { name: { contains: skill, mode: 'insensitive' } },
      },
    };
  }
  if (locationId) where.locationId = locationId;
  if (minExperience !== undefined) where.yearsExperience = { gte: minExperience };

  const [candidates, total] = await Promise.all([
    prisma.jobSeekerProfile.findMany({
      where,
      select: CANDIDATE_SUMMARY_SELECT,
      orderBy: { updatedAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.jobSeekerProfile.count({ where }),
  ]);

  return new ApiResponse(
    200,
    {
      candidates,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
    'Candidates retrieved.'
  ).send(res);
});

// GET /api/recruiter/candidates/:id
const getCandidateById = asyncHandler(async (req, res) => {
  const candidate = await prisma.jobSeekerProfile.findFirst({
    where: { id: req.params.id, ...VISIBLE_CANDIDATE },
    include: {
      location: true,
      user: { select: { id: true, createdAt: true } },
      skills: { include: { skill: true }, orderBy: { createdAt: 'asc' } },
      educations: { orderBy: { startDate: 'desc' } },
      experiences: { orderBy: { startDate: 'desc' } },
      projects: { orderBy: { createdAt: 'desc' } },
      certifications: { orderBy: { issueDate: 'desc' } },
  achievements: { select: { id:true,title:true,organization:true,date:true,description:true,proofUrl:true,credentialId:true,proofFileName:true,status:true,reviewNote:true,reviewedAt:true,createdAt:true }, orderBy: { createdAt: 'desc' } },
    },
  });

  if (!candidate) {
    throw ApiError.notFound('Candidate not found.');
  }

  // resumeText is bulk AI-matching input, not recruiter-facing content.
  const { resumeText, phone, ...rest } = candidate; // contact details only after application/message
  return new ApiResponse(200, { candidate: rest }, 'Candidate retrieved.').send(res);
});

// ============================================================================
// ANALYTICS / BILLING
// ============================================================================

const APPLICATION_STATUSES = [
  'PENDING',
  'SHORTLISTED',
  'INTERVIEWING',
  'OFFERED',
  'ACCEPTED',
  'REJECTED',
  'WITHDRAWN',
];

// GET /api/recruiter/analytics
const getAnalytics = asyncHandler(async (req, res) => {
  const recruiterProfile = await getRecruiterProfileOrThrow(req.user.id);
  const jobWhere = { company: { recruiterId: recruiterProfile.id } };
  const applicationWhere = { job: jobWhere };

  const [companies, jobs, statusCounts, interviewCount, accepted] = await Promise.all([
    prisma.company.count({ where: { recruiterId: recruiterProfile.id } }),
    prisma.job.findMany({
      where: jobWhere,
      select: {
        id: true,
        title: true,
        status: true,
        viewCount: true,
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.application.groupBy({
      by: ['status'],
      where: applicationWhere,
      _count: { status: true },
    }),
    prisma.interview.count({ where: { application: applicationWhere } }),
    prisma.application.findMany({
      where: { ...applicationWhere, status: 'ACCEPTED' },
      select: { createdAt: true, updatedAt: true },
    }),
  ]);

  const funnel = Object.fromEntries(APPLICATION_STATUSES.map((s) => [s, 0]));
  for (const row of statusCounts) {
    funnel[row.status] = row._count.status;
  }

  const totalApplications = Object.values(funnel).reduce((a, b) => a + b, 0);
  const totalViews = jobs.reduce((sum, job) => sum + job.viewCount, 0);

  // Time-to-hire proxy: application creation -> ACCEPTED transition
  // (updatedAt of the accepted application). Null when nobody hired yet.
  let timeToHireDays = null;
  if (accepted.length > 0) {
    const totalDays = accepted.reduce(
      (sum, app) => sum + (app.updatedAt - app.createdAt) / (1000 * 60 * 60 * 24),
      0
    );
    timeToHireDays = Math.round((totalDays / accepted.length) * 10) / 10;
  }

  return new ApiResponse(
    200,
    {
      totals: {
        companies,
        jobs: jobs.length,
        openJobs: jobs.filter((j) => j.status === 'OPEN').length,
        applications: totalApplications,
        views: totalViews,
        interviews: interviewCount,
        hires: funnel.ACCEPTED,
      },
      funnel,
      jobs: jobs.map((job) => ({
        id: job.id,
        title: job.title,
        status: job.status,
        views: job.viewCount,
        applications: job._count.applications,
        conversion:
          job.viewCount > 0 ? Math.round((job._count.applications / job.viewCount) * 10000) / 10000 : 0,
      })),
      timeToHireDays,
    },
    'Analytics retrieved.'
  ).send(res);
});

// GET /api/recruiter/billing — no payment provider is integrated yet, so
// this honestly reports the free plan with no invoices.
const getBilling = asyncHandler(async (req, res) => {
  return new ApiResponse(
    200,
    { plan: 'Free', status: 'ACTIVE', invoices: [] },
    'Billing retrieved.'
  ).send(res);
});

// ============================================================================
// ONBOARDING
// ============================================================================

// POST /api/recruiter/onboarding
const recruiterOnboarding = asyncHandler(async (req, res) => {
  const recruiterProfile = await getRecruiterProfileOrThrow(req.user.id);
  const { company: companyInput, ...profileFields } = req.body;

  const profile = await prisma.recruiterProfile.update({
    where: { id: recruiterProfile.id },
    data: { ...clean(profileFields), onboardingCompleted: true },
  });

  let company = null;
  if (companyInput) {
    if (companyInput.headquartersId) {
      const location = await prisma.location.findUnique({
        where: { id: companyInput.headquartersId },
      });
      if (!location) throw ApiError.badRequest('Selected headquarters location does not exist.');
    }

    const existing = await prisma.company.findFirst({
      where: { recruiterId: recruiterProfile.id, name: companyInput.name },
    });

    if (existing) {
      company = await prisma.company.update({
        where: { id: existing.id },
        data: clean(companyInput),
        include: { headquarters: true },
      });
    } else {
      const slug = await generateUniqueSlug(prisma.company, companyInput.name);
      company = await prisma.company.create({
        data: {
          ...clean(companyInput),
          slug,
          recruiterId: recruiterProfile.id,
          verifiedByAdmin: false, // pending admin verification
        },
        include: { headquarters: true },
      });

      await logActivity({
        userId: req.user.id,
        action: 'COMPANY_CREATED',
        entityType: 'Company',
        entityId: company.id,
        description: `Company "${company.name}" created during recruiter onboarding by ${req.user.email}. Pending admin verification.`,
        req,
      });
    }
  }

  return new ApiResponse(200, { profile, company }, 'Onboarding completed.').send(res);
});

// ============================================================================
// TEAM INVITES
// ============================================================================

// GET /api/recruiter/team/invites?companyId
const listTeamInvites = asyncHandler(async (req, res) => {
  const recruiterProfile = await getRecruiterProfileOrThrow(req.user.id);
  const where = { company: { recruiterId: recruiterProfile.id } };
  if (req.query.companyId) where.companyId = req.query.companyId;

  const invites = await prisma.teamInvite.findMany({
    where,
    include: { company: { select: { id: true, name: true, slug: true } } },
    orderBy: { createdAt: 'desc' },
  });

  return new ApiResponse(200, { invites, teamInvites: invites }, 'Team invites retrieved.').send(res);
});

// POST /api/recruiter/team/invites
const createTeamInvite = asyncHandler(async (req, res) => {
  const recruiterProfile = await getRecruiterProfileOrThrow(req.user.id);
  const { companyId, email, role } = req.body;

  const company = await prisma.company.findUnique({ where: { id: companyId } });
  if (!company || company.recruiterId !== recruiterProfile.id) {
    throw ApiError.notFound('Company not found.');
  }

  const duplicate = await prisma.teamInvite.findUnique({
    where: { companyId_email: { companyId, email } },
  });
  if (duplicate) {
    throw ApiError.conflict('This email has already been invited to this company.');
  }

  const invite = await prisma.teamInvite.create({
    data: { companyId, email, role, invitedById: req.user.id },
    include: { company: { select: { id: true, name: true, slug: true } } },
  });

  return new ApiResponse(201, { invite, teamInvite: invite }, 'Team invite created.').send(res);
});

// DELETE /api/recruiter/team/invites/:id
const deleteTeamInvite = asyncHandler(async (req, res) => {
  const recruiterProfile = await getRecruiterProfileOrThrow(req.user.id);
  const invite = await prisma.teamInvite.findUnique({
    where: { id: req.params.id },
    include: { company: { select: { recruiterId: true } } },
  });
  if (!invite || invite.company.recruiterId !== recruiterProfile.id) {
    throw ApiError.notFound('Team invite not found.');
  }

  await prisma.teamInvite.delete({ where: { id: invite.id } });
  return new ApiResponse(200, { deleted: true, deletedId: invite.id }, 'Team invite deleted.').send(res);
});

module.exports = {
  listCandidates,
  getCandidateById,
  getAnalytics,
  getBilling,
  recruiterOnboarding,
  listTeamInvites,
  createTeamInvite,
  deleteTeamInvite,
};
