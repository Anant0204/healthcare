import { Router } from 'express';
import {
  getCarePlan,
  getCarePlanOwners,
  getCarePlans,
  patchCarePlan,
  patchCarePlanStatus,
  postCarePlan,
  postCarePlanReview,
  removeCarePlan,
} from '../controllers/carePlanController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  carePlanIdParamSchema,
  createCarePlanReviewSchema,
  createCarePlanSchema,
  listCarePlansQuerySchema,
  updateCarePlanSchema,
  updateCarePlanStatusSchema,
} from '../validators/carePlanValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/owners',
  (req, res, next) => {
    const perms = new Set(req.user?.permissions || []);
    if (perms.has('care_plans:create') || perms.has('care_plans:edit')) {
      return next();
    }
    return requirePermissions('care_plans:create')(req, res, next);
  },
  getCarePlanOwners
);

router.get(
  '/',
  requirePermissions('care_plans:view'),
  validateRequest({ query: listCarePlansQuerySchema }),
  getCarePlans
);

router.get(
  '/:id',
  requirePermissions('care_plans:view'),
  validateRequest({ params: carePlanIdParamSchema }),
  getCarePlan
);

router.post(
  '/',
  requirePermissions('care_plans:create'),
  validateRequest({ body: createCarePlanSchema }),
  postCarePlan
);

router.patch(
  '/:id',
  requirePermissions('care_plans:edit'),
  validateRequest({ params: carePlanIdParamSchema, body: updateCarePlanSchema }),
  patchCarePlan
);

router.post(
  '/:id/reviews',
  requirePermissions('care_plans:review'),
  validateRequest({ params: carePlanIdParamSchema, body: createCarePlanReviewSchema }),
  postCarePlanReview
);

router.patch(
  '/:id/status',
  requirePermissions('care_plans:archive'),
  validateRequest({ params: carePlanIdParamSchema, body: updateCarePlanStatusSchema }),
  patchCarePlanStatus
);
router.delete(
  '/:id',
  requirePermissions('care_plans:archive'),
  validateRequest({ params: carePlanIdParamSchema }),
  removeCarePlan
);

export default router;

