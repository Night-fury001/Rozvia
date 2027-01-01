const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');

const JOB_CARD_SELECT = {
  id: true,
  title: true,
  slug: true,
  jobType: true,
  workMode: true,
  experienceLevel: true,
  salaryMin: true,
  salaryMax: true,
  currency: true,
  status: true,
  vacancies: true,
  applicationDeadline: true,
  sourceName: true,
  sourceUrl: true,
  postedAt: true,
  importedAt: true,
  verificationStatus: true,
  verifiedAt: true,
  verificationNote: true,
  isFeatured: true,
  featuredUntil: true,
  jobField: true,
  eligibleDegrees: true,
  createdAt: true,
  company: {
    select: { id: true, name: true, slug: true, logo: true, verifiedByAdmin: true },
  },
  category: { select: { id: true, name: true, slug: true } },
  location: { select: { id: true, city: true, state: true, country: true } },
  requiredSkills: {
    select: { isRequired: true, skill: { select: { id: true, name: true } } },
  },
  _count: { select: { applications: true } },
};

/**
 * Attaches an `isSaved` boolean to each job for the current CLIENT user, if
 * any. No-op for anonymous visitors or non-CLIENT roles.
 */
async function annotateSavedState(jobs, user) {
  if (!user || user.role !== 'CLIENT' || jobs.length === 0) {
    return jobs.map((job) => ({ ...job, isSaved: false }));
  }

  const profile = await prisma.jobSeekerProfile.findUnique({
    where: { userId: user.id },
    select: { id: true },
  });
  if (!profile) return jobs.map((job) => ({ ...job, isSaved: false }));

  const saved = await prisma.savedJob.findMany({
    where: { profileId: profile.id, jobId: { in: jobs.map((j) => j.id) } },
    select: { jobId: true },
  });
  const savedIds = new Set(saved.map((s) => s.jobId));

  return jobs.map((job) => ({ ...job, isSaved: savedIds.has(job.id) }));
}

/**
 * Builds the sort order for job search results based on the requested key.
 */
function buildOrderBy(sortBy) {
  const featuredFirst = [{ isFeatured: 'desc' }, { featuredUntil: { sort: 'desc', nulls: 'last' } }];
  switch (sortBy) {
    case 'salary_high':
      return [...featuredFirst, { salaryMax: 'desc' }, { postedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }];
    case 'salary_low':
      return [...featuredFirst, { salaryMin: 'asc' }, { postedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }];
    case 'oldest':
      return [...featuredFirst, { postedAt: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }];
    case 'newest':
    default:
      return [...featuredFirst, { postedAt: { sort: 'desc', nulls: 'last' } }, { createdAt: 'desc' }];
  }
}

// ============================================================================
// GET /api/client/jobs  (public â€” optionalAuth)
// ============================================================================
const searchJobs = asyncHandler(async (req, res) => {
  const {
    keyword,
    categoryId,
    locationId,
    location,
    jobType,
    workMode,
    experienceLevel,
    salaryMin,
    postedWithinDays,
    verifiedOnly,
    field,
    degree,
    skillIds,
    sortBy,
    page,
    limit,
  } = req.query;

  // Auto-unfeature expired featured jobs at most once per 10 minutes per
  // instance — doing this write on every list request added a full DB
  // round-trip to every page load.
  if (Date.now() - (global.__rozviaUnfeatureAt || 0) > 10 * 60 * 1000) {
    global.__rozviaUnfeatureAt = Date.now();
    prisma.job.updateMany({ where: { isFeatured: true, featuredUntil: { lt: new Date() } }, data: { isFeatured: false, featuredRequestStatus: 'NONE' } }).catch(() => {});
  }
  const where = {
    status: 'OPEN',
    reviewStatus: 'APPROVED',
    company: { verifiedByAdmin: true },
  };

  if (keyword) {
    where.OR = [
      { title: { contains: keyword, mode: 'insensitive' } },
      { description: { contains: keyword, mode: 'insensitive' } },
      { company: { name: { contains: keyword, mode: 'insensitive' } } },
    ];
  }
  if (categoryId) where.categoryId = categoryId;
  if (locationId) where.locationId = locationId;
  if (location) {
    where.location = {
      OR: [
        { city: { contains: location, mode: 'insensitive' } },
        { state: { contains: location, mode: 'insensitive' } },
        { country: { contains: location, mode: 'insensitive' } },
      ],
    };
  }
  if (field) where.jobField = field;
  if (degree) where.eligibleDegrees = { has: degree };
  if (jobType) where.jobType = jobType;
  if (workMode) where.workMode = workMode;
  if (experienceLevel) where.experienceLevel = experienceLevel;
  if (salaryMin) where.salaryMax = { gte: salaryMin };
  if (verifiedOnly) {
    // Verified imported jobs, plus internal jobs (company already gated
    // to verifiedByAdmin above).
    where.AND = [
      ...(where.AND || []),
      { OR: [{ verificationStatus: 'VERIFIED' }, { sourceName: null }] },
    ];
  }
  if (postedWithinDays) {
    const cutoff = new Date(Date.now() - postedWithinDays * 24 * 60 * 60 * 1000);
    where.AND = [
      ...(where.AND || []),
      { OR: [{ postedAt: { gte: cutoff } }, { postedAt: null, createdAt: { gte: cutoff } }] },
    ];
  }
  if (skillIds && skillIds.length > 0) {
    where.requiredSkills = { some: { skillId: { in: skillIds } } };
  }

  // Field counts change rarely: cache 5 minutes per instance instead of a
  // groupBy on every request.
  const cachedFacets = global.__rozviaFieldFacets;
  const facetsPromise = cachedFacets && Date.now() - cachedFacets.at < 5 * 60 * 1000
    ? Promise.resolve(cachedFacets.rows)
    : prisma.job.groupBy({ by: ['jobField'], where: { status: 'OPEN', reviewStatus: 'APPROVED', company: { verifiedByAdmin: true } }, _count: { _all: true } })
        .then((rows) => { global.__rozviaFieldFacets = { at: Date.now(), rows }; return rows; })
        .catch(() => []);
  const [jobs, total, fieldFacets] = await Promise.all([
    prisma.job.findMany({
      where,
      select: JOB_CARD_SELECT,
      orderBy: buildOrderBy(sortBy),
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.job.count({ where }),
    facetsPromise,
  ]);

  const annotated = await annotateSavedState(jobs, req.user);

  return new ApiResponse(
    200,
    {
      jobs: annotated,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      fieldCounts: Object.fromEntries(fieldFacets.map((f) => [f.jobField || 'Other', f._count._all])),
    },
    'Jobs retrieved successfully.'
  ).send(res);
});

// ============================================================================
// GET /api/client/jobs/:slug  (public â€” optionalAuth)
// ============================================================================
const getJobBySlug = asyncHandler(async (req, res) => {
  const { slug } = req.params;

  const job = await prisma.job.findUnique({
    where: { slug },
    include: {
      company: {
        select: {
          id: true,
          name: true,
          slug: true,
          logo: true,
          website: true,
          description: true,
          industry: true,
          size: true,
          verifiedByAdmin: true,
          headquarters: { select: { city: true, state: true, country: true } },
          recruiter: { select: { userId: true } },
        },
      },
      category: true,
      location: true,
      requiredSkills: { include: { skill: true } },
      _count: { select: { applications: true } },
    },
  });

  if (!job) {
    throw ApiError.notFound('Job posting not found.');
  }

  const isOwnerOrAdmin =
    req.user &&
    (req.user.role === 'ADMIN' ||
      (req.user.role === 'RECRUITER' && job.company.recruiter.userId === req.user.id));

  if (job.status !== 'OPEN' && !isOwnerOrAdmin) {
    throw ApiError.notFound('Job posting not found.');
  }

  // Unverified companies' jobs stay hidden publicly, including direct slug
  // links — same gate as search/recommendations/apply.
  if ((!job.company.verifiedByAdmin || job.reviewStatus !== 'APPROVED') && !isOwnerOrAdmin) {
    throw ApiError.notFound('Job posting not found.');
  }

  if (job.status === 'OPEN' && !isOwnerOrAdmin) {
    await prisma.job.update({ where: { id: job.id }, data: { viewCount: { increment: 1 } } });
  }

  const [annotated] = await annotateSavedState([job], req.user);

  return new ApiResponse(200, { job: annotated }, 'Job details retrieved.').send(res);
});

module.exports = { searchJobs, getJobBySlug };

