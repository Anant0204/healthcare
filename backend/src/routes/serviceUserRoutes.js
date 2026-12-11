import { Router } from 'express';
import {
  getServiceUser,
  getServiceUsers,
  patchServiceUser,
  patchServiceUserStatus,
  postServiceUser,
} from '../controllers/serviceUserController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createServiceUserSchema,
  listServiceUsersQuerySchema,
  serviceUserIdParamSchema,
  updateServiceUserSchema,
  updateServiceUserStatusSchema,
} from '../validators/serviceUserValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/',
  requirePermissions('service_users:view'),
  validateRequest({ query: listServiceUsersQuerySchema }),
  getServiceUsers
);

router.get(
  '/:id',
  requirePermissions('service_users:view'),
  validateRequest({ params: serviceUserIdParamSchema }),
  getServiceUser
);

router.post(
  '/',
  requirePermissions('service_users:create'),
  validateRequest({ body: createServiceUserSchema }),
  postServiceUser
);

router.patch(
  '/:id',
  requirePermissions('service_users:edit'),
  validateRequest({ params: serviceUserIdParamSchema, body: updateServiceUserSchema }),
  patchServiceUser
);

router.patch(
  '/:id/status',
  requirePermissions('service_users:archive'),
  validateRequest({ params: serviceUserIdParamSchema, body: updateServiceUserStatusSchema }),
  patchServiceUserStatus
);

export default router;

