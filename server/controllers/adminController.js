const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { generateUniqueSlug } = require('../utils/slugify');
const { logActivity } = require('../utils/activityLogger');
const { sendEmail } = require('../utils/emailService');
const crypto = require('crypto');
const { hashPassword } = require('../utils/password');
const { generateRawToken, sha256Hex } = require('../utils/crypto');
const { primaryClientUrl } = require('../utils/allowedOrigins');
const { permissionsOf, hasPermission } = require('../utils/adminPermissions');

// ============================================================================
// TAXONOMY — CATEGORIES
// ============================================================================

const listCategories = asyncHandler(async (req, res) => {
  const categories = await prisma.category.findMany({
    include: { _count: { select: { jobs: true } } },
    orderBy: { name: 'asc' },
  });
  return new ApiResponse(200, { categories }, 'Categories retrieved.').send(res);
});

const createCategory = asyncHandler(async (req, res) => {
  const existing = await prisma.category.findUnique({ where: { name: req.body.name } });
  if (existing) throw ApiError.conflict('A category with this name already exists.');

  const slug = await generateUniqueSlug(prisma.category, req.body.name);
  const category = await prisma.category.create({ data: { ...req.body, slug } });

  await logActivity({
    userId: req.user.id,
    action: 'TAXONOMY_UPDATED',
    entityType: 'Category',
    entityId: category.id,
    description: `Category "${category.name}" created by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(201, { category }, 'Category created.').send(res);
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await prisma.category.findUnique({ where: { id: req.params.id } });
  if (!category) throw ApiError.notFound('Category not found.');

  const data = { ...req.body };
  if (data.name && data.name !== category.name) {
    const nameTaken = await prisma.category.findFirst({
      where: { name: data.name, NOT: { id: category.id } },
    });
    if (nameTaken) throw ApiError.conflict('A category with this name already exists.');
    data.slug = await generateUniqueSlug(prisma.category, data.name, category.id);
  }

  const updated = await prisma.category.update({ where: { id: category.id }, data });

  await logActivity({
    userId: req.user.id,
    action: 'TAXONOMY_UPDATED',
    entityType: 'Category',
    entityId: category.id,
    description: `Category "${category.name}" updated by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(200, { category: updated }, 'Category updated.').send(res);
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await prisma.category.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { jobs: true } } },
  });
  if (!category) throw ApiError.notFound('Category not found.');

  if (category._count.jobs > 0) {
    throw ApiError.conflict(
      `This category is used by ${category._count.jobs} job(s) and cannot be deleted. Deactivate it instead.`
    );
  }

  await prisma.category.delete({ where: { id: category.id } });
  return new ApiResponse(200, null, 'Category deleted.').send(res);
});

// ============================================================================
// TAXONOMY — LOCATIONS
// ============================================================================

const listLocations = asyncHandler(async (req, res) => {
  const locations = await prisma.location.findMany({
    include: { _count: { select: { jobs: true, companies: true } } },
    orderBy: [{ country: 'asc' }, { city: 'asc' }],
  });
  return new ApiResponse(200, { locations }, 'Locations retrieved.').send(res);
});

const createLocation = asyncHandler(async (req, res) => {
  const { city, state, country } = req.body;
  const existing = await prisma.location.findFirst({ where: { city, state: state || null, country } });
  if (existing) throw ApiError.conflict('This location already exists.');

  const location = await prisma.location.create({ data: { city, state, country } });

  await logActivity({
    userId: req.user.id,
    action: 'TAXONOMY_UPDATED',
    entityType: 'Location',
    entityId: location.id,
    description: `Location "${location.city}, ${location.country}" created by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(201, { location }, 'Location created.').send(res);
});

const updateLocation = asyncHandler(async (req, res) => {
  const location = await prisma.location.findUnique({ where: { id: req.params.id } });
  if (!location) throw ApiError.notFound('Location not found.');

  const updated = await prisma.location.update({ where: { id: location.id }, data: req.body });

  await logActivity({
    userId: req.user.id,
    action: 'TAXONOMY_UPDATED',
    entityType: 'Location',
    entityId: location.id,
    description: `Location "${location.city}, ${location.country}" updated by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(200, { location: updated }, 'Location updated.').send(res);
});

const deleteLocation = asyncHandler(async (req, res) => {
  const location = await prisma.location.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { jobs: true, companies: true, jobSeekerProfiles: true } } },
  });
  if (!location) throw ApiError.notFound('Location not found.');

  const inUse =
    location._count.jobs > 0 || location._count.companies > 0 || location._count.jobSeekerProfiles > 0;
  if (inUse) {
    throw ApiError.conflict('This location is in use and cannot be deleted. Deactivate it instead.');
  }

  await prisma.location.delete({ where: { id: location.id } });
  return new ApiResponse(200, null, 'Location deleted.').send(res);
});

// ============================================================================
// TAXONOMY — SKILLS
// ============================================================================

const listSkills = asyncHandler(async (req, res) => {
  const skills = await prisma.skill.findMany({
    include: { _count: { select: { users: true, jobs: true } } },
    orderBy: { name: 'asc' },
  });
  return new ApiResponse(200, { skills }, 'Skills retrieved.').send(res);
});

const createSkill = asyncHandler(async (req, res) => {
  const existing = await prisma.skill.findUnique({ where: { name: req.body.name } });
  if (existing) throw ApiError.conflict('A skill with this name already exists.');

  const slug = await generateUniqueSlug(prisma.skill, req.body.name);
  const skill = await prisma.skill.create({ data: { ...req.body, slug } });

  await logActivity({
    userId: req.user.id,
    action: 'TAXONOMY_UPDATED',
    entityType: 'Skill',
    entityId: skill.id,
    description: `Skill "${skill.name}" created by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(201, { skill }, 'Skill created.').send(res);
});

const updateSkill = asyncHandler(async (req, res) => {
  const skill = await prisma.skill.findUnique({ where: { id: req.params.id } });
  if (!skill) throw ApiError.notFound('Skill not found.');

  const data = { ...req.body };
  if (data.name && data.name !== skill.name) {
    const nameTaken = await prisma.skill.findFirst({ where: { name: data.name, NOT: { id: skill.id } } });
    if (nameTaken) throw ApiError.conflict('A skill with this name already exists.');
    data.slug = await generateUniqueSlug(prisma.skill, data.name, skill.id);
  }

  const updated = await prisma.skill.update({ where: { id: skill.id }, data });

  await logActivity({
    userId: req.user.id,
    action: 'TAXONOMY_UPDATED',
    entityType: 'Skill',
    entityId: skill.id,
    description: `Skill "${skill.name}" updated by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(200, { skill: updated }, 'Skill updated.').send(res);
});

const deleteSkill = asyncHandler(async (req, res) => {
  const skill = await prisma.skill.findUnique({
    where: { id: req.params.id },
    include: { _count: { select: { users: true, jobs: true } } },
  });
  if (!skill) throw ApiError.notFound('Skill not found.');

  const inUse = skill._count.users > 0 || skill._count.jobs > 0;
  if (inUse) {
    throw ApiError.conflict('This skill is in use and cannot be deleted. Deactivate it instead.');
  }

  await prisma.skill.delete({ where: { id: skill.id } });
  return new ApiResponse(200, null, 'Skill deleted.').send(res);
});

// ============================================================================
// USER GOVERNANCE
// ============================================================================

const listUsers = asyncHandler(async (req, res) => {
  const { role, isActive, search, page, limit } = req.query;

  const where = {};
  if (!hasPermission(req.user, 'GENERAL_ADMIN')) where.role = { in: ['CLIENT', 'RECRUITER'] };
  if (role && (hasPermission(req.user, 'GENERAL_ADMIN') || role !== 'ADMIN')) where.role = role;
  if (isActive !== undefined) where.isActive = isActive;
  if (search) where.email = { contains: search, mode: 'insensitive' };

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: {
        id: true,
        email: true,
        role: true,
        isSuperAdmin: true,
        adminLevel: true,
        adminPermissions: true,
        isVerified: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        fullName: true,
        avatarUrl: true,
        jobSeekerProfile: { select: { fullName: true, avatarUrl: true } },
        recruiterProfile: { select: { fullName: true, avatarUrl: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);

  return new ApiResponse(
    200,
    { users, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } },
    'Users retrieved.'
  ).send(res);
});

const toggleUserActive = asyncHandler(async (req, res) => {
  const targetUser = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!targetUser) throw ApiError.notFound('User not found.');

  if (targetUser.id === req.user.id) {
    throw ApiError.badRequest('You cannot change the active status of your own account.');
  }
  if (targetUser.isSuperAdmin) {
    throw ApiError.forbidden('The super admin account cannot be deactivated.');
  }
  if (targetUser.role === 'ADMIN' && !req.user.isSuperAdmin) {
    throw ApiError.forbidden('Only the super admin can manage admin accounts.');
  }

  const { isActive } = req.body;
  const updated = await prisma.user.update({
    where: { id: targetUser.id },
    data: { isActive, refreshTokenHash: isActive ? undefined : null },
  });
  if (!isActive) await prisma.refreshSession.deleteMany({ where: { userId: targetUser.id } }).catch(() => {});

  await prisma.notification.create({
    data: {
      userId: targetUser.id,
      type: 'SYSTEM_ALERT',
      title: isActive ? 'Your account has been reactivated' : 'Your account has been deactivated',
      message: isActive
        ? 'An administrator has reactivated your account. You can now log in normally.'
        : 'An administrator has deactivated your account. Contact support if you believe this is a mistake.',
    },
  });

  await logActivity({
    userId: req.user.id,
    action: isActive ? 'USER_ACTIVATED' : 'USER_DEACTIVATED',
    entityType: 'User',
    entityId: targetUser.id,
    description: `User ${targetUser.email} ${isActive ? 'activated' : 'deactivated'} by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(
    200,
    { user: { id: updated.id, isActive: updated.isActive } },
    `User ${isActive ? 'activated' : 'deactivated'}.`
  ).send(res);
});

const deleteUser = asyncHandler(async (req, res) => {
  const targetUser = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!targetUser) throw ApiError.notFound('User not found.');

  if (targetUser.id === req.user.id) {
    throw ApiError.badRequest('You cannot delete your own account.');
  }
  if (targetUser.isSuperAdmin) {
    throw ApiError.forbidden('The super admin account cannot be deleted.');
  }
  if (targetUser.role === 'ADMIN' && !req.user.isSuperAdmin) {
    throw ApiError.forbidden('Only the super admin can manage admin accounts.');
  }

  await prisma.user.delete({ where: { id: targetUser.id } });

  await logActivity({
    userId: req.user.id,
    action: 'USER_DELETED',
    entityType: 'User',
    entityId: targetUser.id,
    description: `User ${targetUser.email} deleted by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(200, null, 'User deleted.').send(res);
});


// PATCH /api/admin/users/:id/role — super admin only (route guard).
// Promote a user to ADMIN or demote an ADMIN back to CLIENT/RECRUITER.
// The super admin can never be demoted (by anyone, including themselves).
const updateUserRole = asyncHandler(async (req, res) => {
  const targetUser = await prisma.user.findUnique({
    where: { id: req.params.id },
    include: { jobSeekerProfile: true, recruiterProfile: true },
  });
  if (!targetUser) throw ApiError.notFound('User not found.');
  if (targetUser.isSuperAdmin) {
    throw ApiError.forbidden('The super admin cannot be demoted.');
  }
  if (targetUser.id === req.user.id) {
    throw ApiError.badRequest('You cannot change your own role.');
  }

  const { role, adminLevel, adminPermissions } = req.body;
  const perms = role === 'ADMIN'
    ? (adminPermissions && adminPermissions.length ? [...new Set(adminPermissions)]
      : adminLevel === 'MODERATOR' ? ['JOB_REVIEW', 'COMPANY_VERIFY', 'REPORTS']
      : adminLevel === 'SUPPORT' ? ['SUPPORT']
      : targetUser.adminPermissions?.length ? targetUser.adminPermissions : ['GENERAL_ADMIN'])
    : [];
  const newLevel = role === 'ADMIN'
    ? (perms.includes('GENERAL_ADMIN') ? 'ADMIN' : perms.length === 1 && perms[0] === 'SUPPORT' ? 'SUPPORT' : 'MODERATOR')
    : null;
  if (role === targetUser.role && JSON.stringify(perms) === JSON.stringify(targetUser.adminPermissions || [])) {
    return new ApiResponse(200, { user: { id: targetUser.id, role, adminLevel: newLevel, adminPermissions: perms } }, 'Role unchanged.').send(res);
  }

  const fullName =
    targetUser.jobSeekerProfile?.fullName ||
    targetUser.recruiterProfile?.fullName ||
    targetUser.email.split('@')[0];
  const profileData =
    role === 'CLIENT' && !targetUser.jobSeekerProfile
      ? { jobSeekerProfile: { create: { fullName } } }
      : role === 'RECRUITER' && !targetUser.recruiterProfile
        ? { recruiterProfile: { create: { fullName } } }
        : {};

  const updated = await prisma.user.update({
    where: { id: targetUser.id },
    data: { role, adminLevel: newLevel, adminPermissions: perms, isSuperAdmin: false, refreshTokenHash: null, ...profileData },
  });
  await prisma.refreshSession.deleteMany({ where: { userId: targetUser.id } }).catch(() => {});

  await prisma.notification.create({
    data: {
      userId: targetUser.id,
      type: 'SYSTEM_ALERT',
      title: 'Your account role was updated',
      message:
        role === 'ADMIN'
          ? `You are now a ${newLevel === 'MODERATOR' ? 'Moderator / Job Reviewer' : 'Admin'} on Rozvia. Please log in again.`
          : 'Your admin access was removed. Please log in again.',
    },
  });

  await logActivity({
    userId: req.user.id,
    action: 'USER_ROLE_CHANGED',
    entityType: 'User',
    entityId: targetUser.id,
    description: `User ${targetUser.email} role ${targetUser.role}/${targetUser.adminLevel || '-'} -> ${role}/${newLevel || '-'} by super admin ${req.user.email}.`,
    req,
  });

  return new ApiResponse(200, { user: { id: updated.id, role: updated.role, adminLevel: updated.adminLevel, adminPermissions: updated.adminPermissions } }, 'User role updated.').send(res);
});

// ============================================================================
// COMPANY VERIFICATION
// ============================================================================

const listCompanies = asyncHandler(async (req, res) => {
  const { verified, status, search, page, limit } = req.query;

  const where = {};
  if (status === 'pending') {
    // Same definition as the dashboard "pending review" count.
    where.verifiedByAdmin = false;
    where.verificationStatus = 'PENDING';
  } else if (verified !== undefined) where.verifiedByAdmin = verified;
  if (search) where.name = { contains: search, mode: 'insensitive' };

  const [companies, total] = await Promise.all([
    prisma.company.findMany({
      where,
      include: {
        headquarters: true,
        recruiter: { select: { fullName: true, user: { select: { email: true } } } },
        _count: { select: { jobs: true } },
      },
      orderBy: [{ verifiedByAdmin: 'asc' }, { createdAt: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.company.count({ where }),
  ]);

  return new ApiResponse(
    200,
    { companies, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } },
    'Companies retrieved.'
  ).send(res);
});

const verifyCompany = asyncHandler(async (req, res) => {
  const company = await prisma.company.findUnique({
    where: { id: req.params.id },
    include: { recruiter: true },
  });
  if (!company) throw ApiError.notFound('Company not found.');

  const updated = await prisma.company.update({
    where: { id: company.id },
    data: { verifiedByAdmin: true, verificationNote: null, verificationStatus: 'VERIFIED' },
  });
  await prisma.job.updateMany({
    where: { companyId: company.id, sourceName: null },
    data: {
      verificationStatus: 'VERIFIED', verifiedAt: new Date(),
      verificationNote: 'Company verified by Rozvia admin',
    },
  });

  await prisma.notification.create({
    data: {
      userId: company.recruiter.userId,
      type: 'COMPANY_VERIFIED',
      title: 'Company verified!',
      message: `"${company.name}" has been verified. Your open job postings are now visible to job seekers.`,
    },
  });

  await logActivity({
    userId: req.user.id,
    action: 'COMPANY_VERIFIED',
    entityType: 'Company',
    entityId: company.id,
    description: `Company "${company.name}" verified by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(200, { company: updated }, 'Company verified.').send(res);
});

const rejectCompany = asyncHandler(async (req, res) => {
  const company = await prisma.company.findUnique({
    where: { id: req.params.id },
    include: { recruiter: true },
  });
  if (!company) throw ApiError.notFound('Company not found.');

  const { verificationNote } = req.body;
  const updated = await prisma.company.update({
    where: { id: company.id },
    data: { verifiedByAdmin: false, verificationNote, verificationStatus: 'REJECTED' },
  });

  await prisma.notification.create({
    data: {
      userId: company.recruiter.userId,
      type: 'SYSTEM_ALERT',
      title: 'Company verification declined',
      message: `"${company.name}" was not approved: ${verificationNote}`,
    },
  });

  await logActivity({
    userId: req.user.id,
    action: 'COMPANY_REJECTED',
    entityType: 'Company',
    entityId: company.id,
    description: `Company "${company.name}" verification rejected by ${req.user.email}: ${verificationNote}`,
    req,
  });

  return new ApiResponse(200, { company: updated }, 'Company verification declined.').send(res);
});

// ============================================================================
// JOB MODERATION
// ============================================================================

const listJobs = asyncHandler(async (req, res) => {
  const { status, reviewStatus, featuredRequestStatus, search, page, limit } = req.query;

  const where = {};
  if (status) where.status = status;
  if (reviewStatus) where.reviewStatus = reviewStatus;
  if (featuredRequestStatus) where.featuredRequestStatus = featuredRequestStatus;
  if (search) where.title = { contains: search, mode: 'insensitive' };

  const [jobs, total, pendingReviewCount] = await Promise.all([
    prisma.job.findMany({
      where,
      include: {
        company: { select: { id: true, name: true, verifiedByAdmin: true, verificationStatus: true, domainMatch: true, freeEmail: true, websiteReachable: true, impersonationFlags: true, website: true } },
        category: { select: { name: true } },
        location: { select: { city: true, country: true } },
        _count: { select: { applications: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.job.count({ where }),
    prisma.job.count({ where: { reviewStatus: 'PENDING', sourceName: null } }),
  ]);

  return new ApiResponse(
    200,
    { jobs, pendingReviewCount, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } },
    'Jobs retrieved.'
  ).send(res);
});

const reviewJob = (decision) => asyncHandler(async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: req.params.id },
    include: { company: { include: { recruiter: { include: { user: { select: { id: true, email: true } } } } } } },
  });
  if (!job) throw ApiError.notFound('Job not found.');
  if (job.sourceName) throw ApiError.badRequest('Imported jobs are auto-approved and do not need review.');
  const reviewNote = (req.body.reviewNote || '').trim() || null;
  if (decision === 'REJECTED' && !reviewNote) throw ApiError.badRequest('Please give a reason for rejecting this job.');
  const updated = await prisma.job.update({
    where: { id: job.id },
    data: { reviewStatus: decision, reviewedBy: req.user.id, reviewedAt: new Date(), reviewNote },
  });
  const approved = decision === 'APPROVED';
  await prisma.notification.create({
    data: {
      userId: job.company.recruiter.userId, type: 'SYSTEM_ALERT',
      title: approved ? 'Job approved' : 'Job rejected',
      message: approved
        ? `"${job.title}" was approved by Rozvia admin and is now public (if your company is verified and the job is Open).`
        : `"${job.title}" was rejected by Rozvia admin: ${reviewNote}`,
    },
  });
  try {
    await sendEmail({
      to: job.company.recruiter.user.email,
      subject: approved ? `Your Rozvia job "${job.title}" is approved` : `Your Rozvia job "${job.title}" needs changes`,
      text: approved ? `Good news — "${job.title}" passed admin review and is now public on Rozvia.` : `"${job.title}" was rejected in admin review: ${reviewNote}. Please edit and resubmit.`,
    });
  } catch (e) { console.error('[jobReview] email failed', e.message); }
  await logActivity({
    userId: req.user.id,
    action: approved ? 'JOB_APPROVED' : 'JOB_REJECTED',
    entityType: 'Job', entityId: job.id,
    description: `Job "${job.title}" ${decision.toLowerCase()} by ${req.user.email}${reviewNote ? `: ${reviewNote}` : ''}`,
    req,
  });
  return new ApiResponse(200, { job: updated }, approved ? 'Job approved.' : 'Job rejected.').send(res);
});
const approveJob = reviewJob('APPROVED');
const rejectJob = reviewJob('REJECTED');

const flagJob = asyncHandler(async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: req.params.id },
    include: { company: { include: { recruiter: true } } },
  });
  if (!job) throw ApiError.notFound('Job not found.');

  const { flagReason } = req.body;
  const updated = await prisma.job.update({
    where: { id: job.id },
    data: { status: 'FLAG_REVIEW', flagReason },
  });

  await prisma.notification.create({
    data: {
      userId: job.company.recruiter.userId,
      type: 'JOB_FLAGGED',
      title: 'One of your job postings was flagged',
      message: `"${job.title}" has been flagged for review: ${flagReason}`,
    },
  });

  await logActivity({
    userId: req.user.id,
    action: 'JOB_FLAGGED',
    entityType: 'Job',
    entityId: job.id,
    description: `Job "${job.title}" flagged by ${req.user.email}: ${flagReason}`,
    req,
  });

  return new ApiResponse(200, { job: updated }, 'Job flagged for review.').send(res);
});

const resolveJobFlag = asyncHandler(async (req, res) => {
  const job = await prisma.job.findUnique({
    where: { id: req.params.id },
    include: { company: { include: { recruiter: true } } },
  });
  if (!job) throw ApiError.notFound('Job not found.');
  if (job.status !== 'FLAG_REVIEW') {
    throw ApiError.badRequest('This job is not currently flagged for review.');
  }

  const { action } = req.body;
  const newStatus = action === 'APPROVE' ? 'OPEN' : 'CLOSED';

  const updated = await prisma.job.update({
    where: { id: job.id },
    data: { status: newStatus, flagReason: action === 'APPROVE' ? null : job.flagReason },
  });

  await prisma.notification.create({
    data: {
      userId: job.company.recruiter.userId,
      type: 'SYSTEM_ALERT',
      title: action === 'APPROVE' ? 'Job posting restored' : 'Job posting removed',
      message:
        action === 'APPROVE'
          ? `"${job.title}" passed review and is live again.`
          : `"${job.title}" was removed after review and is no longer visible to job seekers.`,
    },
  });

  await logActivity({
    userId: req.user.id,
    action: action === 'APPROVE' ? 'JOB_UPDATED' : 'JOB_REMOVED',
    entityType: 'Job',
    entityId: job.id,
    description: `Job "${job.title}" flag resolved (${action}) by ${req.user.email}.`,
    req,
  });

  return new ApiResponse(200, { job: updated }, `Job ${action === 'APPROVE' ? 'restored' : 'removed'}.`).send(res);
});

// ============================================================================
// SUPPORT — password reset only (candidate/recruiter accounts)
// ============================================================================

const supportSearchUsers = asyncHandler(async (req, res) => {
  const search = (req.query.search || '').trim();
  if (search.length < 2) return new ApiResponse(200, { users: [] }, 'Type at least 2 characters.').send(res);
  const users = await prisma.user.findMany({
    where: {
      role: { in: ['CLIENT', 'RECRUITER'] },
      OR: [
        { email: { contains: search, mode: 'insensitive' } },
        { jobSeekerProfile: { fullName: { contains: search, mode: 'insensitive' } } },
        { recruiterProfile: { fullName: { contains: search, mode: 'insensitive' } } },
      ],
    },
    select: {
      id: true, email: true, role: true, isActive: true,
      jobSeekerProfile: { select: { fullName: true } },
      recruiterProfile: { select: { fullName: true } },
    },
    take: 20,
  });
  return new ApiResponse(200, { users }, 'Users retrieved.').send(res);
});

const supportResetPassword = asyncHandler(async (req, res) => {
  const target = await prisma.user.findUnique({ where: { id: req.params.id } });
  if (!target) throw ApiError.notFound('User not found.');
  if (target.role === 'ADMIN' || target.isSuperAdmin) {
    throw ApiError.forbidden('Support cannot reset admin passwords.');
  }
  const mode = req.body.mode || 'temporary';
  let result;
  if (mode === 'link') {
    const raw = generateRawToken();
    await prisma.user.update({
      where: { id: target.id },
      data: { resetToken: sha256Hex(raw), resetTokenExpiry: new Date(Date.now() + 60 * 60 * 1000), refreshTokenHash: null },
    });
    result = { mode, resetLink: `${primaryClientUrl()}/reset-password/${raw}`, expiresInMinutes: 60 };
  } else {
    const temporaryPassword = `Rozvia-${crypto.randomBytes(6).toString('base64url')}9`;
    await prisma.user.update({
      where: { id: target.id },
      data: { passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true, refreshTokenHash: null, resetToken: null, resetTokenExpiry: null },
    });
    result = { mode, temporaryPassword };
  }
  await prisma.refreshSession.deleteMany({ where: { userId: target.id } }).catch(() => {});
  await prisma.notification.create({
    data: { userId: target.id, type: 'SYSTEM_ALERT', title: 'Password reset by support',
      message: 'Your password was reset by Rozvia support. You will be asked to set a new password at next login.' },
  });
  await logActivity({
    userId: req.user.id, action: 'PASSWORD_RESET_BY_SUPPORT', entityType: 'User', entityId: target.id,
    description: `Password reset (${mode}) for ${target.email} by ${req.user.email} (${req.user.adminLevel || 'SUPER_ADMIN'}).`,
    req,
  });
  return new ApiResponse(200, result, 'Password reset done. Share it with the user securely — it is shown only once.').send(res);
});

// ============================================================================
// ACTIVITY LOG
// ============================================================================

const listActivityLogs = asyncHandler(async (req, res) => {
  const { action, userId, page, limit } = req.query;

  const where = {};
  if (action) where.action = action;
  if (userId) where.userId = userId;

  const [logs, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      include: { user: { select: { email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.activityLog.count({ where }),
  ]);

  return new ApiResponse(
    200,
    { logs, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } },
    'Activity logs retrieved.'
  ).send(res);
});

// ============================================================================
// DASHBOARD
// ============================================================================

// GET /api/admin/dashboard
const getAdminDashboard = asyncHandler(async (req, res) => {
  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

  const [
    usersByRole,
    totalActiveUsers,
    newUsersLast7Days,
    totalCompanies,
    verifiedCompanies,
    pendingCompanies,
    jobsByStatus,
    flaggedJobsCount,
    applicationStatusCounts,
    recentActivity,
  ] = await Promise.all([
    prisma.user.groupBy({ by: ['role'], _count: { role: true } }),
    prisma.user.count({ where: { isActive: true } }),
    prisma.user.count({ where: { createdAt: { gte: sevenDaysAgo } } }),
    prisma.company.count(),
    prisma.company.count({ where: { verifiedByAdmin: true } }),
    prisma.company.count({ where: { verifiedByAdmin: false, verificationStatus: 'PENDING' } }),
    prisma.job.groupBy({ by: ['status'], _count: { status: true } }),
    prisma.job.count({ where: { status: 'FLAG_REVIEW' } }),
    prisma.application.groupBy({ by: ['status'], _count: { status: true } }),
    prisma.activityLog.findMany({
      include: { user: { select: { email: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 10,
    }),
  ]);

  const toCountMap = (rows, key) =>
    rows.reduce((acc, row) => {
      acc[row[key]] = row._count[key];
      return acc;
    }, {});

  const totalApplications = applicationStatusCounts.reduce((sum, row) => sum + row._count.status, 0);

  const can = (p) => hasPermission(req.user, p);
  return new ApiResponse(
    200,
    {
      permissions: permissionsOf(req.user),
      users: can('USER_MANAGE') ? {
        byRole: toCountMap(usersByRole, 'role'),
        totalActive: totalActiveUsers,
        newLast7Days: newUsersLast7Days,
      } : null,
      companies: can('COMPANY_VERIFY') ? {
        total: totalCompanies,
        verified: verifiedCompanies,
        pending: pendingCompanies,
      } : null,
      jobs: can('JOB_REVIEW') ? {
        byStatus: toCountMap(jobsByStatus, 'status'),
        flagged: flaggedJobsCount,
      } : null,
      applications: can('GENERAL_ADMIN') ? {
        total: totalApplications,
        byStatus: toCountMap(applicationStatusCounts, 'status'),
      } : null,
      recentActivity: can('GENERAL_ADMIN') ? recentActivity : [],
    },
    'Admin dashboard data retrieved.'
  ).send(res);
});

const grantFeatured = asyncHandler(async (req, res) => {
  const days = [7, 14, 30].includes(Number(req.body.days)) ? Number(req.body.days) : 7;
  const job = await prisma.job.findUnique({ where: { id: req.params.id }, include: { company: { include: { recruiter: { select: { userId: true } } } } } });
  if (!job) throw new ApiError(404, 'Job not found.');
  const until = new Date(Date.now() + days * 24 * 3600 * 1000);
  const updated = await prisma.job.update({ where: { id: job.id }, data: { isFeatured: true, featuredUntil: until, featuredRequestStatus: 'APPROVED', featuredNote: req.body.note || null } });
  await prisma.activityLog.create({ data: { userId: req.user.id, action: 'JOB_FEATURED', entityType: 'Job', entityId: job.id, description: `Featured job ${job.title} for ${days} days`, metadata: JSON.stringify({ days, until }) } }).catch(() => {});
  const ownerId = job.company?.recruiter?.userId;
  if (ownerId) await prisma.notification.create({ data: { userId: ownerId, type: 'SYSTEM', title: 'Your job is featured', message: `"${job.title}" is featured until ${until.toDateString()}.`, link: '/recruiter/jobs' } }).catch(() => {});
  return new ApiResponse(200, { job: updated }, `Job featured for ${days} days.`).send(res);
});
const rejectFeatured = asyncHandler(async (req, res) => {
  const job = await prisma.job.findUnique({ where: { id: req.params.id } });
  if (!job) throw new ApiError(404, 'Job not found.');
  const updated = await prisma.job.update({ where: { id: job.id }, data: { featuredRequestStatus: 'REJECTED', featuredNote: req.body.note || null } });
  await prisma.activityLog.create({ data: { userId: req.user.id, action: 'JOB_FEATURE_REJECTED', entityType: 'Job', entityId: job.id, description: `Rejected featured request for ${job.title}` } }).catch(() => {});
  return new ApiResponse(200, { job: updated }, 'Featured request rejected.').send(res);
});

const listAchievements = asyncHandler(async (req, res) => {
  const where = req.query.status ? { status: req.query.status } : {};
  const achievements = await prisma.achievement.findMany({
    where,
    select: { id:true,title:true,organization:true,date:true,description:true,proofUrl:true,credentialId:true,proofFileName:true,status:true,reviewNote:true,autoScore:true,autoNote:true,extractedText:true,createdAt:true,
      profile: { select: { id:true, fullName:true, user: { select: { email:true } } } } },
    orderBy: { createdAt: 'desc' }, take: 100,
  });
  const pendingCount = await prisma.achievement.count({ where: { status: 'PENDING' } });
  return new ApiResponse(200, { achievements, pendingCount }, 'Achievements retrieved.').send(res);
});
const reviewAchievement = (decision) => asyncHandler(async (req, res) => {
  const a = await prisma.achievement.findUnique({ where: { id: req.params.id }, include: { profile: { select: { userId: true } } } });
  if (!a) throw ApiError.notFound('Achievement not found.');
  const note = (req.body.note || '').trim() || null;
  if (decision === 'REJECTED' && !note) throw ApiError.badRequest('Please give a reason for rejecting.');
  const updated = await prisma.achievement.update({ where: { id: a.id }, data: { status: decision, reviewNote: note, reviewedBy: req.user.id, reviewedAt: new Date() } });
  await prisma.activityLog.create({ data: { userId: req.user.id, action: decision === 'VERIFIED' ? 'ACHIEVEMENT_VERIFIED' : 'ACHIEVEMENT_REJECTED', entityType: 'Achievement', entityId: a.id, description: `${decision} achievement ${a.title}` } }).catch(() => {});
  await prisma.notification.create({ data: { userId: a.profile.userId, type: 'SYSTEM', title: decision === 'VERIFIED' ? 'Achievement verified ✓' : 'Achievement not verified', message: decision === 'VERIFIED' ? `"${a.title}" is now Verified on your profile.` : `"${a.title}" was rejected${note ? ': ' + note : ''}. Edit it to resubmit.`, link: '/candidate/profile' } }).catch(() => {});
  return new ApiResponse(200, { achievement: updated }, `Achievement ${decision.toLowerCase()}.`).send(res);
});
const approveAchievement = reviewAchievement('VERIFIED');
const rejectAchievement = reviewAchievement('REJECTED');

const listGovExamsAdmin = asyncHandler(async (req, res) => {
  const exams = await prisma.govExam.findMany({ orderBy: { createdAt: 'desc' } });
  return new ApiResponse(200, { exams }, 'Government exams.').send(res);
});
const createGovExam = asyncHandler(async (req, res) => {
  const b = req.body;
  if (!b.name || !b.organization || !b.officialLink) throw ApiError.badRequest('Exam name, organization and official link are required. No fake dates — verify before adding.');
  const exam = await prisma.govExam.create({ data: {
    name: b.name, organization: b.organization, officialLink: b.officialLink,
    notificationDate: b.notificationDate ? new Date(b.notificationDate) : null,
    applicationStart: b.applicationStart ? new Date(b.applicationStart) : null,
    applicationEnd: b.applicationEnd ? new Date(b.applicationEnd) : null,
    examDate: b.examDate ? new Date(b.examDate) : null,
    eligibility: b.eligibility || null, eligibleDegrees: Array.isArray(b.eligibleDegrees) ? b.eligibleDegrees : [], notes: b.notes || null,
  }});
  return new ApiResponse(201, { exam }, 'Government exam added.').send(res);
});
const deleteGovExam = asyncHandler(async (req, res) => {
  await prisma.govExam.delete({ where: { id: req.params.id } });
  return new ApiResponse(200, {}, 'Government exam deleted.').send(res);
});

module.exports = {
  listGovExamsAdmin,
  createGovExam,
  deleteGovExam,
  listAchievements,
  approveAchievement,
  rejectAchievement,
  grantFeatured,
  rejectFeatured,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  listSkills,
  createSkill,
  updateSkill,
  deleteSkill,
  listUsers,
  toggleUserActive,
  deleteUser,
  updateUserRole,
  listCompanies,
  verifyCompany,
  rejectCompany,
  listJobs,
  approveJob,
  rejectJob,
  supportSearchUsers,
  supportResetPassword,
  flagJob,
  resolveJobFlag,
  listActivityLogs,
  getAdminDashboard,
};
