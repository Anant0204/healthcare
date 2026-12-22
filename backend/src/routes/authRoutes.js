import { Router } from 'express';
import { changePassword, demoLogin, login, logout, me, refresh } from '../controllers/authController.js';
import { authenticate, rejectDemoWrites } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { changePasswordSchema, demoLoginSchema, loginSchema } from '../validators/authValidators.js';

const router = Router();

// No request rate limits (client request).
router.post('/login', validateRequest({ body: loginSchema }), login);
router.post('/demo-login', validateRequest({ body: demoLoginSchema }), demoLogin);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', authenticate, me);
router.post(
  '/change-password',
  authenticate,
  rejectDemoWrites,
  validateRequest({ body: changePasswordSchema }),
  changePassword
);

export default router;

