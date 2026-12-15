import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { changePassword, demoLogin, login, logout, me, refresh } from '../controllers/authController.js';
import { authenticate, rejectDemoWrites } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { changePasswordSchema, demoLoginSchema, loginSchema } from '../validators/authValidators.js';

const router = Router();

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV !== 'production',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many authentication attempts. Please try again later.',
    },
  },
});

const refreshRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV !== 'production',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many token refresh attempts. Please try again later.',
    },
  },
});

// Counted per user, so one person's failed attempts don't block colleagues on the same network.
const changePasswordRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  skip: () => process.env.NODE_ENV !== 'production',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many password change attempts. Please try again later.',
    },
  },
});

router.post('/login', authRateLimiter, validateRequest({ body: loginSchema }), login);
router.post('/demo-login', authRateLimiter, validateRequest({ body: demoLoginSchema }), demoLogin);
router.post('/refresh', refreshRateLimiter, refresh);
router.post('/logout', logout);
router.get('/me', authenticate, me);
router.post(
  '/change-password',
  authenticate,
  changePasswordRateLimiter,
  rejectDemoWrites,
  validateRequest({ body: changePasswordSchema }),
  changePassword
);

export default router;

