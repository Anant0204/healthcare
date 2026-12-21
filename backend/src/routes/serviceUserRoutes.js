import { Router } from 'express';
import {
  deleteServiceUserDiagnosis,
  getServiceUser,
  getServiceUserDiagnoses,
  getServiceUserOverview,
  getServiceUsers,
  patchServiceUser,
  patchServiceUserDiagnosis,
  patchServiceUserStatus,
  postServiceUser,
  postServiceUserDiagnosis,
} from '../controllers/serviceUserController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createDiagnosisSchema,
  createServiceUserSchema,
  diagnosisIdParamSchema,
  listServiceUsersQuerySchema,
  serviceUserIdParamSchema,
  updateDiagnosisSchema,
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

router.get(
  '/:id/overview',
  requirePermissions('service_users:view'),
  validateRequest({ params: serviceUserIdParamSchema }),
  getServiceUserOverview
);

router.get(
  '/:id/diagnoses',
  requirePermissions('service_users:view'),
  validateRequest({ params: serviceUserIdParamSchema }),
  getServiceUserDiagnoses
);

router.post(
  '/:id/diagnoses',
  requirePermissions('service_users:edit'),
  validateRequest({ params: serviceUserIdParamSchema, body: createDiagnosisSchema }),
  postServiceUserDiagnosis
);

router.patch(
  '/:id/diagnoses/:diagnosisId',
  requirePermissions('service_users:edit'),
  validateRequest({ params: diagnosisIdParamSchema, body: updateDiagnosisSchema }),
  patchServiceUserDiagnosis
);

router.delete(
  '/:id/diagnoses/:diagnosisId',
  requirePermissions('service_users:edit'),
  validateRequest({ params: diagnosisIdParamSchema }),
  deleteServiceUserDiagnosis
);

export default router;

