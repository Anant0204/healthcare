import { Router } from 'express';
import {
  getMaintenanceList,
  patchMaintenanceRequest,
  postMaintenanceRequest,
  removeMaintenanceRequest,
} from '../controllers/maintenanceController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createMaintenanceSchema,
  listMaintenanceQuerySchema,
  maintenanceIdParamSchema,
  updateMaintenanceSchema,
} from '../validators/maintenanceValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/',
  requirePermissions('compliance:view'),
  validateRequest({ query: listMaintenanceQuerySchema }),
  getMaintenanceList
);
router.post(
  '/',
  requirePermissions('compliance:manage'),
  validateRequest({ body: createMaintenanceSchema }),
  postMaintenanceRequest
);
router.patch(
  '/:id',
  requirePermissions('compliance:manage'),
  validateRequest({ params: maintenanceIdParamSchema, body: updateMaintenanceSchema }),
  patchMaintenanceRequest
);
router.delete(
  '/:id',
  requirePermissions('compliance:manage'),
  validateRequest({ params: maintenanceIdParamSchema }),
  removeMaintenanceRequest
);

export default router;
