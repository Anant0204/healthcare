import { Router } from 'express';
import {
  getActionPlan,
  getActionPlans,
  patchActionPlan,
  postActionPlan,
  removeActionPlan,
} from '../controllers/actionPlanController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  actionPlanIdParamSchema,
  createActionPlanSchema,
  listActionPlansQuerySchema,
  updateActionPlanSchema,
} from '../validators/actionPlanValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/', requirePermissions('action_plans:view'), validateRequest({ query: listActionPlansQuerySchema }), getActionPlans);
router.get('/:id', requirePermissions('action_plans:view'), validateRequest({ params: actionPlanIdParamSchema }), getActionPlan);
router.post('/', requirePermissions('action_plans:manage'), validateRequest({ body: createActionPlanSchema }), postActionPlan);
router.patch(
  '/:id',
  requirePermissions('action_plans:manage'),
  validateRequest({ params: actionPlanIdParamSchema, body: updateActionPlanSchema }),
  patchActionPlan
);
router.delete(
  '/:id',
  requirePermissions('action_plans:manage'),
  validateRequest({ params: actionPlanIdParamSchema }),
  removeActionPlan
);

export default router;

