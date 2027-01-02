const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { sendEmail, isSmtpConfigured } = require('../utils/emailService');

/**
 * Public (unauthenticated) pages: company directory, category browse,
 * salary insights, contact form, and CMS-backed static content.
 * Only admin-verified companies and their OPEN jobs are ever exposed here.
 */

const OPEN_VERIFIED_JOB = { status: 'OPEN', reviewStatus: 'APPROVED', company: { verifiedByAdmin: true } };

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
  createdAt: true,
  company: { select: { id: true, name: true, slug: true, logo: true, verifiedByAdmin: true } },
  category: { select: { id: true, name: true, slug: true } },
  location: { select: { id: true, city: true, state: true, country: true } },
  requiredSkills: { select: { isRequired: true, skill: { select: { id: true, name: true } } } },
};

function paginationMeta(page, limit, total) {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

function shapeCompany(company) {
  const { _count, ...rest } = company;
  return { ...rest, openJobs: _count ? _count.jobs : 0 };
}

// GET /api/public/companies?search&page&limit
const listPublicCompanies = asyncHandler(async (req, res) => {
  const { search, page, limit } = req.query;

  const where = { verifiedByAdmin: true };
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { industry: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [companies, total] = await Promise.all([
    prisma.company.findMany({
      where,
      select: {
        id: true,
        name: true,
        slug: true,
        logo: true,
        banner: true,
        industry: true,
        size: true,
        description: true,
        website: true,
        foundedYear: true,
        headquarters: { select: { id: true, city: true, state: true, country: true } },
        _count: { select: { jobs: { where: { status: 'OPEN', reviewStatus: 'APPROVED' } } } },
      },
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.company.count({ where }),
  ]);

  return new ApiResponse(
    200,
    { companies: companies.map(shapeCompany), pagination: paginationMeta(page, limit, total) },
    'Companies retrieved.'
  ).send(res);
});

// GET /api/public/companies/:slug
const getPublicCompany = asyncHandler(async (req, res) => {
  const company = await prisma.company.findUnique({
    where: { slug: req.params.slug },
    include: {
      headquarters: { select: { id: true, city: true, state: true, country: true } },
      _count: { select: { jobs: { where: { status: 'OPEN', reviewStatus: 'APPROVED' } } } },
    },
  });

  if (!company || !company.verifiedByAdmin) {
    throw ApiError.notFound('Company not found.');
  }

  const openJobsList = await prisma.job.findMany({
    where: { companyId: company.id, status: 'OPEN', reviewStatus: 'APPROVED' },
    select: JOB_CARD_SELECT,
    orderBy: { createdAt: 'desc' },
  });

  const { recruiterId, verificationNote, ...publicFields } = shapeCompany(company);
  return new ApiResponse(
    200,
    { company: { ...publicFields, openJobsList } },
    'Company retrieved.'
  ).send(res);
});

// GET /api/public/categories
const listPublicCategories = asyncHandler(async (req, res) => {
  const categories = await prisma.category.findMany({
    where: { isActive: true },
    select: {
      id: true,
      name: true,
      slug: true,
      description: true,
      icon: true,
      _count: { select: { jobs: { where: OPEN_VERIFIED_JOB } } },
    },
    orderBy: { name: 'asc' },
  });

  return new ApiResponse(
    200,
    {
      categories: categories.map(({ _count, ...rest }) => ({ ...rest, openJobs: _count.jobs })),
    },
    'Categories retrieved.'
  ).send(res);
});

/**
 * Aggregates salary stats for a group of jobs. Jobs may carry only a min or
 * only a max; averages use whichever bound is present, min/max span both.
 */
function salaryStats(jobs) {
  const mins = jobs.map((j) => j.salaryMin).filter((v) => v !== null && v !== undefined);
  const maxs = jobs.map((j) => j.salaryMax).filter((v) => v !== null && v !== undefined);
  const avg = (arr) => (arr.length ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length) : null);
  return {
    jobCount: jobs.length,
    avgMin: avg(mins),
    avgMax: avg(maxs),
    min: mins.length || maxs.length ? Math.min(...mins, ...maxs) : null,
    max: mins.length || maxs.length ? Math.max(...mins, ...maxs) : null,
  };
}

function locationLabel(location) {
  if (!location) return null;
  return [location.city, location.state, location.country].filter(Boolean).join(', ');
}

// GET /api/public/salaries
// Computed live from OPEN jobs at verified companies that disclose salary.
// Returns honest empty arrays when no such jobs exist — never fabricated.
const getPublicSalaries = asyncHandler(async (req, res) => {
  const jobs = await prisma.job.findMany({
    where: {
      ...OPEN_VERIFIED_JOB,
      OR: [{ salaryMin: { not: null } }, { salaryMax: { not: null } }],
    },
    select: {
      salaryMin: true,
      salaryMax: true,
      currency: true,
      category: { select: { id: true, name: true, slug: true } },
      location: { select: { id: true, city: true, state: true, country: true } },
    },
  });

  const byCategoryLocation = new Map();
  const byCategory = new Map();
  const byLocation = new Map();

  for (const job of jobs) {
    const currency = job.currency || 'USD';
    const catKey = `${job.category.id}|${currency}`;
    const locKey = `${job.location.id}|${currency}`;
    const bothKey = `${catKey}|${job.location.id}`;

    if (!byCategoryLocation.has(bothKey)) {
      byCategoryLocation.set(bothKey, {
        category: job.category.name,
        categoryId: job.category.id,
        categorySlug: job.category.slug,
        location: locationLabel(job.location),
        locationId: job.location.id,
        currency,
        jobs: [],
      });
    }
    byCategoryLocation.get(bothKey).jobs.push(job);

    if (!byCategory.has(catKey)) {
      byCategory.set(catKey, {
        category: job.category.name,
        categoryId: job.category.id,
        categorySlug: job.category.slug,
        currency,
        jobs: [],
      });
    }
    byCategory.get(catKey).jobs.push(job);

    if (!byLocation.has(locKey)) {
      byLocation.set(locKey, {
        location: locationLabel(job.location),
        locationId: job.location.id,
        currency,
        jobs: [],
      });
    }
    byLocation.get(locKey).jobs.push(job);
  }

  const finish = (map) =>
    [...map.values()]
      .map(({ jobs: groupJobs, ...rest }) => ({ ...rest, ...salaryStats(groupJobs) }))
      .sort((a, b) => b.jobCount - a.jobCount);

  return new ApiResponse(
    200,
    {
      salaries: finish(byCategoryLocation),
      byCategory: finish(byCategory),
      byLocation: finish(byLocation),
    },
    'Salary insights retrieved.'
  ).send(res);
});

// POST /api/public/contact
const submitContact = asyncHandler(async (req, res) => {
  const { website_hp, ...body } = req.body;
  if (website_hp) return new ApiResponse(201, { contact: null }, 'Message received. We will get back to you soon.').send(res);
  const contact = await prisma.contactMessage.create({ data: body });

  // Best-effort inbox notification; the saved message is the source of truth
  // and a missing/failing mail setup must never fail the request.
  const inbox = process.env.CONTACT_INBOX_EMAIL;
  if (isSmtpConfigured && inbox) {
    try {
      await sendEmail({
        to: inbox,
        subject: `[Contact] ${contact.subject}`,
        text: `From: ${contact.name} <${contact.email}>\n\n${contact.message}`,
      });
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[publicController.submitContact] Email notification failed:', err.message);
    }
  }

  return new ApiResponse(201, { contact }, 'Message received. We will get back to you soon.').send(res);
});

// GET /api/public/content/:key — null (not 404) so the frontend can fall
// back to its bundled copy for keys an admin has not published yet.
const getPublicContent = asyncHandler(async (req, res) => {
  const row = await prisma.siteContent.findUnique({ where: { key: req.params.key } });
  const content = row
    ? { key: row.key, title: row.title, body: row.body, updatedAt: row.updatedAt }
    : null;
  return new ApiResponse(200, { content }, content ? 'Content retrieved.' : 'No published content for this key.').send(res);
});

// POST /api/public/feedback (multipart, optional image) — anyone, logged in or not.
const submitFeedback = asyncHandler(async (req, res) => {
  const b = req.body || {};
  if (b.website_hp) return new ApiResponse(201, { feedback: null }, 'Thank you for your feedback.').send(res);
  const message = String(b.message || '').trim();
  if (message.length < 3 || message.length > 2000) throw ApiError.badRequest('Please write feedback (3 to 2000 characters).');
  const email = String(b.email || '').trim().toLowerCase() || (req.user ? req.user.email : null);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw ApiError.badRequest('Please enter a valid email or leave it empty.');
  const category = ['BUG', 'IDEA', 'JOB', 'OTHER'].includes(b.category) ? b.category : 'OTHER';
  const ratingNum = parseInt(b.rating, 10);
  const rating = ratingNum >= 1 && ratingNum <= 5 ? ratingNum : null;
  const feedback = await prisma.feedback.create({
    data: {
      userId: req.user ? req.user.id : null,
      name: String(b.name || '').trim().slice(0, 100) || null,
      email,
      category,
      rating,
      message,
      pageUrl: String(b.pageUrl || '').trim().slice(0, 500) || null,
      imageName: req.file ? req.file.originalname.slice(0, 200) : null,
      imageMime: req.file ? req.file.mimetype : null,
      imageSize: req.file ? req.file.size : null,
      imageData: req.file ? req.file.buffer.toString('base64') : null,
    },
    select: { id: true, createdAt: true },
  });
  // Best-effort email to the owner (Resend test sender only delivers to the
  // account owner, which is exactly this recipient). Never fail submission.
  const inbox = process.env.FEEDBACK_INBOX_EMAIL || process.env.CONTACT_INBOX_EMAIL || process.env.SUPER_ADMIN_EMAIL;
  if (isSmtpConfigured && inbox) {
    try {
      await sendEmail({
        to: inbox,
        subject: `[Rozvia Feedback] ${category}${rating ? ` · ${rating}/5` : ''}`,
        text: `From: ${b.name || 'Anonymous'}${email ? ` <${email}>` : ''}\nPage: ${b.pageUrl || '-'}\n\n${message}\n\nView in Admin > Feedback: https://rozvia.vercel.app/admin/feedback`,
        attachments: req.file ? [{ filename: req.file.originalname, content: req.file.buffer }] : undefined,
      });
    } catch (err) { console.error('[submitFeedback] Email failed:', err.message); }
  }
  return new ApiResponse(201, { feedback }, 'Thank you for your feedback.').send(res);
});

module.exports = {
  submitFeedback,
  listPublicCompanies,
  getPublicCompany,
  listPublicCategories,
  getPublicSalaries,
  submitContact,
  getPublicContent,
};
