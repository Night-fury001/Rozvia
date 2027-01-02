const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const asyncHandler = require('../utils/asyncHandler');
const ApiResponse = require('../utils/ApiResponse');
const { prisma } = require('../utils/prismaClient');
const { issueSession, sanitizeUser, PROFILE_INCLUDE } = require('./authController');
const { completeGoogleProfileSchema } = require('../validators/auth.validators');
const { clientUrlForRequest, googleRedirectUri } = require('../utils/allowedOrigins');

/**
 * Google OAuth 2.0 (Authorization Code flow, server-side only).
 * Implements .kiro/specs/google-oauth-authentication/requirements.md.
 *
 * The routes are only registered when GOOGLE_CLIENT_ID and
 * GOOGLE_CLIENT_SECRET are set (see routes/auth.routes.js), so the app
 * runs unchanged until Atharva adds his Google Cloud credentials to
 * server/.env. No credential values ever appear in responses or logs.
 */

// Both production domains work: redirect_uri + post-login redirects are
// derived from the request host via a strict allowlist
// (rozvia.vercel.app, talentmatch-ai-khaki.vercel.app, localhost:5000).
function oauthClient(req) {
  return new OAuth2Client(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    googleRedirectUri(req)
  );
}

const stateCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'lax',
  maxAge: 600 * 1000, // 10 minutes
  path: '/',
};

const pendingCookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'strict',
  maxAge: 900 * 1000, // 15 minutes
  path: '/',
  signed: true,
};

function clearCookie(res, name, options) {
  res.clearCookie(name, { ...options, maxAge: 0 });
}

function loginError(req, res, code) {
  return res.redirect(`${clientUrlForRequest(req)}/login?error=${code}`);
}

// ============================================================================
// GET /api/auth/google — start the flow
// ============================================================================
const googleStart = (req, res) => {
  const state = crypto.randomBytes(32).toString('hex');
  res.cookie('oauth_state', state, stateCookieOptions);

  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID,
    redirect_uri: googleRedirectUri(req),
    response_type: 'code',
    scope: 'openid email profile',
    state,
  });
  return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
};

// ============================================================================
// GET /api/auth/google/callback
// ============================================================================
const googleCallback = asyncHandler(async (req, res) => {
  // (a) Google-side error (e.g. user clicked "Cancel").
  if (req.query.error) {
    clearCookie(res, 'oauth_state', stateCookieOptions);
    return loginError(req, res, 'oauth_denied');
  }

  // (b) CSRF state validation (byte-for-byte, constant-time).
  const cookieState = req.cookies?.oauth_state;
  const queryState = typeof req.query.state === 'string' ? req.query.state : '';
  const stateMatches =
    Boolean(cookieState) &&
    queryState.length === cookieState.length &&
    crypto.timingSafeEqual(Buffer.from(queryState), Buffer.from(cookieState));
  if (!stateMatches) {
    clearCookie(res, 'oauth_state', stateCookieOptions);
    // eslint-disable-next-line no-console
    console.warn('[oauth] State parameter mismatch');
    return loginError(req, res, 'oauth_state_mismatch');
  }
  clearCookie(res, 'oauth_state', stateCookieOptions); // single-use

  // (c) Authorization code presence.
  const code = typeof req.query.code === 'string' ? req.query.code : '';
  if (!code) {
    return loginError(req, res, 'oauth_missing_code');
  }

  // Exchange the code and verify Google's ID token.
  let payload;
  try {
    const client = oauthClient(req);
    const { tokens } = await client.getToken(code);
    const ticket = await client.verifyIdToken({
      idToken: tokens.id_token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    payload = ticket.getPayload();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[oauth] Token exchange/verification failed: ${err.message}`);
    return loginError(req, res, 'oauth_token_invalid');
  }

  const googleId = payload.sub;
  const email = payload.email;
  const name = payload.name || '';
  if (!email || !email.includes('@') || payload.email_verified !== true) {
    return loginError(req, res, 'oauth_no_email');
  }

  // Find by googleId first, then by email (account linking).
  let user;
  try {
    const byGoogleId = await prisma.user.findUnique({
      where: { googleId },
      include: PROFILE_INCLUDE,
    });
    const byEmail = byGoogleId
      ? null
      : await prisma.user.findUnique({ where: { email }, include: PROFILE_INCLUDE });

    if (byGoogleId) {
      user = await prisma.user.update({
        where: { id: byGoogleId.id },
        data: { lastLoginAt: new Date() },
        include: PROFILE_INCLUDE,
      });
    } else if (byEmail) {
      if (byEmail.googleId && byEmail.googleId !== googleId) {
        return loginError(req, res, 'oauth_account_conflict');
      }
      // AccountLink: touch only these three fields.
      [user] = await prisma.$transaction([
        prisma.user.update({
          where: { email },
          data: { googleId, isVerified: true, lastLoginAt: new Date() },
          include: PROFILE_INCLUDE,
        }),
      ]);
    } else {
      [user] = await prisma.$transaction([
        prisma.user.create({
          data: {
            email,
            googleId,
            isVerified: true,
            passwordHash: null,
            isActive: true,
            role: 'CLIENT',
            lastLoginAt: new Date(),
          },
          include: PROFILE_INCLUDE,
        }),
      ]);
    }
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error(`[oauth] DB error during user lookup/create: ${err.message}`);
    return loginError(req, res, 'oauth_token_invalid');
  }

  if (!user.isActive) {
    return loginError(req, res, 'oauth_token_invalid');
  }

  const hasProfile = Boolean(user.jobSeekerProfile || user.recruiterProfile);
  if (!hasProfile) {
    // First-time Google user: pick a role before any session is issued.
    res.cookie(
      'pending_oauth',
      JSON.stringify({ userId: user.id, email: user.email, name }),
      pendingCookieOptions
    );
    const nameParam = name ? `?name=${encodeURIComponent(name)}` : '';
    return res.redirect(`${clientUrlForRequest(req)}/auth/complete-profile${nameParam}`);
  }

  const accessToken = await issueSession(req, res, user);
  return res.redirect(`${clientUrlForRequest(req)}/auth/callback#token=${encodeURIComponent(accessToken)}`);
});

// ============================================================================
// POST /api/auth/google/complete-profile
// Body is validated by completeGoogleProfileSchema (role + fullName).
// ============================================================================
const googleCompleteProfile = asyncHandler(async (req, res) => {
  const raw = req.signedCookies?.pending_oauth;
  let pending = null;
  if (raw) {
    try {
      pending = JSON.parse(raw);
    } catch {
      pending = null;
    }
  }
  if (!pending?.userId) {
    return res.status(401).json({ error: 'PENDING_SESSION_EXPIRED' });
  }

  const { role } = req.body;
  const fullName = req.body.fullName.trim();

  const existing = await prisma.user.findUnique({
    where: { id: pending.userId },
    include: PROFILE_INCLUDE,
  });
  if (!existing) {
    return res.status(401).json({ error: 'PENDING_SESSION_EXPIRED' });
  }
  if (existing.jobSeekerProfile || existing.recruiterProfile) {
    clearCookie(res, 'pending_oauth', pendingCookieOptions);
    const accessToken = await issueSession(req, res, existing);
    return new ApiResponse(
      200,
      { user: sanitizeUser(existing), accessToken },
      'Profile already completed.'
    ).send(res);
  }

  const profileCreate =
    role === 'RECRUITER'
      ? prisma.recruiterProfile.create({ data: { userId: existing.id, fullName } })
      : prisma.jobSeekerProfile.create({ data: { userId: existing.id, fullName } });

  await prisma.$transaction([
    profileCreate,
    prisma.user.update({ where: { id: existing.id }, data: { role } }),
  ]);

  clearCookie(res, 'pending_oauth', pendingCookieOptions);
  const user = await prisma.user.findUnique({
    where: { id: existing.id },
    include: PROFILE_INCLUDE,
  });
  const accessToken = await issueSession(req, res, user);
  return new ApiResponse(
    200,
    { user: sanitizeUser(user), accessToken },
    'Profile completed. Welcome to Rozvia!'
  ).send(res);
});

/**
 * Spec Requirement 8: validation failures are HTTP 400 { message },
 * unlike the app's usual 422 envelope, so this route validates itself.
 */
function validateCompleteProfile(req, res, next) {
  const result = completeGoogleProfileSchema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({ message: result.error.errors[0].message });
  }
  req.body = result.data;
  return next();
}

module.exports = { googleStart, googleCallback, googleCompleteProfile, validateCompleteProfile };
