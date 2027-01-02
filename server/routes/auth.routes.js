const express = require('express');
const authController = require('../controllers/authController');
const googleAuthController = require('../controllers/googleAuthController');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter, loginLimiter, registerLimiter } = require('../middleware/rateLimiters');
const validate = require('../middleware/validateMiddleware');
const { profilePhotoUpload } = require('../middleware/uploadMiddleware');
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordParamsSchema,
  resetPasswordBodySchema,
  changePasswordSchema,
  verifyEmailParamsSchema,
} = require('../validators/auth.validators');

const ApiResponse = require('../utils/ApiResponse');

const router = express.Router();

// Google OAuth is only available when both credentials are configured.
// The frontend checks GET /api/auth/providers and hides the
// "Continue with Google" button when it is not, instead of sending
// users to a 404.
const googleConfigured = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);

// --- Public routes ---
router.get('/providers', (req, res) =>
  new ApiResponse(200, { google: googleConfigured }, 'Auth providers').send(res)
);
router.post('/register', registerLimiter, validate(registerSchema), authController.register);
router.post('/login', loginLimiter, validate(loginSchema), authController.login);
router.post('/refresh-token', authLimiter, authController.refreshToken);
router.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  authController.forgotPassword
);
router.post(
  '/reset-password/:token',
  authLimiter,
  validate(resetPasswordParamsSchema, 'params'),
  validate(resetPasswordBodySchema, 'body'),
  authController.resetPassword
);
router.get(
  '/verify-email/:token',
  authLimiter,
  validate(verifyEmailParamsSchema, 'params'),
  authController.verifyEmail
);

// --- Google OAuth (only registered when credentials are configured) ---
if (googleConfigured) {
  router.get('/google', authLimiter, googleAuthController.googleStart);
  router.get('/google/callback', googleAuthController.googleCallback);
} else {
  // eslint-disable-next-line no-console
  console.error('[oauth] GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET is not configured');
}
router.post(
  '/google/complete-profile',
  authLimiter,
  googleAuthController.validateCompleteProfile,
  googleAuthController.googleCompleteProfile
);

// --- Protected routes ---
router.post('/logout', protect, authController.logout);
router.post('/resend-verification', authLimiter, protect, authController.resendVerificationEmail);
router.post(
  '/change-password',
  authLimiter,
  protect,
  validate(changePasswordSchema),
  authController.changePassword
);
router.get('/me', protect, authController.getMe);
router.put('/profile', protect, authController.updateAccountProfile);
router.post('/profile/photo', protect, profilePhotoUpload.single('photo'), authController.uploadProfilePhoto);
router.delete('/profile/photo', protect, authController.deleteProfilePhoto);

module.exports = router;
