const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateRawToken, sha256Hex } = require('../utils/crypto');
const {
  generateAccessToken,
  generateRefreshToken,
  verifyRefreshToken,
  refreshCookieOptions,
  clearRefreshCookieOptions,
} = require('../utils/tokenUtils');
const { sendVerificationEmail, sendPasswordResetEmail } = require('../utils/emailService');
const { logActivity } = require('../utils/activityLogger');
const { isDemoAccountBlocked } = require('../utils/demoGuard');
const DUMMY_HASH = '$2a$12$krSX5nS6dII7W3J8q3L0AOu0GUa3DWYmNDtlYv8ZACEMkFrLY.7jK';

const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

const PROFILE_INCLUDE = {
  jobSeekerProfile: true,
  recruiterProfile: true,
};

/**
 * Strips sensitive fields before a user object is ever sent to the client.
 */
function sanitizeUser(user) {
  const {
    passwordHash,
    verifyToken,
    verifyTokenExpiry,
    resetToken,
    resetTokenExpiry,
    refreshTokenHash,
    googleId,
    ...safe
  } = user;
  return safe;
}

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // matches refresh token lifetime
const PREV_TOKEN_GRACE_MS = 2 * 60 * 1000; // reload / desktop-site toggle race window

/** Phone/tablet user-agents are the "mobile" slot; everything else "desktop".
 *  Android Chrome "Desktop site" sends a desktop UA, so it uses the desktop
 *  slot on the same phone instead of kicking out the mobile session. */
function deviceClassOf(req) {
  const ua = String(req?.headers?.['user-agent'] || '');
  return /Android|iPhone|iPad|iPod|Mobile|Tablet/i.test(ua) && !/X11; Linux x86_64/i.test(ua)
    ? 'mobile'
    : 'desktop';
}

/** Revoke every session (password change/reset, support reset, deactivation). */
async function revokeAllSessions(userId) {
  await prisma.refreshSession.deleteMany({ where: { userId } }).catch(() => {});
  await prisma.user.update({ where: { id: userId }, data: { refreshTokenHash: null } }).catch(() => {});
}

/**
 * Issues a fresh access/refresh pair in the caller's device-class slot.
 * At most TWO sessions exist per user (one mobile, one desktop, enforced by
 * the unique userId+deviceClass pair); a new login in the same class
 * replaces that class's old session only, never the other device.
 */
async function issueSession(req, res, user) {
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);
  const tokenHash = sha256Hex(refreshToken);
  const deviceClass = deviceClassOf(req);
  const now = new Date();
  await prisma.refreshSession.deleteMany({ where: { userId: user.id, expiresAt: { lt: now } } }).catch(() => {});
  await prisma.refreshSession.upsert({
    where: { userId_deviceClass: { userId: user.id, deviceClass } },
    create: {
      userId: user.id, deviceClass, tokenHash,
      userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 300) || null,
      lastUsedAt: now, expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    },
    update: {
      tokenHash, prevTokenHash: null, prevValidUntil: null,
      userAgent: String(req?.headers?.['user-agent'] || '').slice(0, 300) || null,
      lastUsedAt: now, expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    },
  });
  // Legacy column kept as a fallback so pre-existing cookies can be adopted.
  await prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash: tokenHash } }).catch(() => {});
  res.cookie('refreshToken', refreshToken, refreshCookieOptions());
  return accessToken;
}

// ============================================================================
// POST /api/auth/register
// ============================================================================
const register = asyncHandler(async (req, res) => {
  const { fullName, email, password, role, referralCode } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw ApiError.conflict('An account with this email already exists.');
  }

  const passwordHash = await hashPassword(password);
  const rawVerifyToken = generateRawToken();
  const verifyToken = sha256Hex(rawVerifyToken);
  const verifyTokenExpiry = new Date(Date.now() + VERIFY_TOKEN_TTL_MS);

  const profileRelation =
    role === 'RECRUITER'
      ? { recruiterProfile: { create: { fullName } } }
      : { jobSeekerProfile: { create: { fullName } } };

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      role,
      verifyToken,
      verifyTokenExpiry,
      referredByCode: referralCode ? String(referralCode).slice(0, 30) : null,
      ...profileRelation,
    },
    include: PROFILE_INCLUDE,
  });

  try {
    await sendVerificationEmail(user.email, rawVerifyToken);
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('[authController.register] Failed to send verification email:', err.message);
  }

  if (referralCode) {
    await prisma.user.updateMany({ where: { referralCode: String(referralCode) }, data: { referralPoints: { increment: 10 } } }).catch(() => {});
  }
  await prisma.notification.create({
    data: {
      userId: user.id,
      type: 'SYSTEM_ALERT',
      title: 'Welcome to Rozvia!',
      message:
        role === 'RECRUITER'
          ? 'Your recruiter account is ready. Set up your company profile to start posting jobs.'
          : 'Your account is ready. Complete your profile to start getting AI-matched job recommendations.',
    },
  });

  await logActivity({
    userId: user.id,
    action: 'USER_REGISTERED',
    entityType: 'User',
    entityId: user.id,
    description: `New ${role.toLowerCase()} account registered: ${user.email}`,
    req,
  });

  const accessToken = await issueSession(req, res, user);

  return new ApiResponse(
    201,
    { user: sanitizeUser(user), accessToken },
    'Account created successfully. Please check your email to verify your account.'
  ).send(res);
});

// ============================================================================
// POST /api/auth/login
// ============================================================================
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({
    where: { email },
    include: PROFILE_INCLUDE,
  });

  const passwordOk = await comparePassword(password, user?.passwordHash || DUMMY_HASH).catch(() => false);
  if (!user || !user.passwordHash || !passwordOk || isDemoAccountBlocked(user.email)) {
    throw ApiError.unauthorized('Invalid email or password.');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Please contact support.');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  await logActivity({
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
    description: `User logged in: ${user.email}`,
    req,
  });

  const accessToken = await issueSession(req, res, user);

  return new ApiResponse(200, { user: sanitizeUser(user), accessToken }, 'Logged in successfully.').send(res);
});

// ============================================================================
// POST /api/auth/logout
// ============================================================================
const logout = asyncHandler(async (req, res) => {
  if (req.user) {
    // Remove only THIS device's session; the other device stays logged in.
    const token = req.signedCookies?.refreshToken;
    if (token) {
      const hash = sha256Hex(token);
      await prisma.refreshSession.deleteMany({
        where: { userId: req.user.id, OR: [{ tokenHash: hash }, { prevTokenHash: hash }] },
      }).catch(() => {});
      await prisma.user.updateMany({
        where: { id: req.user.id, refreshTokenHash: hash },
        data: { refreshTokenHash: null },
      }).catch(() => {});
    }
  }

  res.clearCookie('refreshToken', clearRefreshCookieOptions());
  return new ApiResponse(200, null, 'Logged out successfully.').send(res);
});

// ============================================================================
// POST /api/auth/refresh-token
// ============================================================================
const refreshToken = asyncHandler(async (req, res) => {
  const token = req.signedCookies?.refreshToken;
  if (!token) {
    throw ApiError.unauthorized('No refresh token provided. Please log in again.');
  }

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch (err) {
    throw ApiError.unauthorized('Refresh token is invalid or has expired. Please log in again.');
  }

  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || !user.isActive) {
    throw ApiError.unauthorized('Account not found or deactivated.');
  }

  const hash = sha256Hex(token);
  const now = new Date();
  const session = await prisma.refreshSession.findFirst({
    where: { userId: user.id, OR: [{ tokenHash: hash }, { prevTokenHash: hash }] },
  });

  if (session && session.expiresAt > now) {
    if (session.tokenHash !== hash) {
      // Just-rotated previous token: a parallel reload (e.g. toggling
      // Desktop site) raced the rotation. Within the short grace window,
      // hand back an access token WITHOUT rotating or touching the cookie —
      // the winning response already set the new cookie. No false logout.
      if (session.prevValidUntil && session.prevValidUntil > now) {
        return new ApiResponse(200, { accessToken: generateAccessToken(user) }, 'Token refreshed successfully.').send(res);
      }
      throw ApiError.unauthorized('Session is no longer valid. Please log in again.');
    }
    // Normal rotation inside this device's own slot; other device untouched.
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken(user);
    const newHash = sha256Hex(refreshToken);
    await prisma.refreshSession.update({
      where: { id: session.id },
      data: {
        prevTokenHash: session.tokenHash,
        prevValidUntil: new Date(now.getTime() + PREV_TOKEN_GRACE_MS),
        tokenHash: newHash, lastUsedAt: now,
        expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
      },
    });
    await prisma.user.update({ where: { id: user.id }, data: { refreshTokenHash: newHash } }).catch(() => {});
    res.cookie('refreshToken', refreshToken, refreshCookieOptions());
    return new ApiResponse(200, { accessToken }, 'Token refreshed successfully.').send(res);
  }

  // Legacy cookie from before per-device sessions: adopt it into this
  // device's slot so existing users are not logged out by the upgrade.
  if (user.refreshTokenHash && user.refreshTokenHash === hash) {
    const accessToken = await issueSession(req, res, user);
    return new ApiResponse(200, { accessToken }, 'Token refreshed successfully.').send(res);
  }

  throw ApiError.unauthorized('Session is no longer valid. Please log in again.');

  return new ApiResponse(200, { accessToken }, 'Token refreshed successfully.').send(res);
});

// ============================================================================
// POST /api/auth/forgot-password
// ============================================================================
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;
  const user = await prisma.user.findUnique({ where: { email } });

  // Always return the same response whether or not the account exists,
  // to avoid leaking which emails are registered.
  const genericMessage = 'If an account exists for that email, a password reset link has been sent.';

  if (user) {
    const rawResetToken = generateRawToken();
    await prisma.user.update({
      where: { id: user.id },
      data: {
        resetToken: sha256Hex(rawResetToken),
        resetTokenExpiry: new Date(Date.now() + RESET_TOKEN_TTL_MS),
      },
    });

    try {
      await sendPasswordResetEmail(user.email, rawResetToken);
    } catch (err) {
      // eslint-disable-next-line no-console
      console.error('[authController.forgotPassword] Failed to send reset email:', err.message);
    }
  }

  return new ApiResponse(200, null, genericMessage).send(res);
});

// ============================================================================
// POST /api/auth/reset-password/:token
// ============================================================================
const resetPassword = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const { password } = req.body;

  const hashedToken = sha256Hex(token);
  const user = await prisma.user.findFirst({
    where: {
      resetToken: hashedToken,
      resetTokenExpiry: { gt: new Date() },
    },
  });

  if (!user) {
    throw ApiError.badRequest('This password reset link is invalid or has expired.');
  }

  const passwordHash = await hashPassword(password);
  await prisma.user.update({
    where: { id: user.id },
    data: {
      passwordHash,
      resetToken: null,
      resetTokenExpiry: null,
      refreshTokenHash: null, // force re-login everywhere
      mustChangePassword: false,
    },
  });

  await prisma.refreshSession.deleteMany({ where: { userId: user.id } }).catch(() => {});
  await logActivity({
    userId: user.id,
    action: 'USER_LOGIN',
    entityType: 'User',
    entityId: user.id,
    description: `Password reset completed for: ${user.email}`,
    req,
  });

  return new ApiResponse(200, null, 'Your password has been reset. Please log in with your new password.').send(
    res
  );
});

// ============================================================================
// POST /api/auth/change-password  (protected)
// ============================================================================
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await prisma.user.findUnique({ where: { id: req.user.id } });
  if (user && !user.passwordHash) {
    throw ApiError.badRequest('This account signs in with Google and has no password yet. Use "Forgot password" to set one.');
  }
  if (!user || !(await comparePassword(currentPassword, user.passwordHash))) {
    throw ApiError.unauthorized('Current password is incorrect.');
  }

  const passwordHash = await hashPassword(newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash, refreshTokenHash: null, mustChangePassword: false },
  });
  await prisma.refreshSession.deleteMany({ where: { userId: user.id } }).catch(() => {});

  res.clearCookie('refreshToken', clearRefreshCookieOptions());

  return new ApiResponse(200, null, 'Password changed successfully. Please log in again.').send(res);
});

// ============================================================================
// GET /api/auth/verify-email/:token
// ============================================================================
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.params;
  const hashedToken = sha256Hex(token);

  const user = await prisma.user.findFirst({
    where: {
      verifyToken: hashedToken,
      verifyTokenExpiry: { gt: new Date() },
    },
  });

  if (!user) {
    throw ApiError.badRequest('This verification link is invalid or has expired.');
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { isVerified: true, verifyToken: null, verifyTokenExpiry: null },
  });

  await logActivity({
    userId: user.id,
    action: 'USER_ACTIVATED',
    entityType: 'User',
    entityId: user.id,
    description: `Email verified for: ${user.email}`,
    req,
  });

  return new ApiResponse(200, null, 'Email verified successfully. You now have full access to your account.').send(
    res
  );
});

// ============================================================================
// POST /api/auth/resend-verification  (protected)
// ============================================================================
const resendVerificationEmail = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({ where: { id: req.user.id } });

  if (user.isVerified) {
    throw ApiError.badRequest('Your email is already verified.');
  }

  const rawVerifyToken = generateRawToken();
  await prisma.user.update({
    where: { id: user.id },
    data: {
      verifyToken: sha256Hex(rawVerifyToken),
      verifyTokenExpiry: new Date(Date.now() + VERIFY_TOKEN_TTL_MS),
    },
  });

  await sendVerificationEmail(user.email, rawVerifyToken);

  return new ApiResponse(200, null, 'Verification email sent. Please check your inbox.').send(res);
});

// ============================================================================
// GET /api/auth/me  (protected)
// ============================================================================
const getMe = asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user.id },
    include: PROFILE_INCLUDE,
  });

  if (!user) {
    throw ApiError.notFound('User not found.');
  }

  return new ApiResponse(200, { user: sanitizeUser(user) }, 'Current user retrieved.').send(res);
});


// ============================================================================
// Account profile (all roles): name, account info, profile photo.
// Photo is stored as a data URL in DB (durable), separate from resume.
// ============================================================================
function cleanStr(v, max) {
  if (v === undefined) return undefined;
  if (v === null) return null;
  const t = String(v).trim();
  return t ? t.slice(0, max) : null;
}
function cleanUrl(v) {
  const t = cleanStr(v, 500);
  if (!t) return t;
  if (!/^https?:\/\//i.test(t)) throw ApiError.badRequest('Links must start with http:// or https://');
  return t;
}
async function syncRoleProfile(user, data) {
  if (user.role === 'CLIENT') {
    const { jobTitle, ...rest } = data;
    await prisma.jobSeekerProfile.updateMany({ where: { userId: user.id }, data: rest }).catch(() => {});
  } else if (user.role === 'RECRUITER') {
    const { headline, bio, portfolioUrl, linkedinUrl, githubUrl, locationId, ...rest } = data;
    await prisma.recruiterProfile.updateMany({ where: { userId: user.id }, data: rest }).catch(() => {});
  }
}
const updateAccountProfile = asyncHandler(async (req, res) => {
  const fullName = cleanStr(req.body.fullName, 100);
  if (fullName !== undefined && !fullName) throw ApiError.badRequest('Name is required.');
  const phone = cleanStr(req.body.phone, 30);
  const userData = {};
  if (fullName !== undefined) userData.fullName = fullName;
  if (phone !== undefined) userData.phone = phone;
  const profileData = { ...userData };
  if (req.body.headline !== undefined) profileData.headline = cleanStr(req.body.headline, 160);
  if (req.body.jobTitle !== undefined) profileData.jobTitle = cleanStr(req.body.jobTitle, 160);
  if (req.body.bio !== undefined) profileData.bio = cleanStr(req.body.bio, 2000);
  if (req.body.portfolioUrl !== undefined) profileData.portfolioUrl = cleanUrl(req.body.portfolioUrl);
  if (req.body.linkedinUrl !== undefined) profileData.linkedinUrl = cleanUrl(req.body.linkedinUrl);
  if (req.body.githubUrl !== undefined) profileData.githubUrl = cleanUrl(req.body.githubUrl);
  if (req.body.locationId !== undefined) {
    profileData.locationId = req.body.locationId || null;
    if (profileData.locationId) {
      const loc = await prisma.location.findUnique({ where: { id: profileData.locationId } });
      if (!loc) throw ApiError.badRequest('Selected location does not exist.');
    }
  }
  // Recruiter profile has jobTitle, not headline/bio/links.
  if (req.user.role === 'RECRUITER' && profileData.headline !== undefined && profileData.jobTitle === undefined) {
    profileData.jobTitle = profileData.headline;
  }
  const user = await prisma.user.update({ where: { id: req.user.id }, data: userData, include: PROFILE_INCLUDE });
  await syncRoleProfile(user, profileData);
  const fresh = await prisma.user.findUnique({ where: { id: req.user.id }, include: PROFILE_INCLUDE });
  return new ApiResponse(200, { user: sanitizeUser(fresh) }, 'Profile updated successfully.').send(res);
});
const uploadProfilePhoto = asyncHandler(async (req, res) => {
  if (!req.file) throw ApiError.badRequest('No image file was uploaded. Attach a JPG, PNG, or WEBP file.');
  const dataUrl = `data:${req.file.mimetype};base64,${req.file.buffer.toString('base64')}`;
  const user = await prisma.user.update({ where: { id: req.user.id }, data: { avatarUrl: dataUrl }, include: PROFILE_INCLUDE });
  await syncRoleProfile(user, { avatarUrl: dataUrl });
  const fresh = await prisma.user.findUnique({ where: { id: req.user.id }, include: PROFILE_INCLUDE });
  return new ApiResponse(200, { user: sanitizeUser(fresh), avatarUrl: dataUrl }, 'Profile photo updated.').send(res);
});
const deleteProfilePhoto = asyncHandler(async (req, res) => {
  const user = await prisma.user.update({ where: { id: req.user.id }, data: { avatarUrl: null }, include: PROFILE_INCLUDE });
  await syncRoleProfile(user, { avatarUrl: null });
  const fresh = await prisma.user.findUnique({ where: { id: req.user.id }, include: PROFILE_INCLUDE });
  return new ApiResponse(200, { user: sanitizeUser(fresh) }, 'Profile photo removed.').send(res);
});

module.exports = {
  issueSession,
  revokeAllSessions,
  deviceClassOf,
  sanitizeUser,
  PROFILE_INCLUDE,
  register,
  login,
  logout,
  refreshToken,
  forgotPassword,
  resetPassword,
  changePassword,
  verifyEmail,
  resendVerificationEmail,
  getMe,
  updateAccountProfile,
  uploadProfilePhoto,
  deleteProfilePhoto,
};
