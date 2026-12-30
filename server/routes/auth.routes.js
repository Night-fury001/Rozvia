const express = require('express');
const authController = require('../controllers/authController');
const googleAuthController = require('../controllers/googleAuthController');
const { protect } = require('../middleware/authMiddleware');
const { authLimiter } = require('../middleware/rateLimiters');
const validate = require('../middleware/validateMiddleware');
const {
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordParamsSchema,
  resetPasswordBodySchema,
  changePasswordSchema,
  verifyEmailParamsSchema,
} = require('../validators/auth.validators');

const router = express.Router();

// --- Public routes ---
router.post('/register', authLimiter, validate(registerSchema), authController.register);
router.post('/login', authLimiter, validate(loginSchema), authController.login);
router.post('/refresh-token', authController.refreshToken);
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
  validate(verifyEmailParamsSchema, 'params'),
  authController.verifyEmail
);

// --- Google OAuth (only registered when credentials are configured) ---
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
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
router.post('/resend-verification', protect, authController.resendVerificationEmail);
router.post(
  '/change-password',
  protect,
  validate(changePasswordSchema),
  authController.changePassword
);
router.get('/me', protect, authController.getMe);

module.exports = router;
