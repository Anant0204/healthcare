import { Router } from 'express';
import { demoLogin, login, logout, me, refresh } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { demoLoginSchema, loginSchema } from '../validators/authValidators.js';

const router = Router();

router.post('/login', validateRequest({ body: loginSchema }), login);
router.post('/demo-login', validateRequest({ body: demoLoginSchema }), demoLogin);
router.post('/refresh', refresh);
router.post('/logout', logout);
router.get('/me', authenticate, me);

export default router;

