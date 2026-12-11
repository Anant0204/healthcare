import { Router } from 'express';
import {
  getPermissions,
  getRoles,
  postRole,
  putRolePermissions,
} from '../controllers/roleController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createRoleSchema,
  roleIdParamSchema,
  updateRolePermissionsSchema,
} from '../validators/roleValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites, requirePermissions('roles:manage'));

router.get('/', getRoles);
router.get('/permissions', getPermissions);
router.post('/', validateRequest({ body: createRoleSchema }), postRole);
router.put(
  '/:id/permissions',
  validateRequest({ params: roleIdParamSchema, body: updateRolePermissionsSchema }),
  putRolePermissions
);

export default router;

