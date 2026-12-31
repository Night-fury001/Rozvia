const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { comparePassword } = require('../utils/password');
const { deleteFileIfExists } = require('../utils/fileUtils');

/**
 * Shared account endpoints mounted under both /api/client and
 * /api/recruiter: notification/visibility settings and account deletion.
 */

const SETTING_DEFAULTS = {
  emailNotifications: true,
  jobAlertEmails: true,
  profileVisible: true,
  hideFromCurrentEmployer: false,
};

// GET .../settings — creates the row with defaults on first read so the
// frontend always receives a complete settings object.
const getSettings = asyncHandler(async (req, res) => {
  const settings = await prisma.userSettings.upsert({
    where: { userId: req.user.id },
    update: {},
    create: { userId: req.user.id, ...SETTING_DEFAULTS },
  });
  return new ApiResponse(200, { settings }, 'Settings retrieved.').send(res);
});

// PUT .../settings (partial)
const updateSettings = asyncHandler(async (req, res) => {
  const settings = await prisma.userSettings.upsert({
    where: { userId: req.user.id },
    update: req.body,
    create: { userId: req.user.id, ...SETTING_DEFAULTS, ...req.body },
  });
  return new ApiResponse(200, { settings }, 'Settings updated.').send(res);
});

// DELETE .../account — password confirmation required when the account has
// a password; Google-only accounts (no passwordHash) delete directly.
// Related rows cascade via schema relations (profile, applications,
// messages, settings, companies/jobs for recruiters, ...).
const deleteAccount = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (!user) {
    throw ApiError.notFound('Account no longer exists.');
  }
  if (user.isSuperAdmin) {
    throw ApiError.forbidden('The super admin account cannot be deleted.');
  }

  if (user.passwordHash) {
    if (!req.body.password) {
      throw ApiError.badRequest('Enter your password to confirm account deletion.');
    }
    const matches = await comparePassword(req.body.password, user.passwordHash);
    if (!matches) {
      throw ApiError.unauthorized('Password is incorrect.');
    }
  }

  // Delete uploaded PII files too, not just DB rows.
  const seeker = await prisma.jobSeekerProfile.findUnique({ where: { userId: user.id }, include: { resumes: true } });
  if (seeker) {
    await deleteFileIfExists(seeker.resumeUrl);
    await deleteFileIfExists(seeker.avatarUrl);
    for (const r of seeker.resumes) await deleteFileIfExists(r.fileUrl);
  }
  const recruiter = await prisma.recruiterProfile.findUnique({ where: { userId: user.id }, include: { companies: true } });
  if (recruiter) {
    await deleteFileIfExists(recruiter.avatarUrl);
    for (const c of recruiter.companies) await deleteFileIfExists(c.logo);
  }
  await prisma.user.delete({ where: { id: user.id } });
  res.clearCookie('refreshToken', require('../utils/tokenUtils').clearRefreshCookieOptions());

  return new ApiResponse(200, { deleted: true }, 'Your account has been deleted.').send(res);
});

module.exports = { getSettings, updateSettings, deleteAccount, SETTING_DEFAULTS };
