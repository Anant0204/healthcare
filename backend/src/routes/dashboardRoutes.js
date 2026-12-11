import { Router } from 'express';
import { getSummary } from '../controllers/dashboardController.js';
import { authenticate, requirePermissions } from '../middleware/auth.js';

const router = Router();

router.use(authenticate, requirePermissions('dashboard:view'));

router.get('/summary', getSummary);

export default router;

