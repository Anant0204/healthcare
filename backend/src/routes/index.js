import { Router } from 'express';
import healthRoutes from './healthRoutes.js';
import authRoutes from './authRoutes.js';
import userRoutes from './userRoutes.js';
import roleRoutes from './roleRoutes.js';
import dashboardRoutes from './dashboardRoutes.js';
import serviceUserRoutes from './serviceUserRoutes.js';
import carePlanRoutes from './carePlanRoutes.js';

const router = Router();

router.use('/health', healthRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/roles', roleRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/service-users', serviceUserRoutes);
router.use('/care-plans', carePlanRoutes);

export default router;
