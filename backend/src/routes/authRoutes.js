import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { demoLogin, login, logout, me, refresh } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { demoLoginSchema, loginSchema } from '../validators/authValidators.js';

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

router.post('/login', authRateLimiter, validateRequest({ body: loginSchema }), login);
router.post('/demo-login', authRateLimiter, validateRequest({ body: demoLoginSchema }), demoLogin);
router.post('/refresh', refreshRateLimiter, refresh);
router.post('/logout', logout);
router.get('/me', authenticate, me);

export default router;

