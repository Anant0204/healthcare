import { Router } from 'express';
import {
  getPolicies,
  getPolicy,
  getPolicyReadStatusHandler,
  patchPolicy,
  patchPolicyStatus,
  postPolicy,
  postPolicyAcknowledgement,
  removePolicy,
} from '../controllers/policyController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  acknowledgePolicySchema,
  createPolicySchema,
  listPoliciesQuerySchema,
  policyIdParamSchema,
  updatePolicySchema,
  updatePolicyStatusSchema,
} from '../validators/policyValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

const requirePolicyRead = (req, res, next) => {
  const perms = new Set(req.user?.permissions || []);
  if (perms.has('policies:view') || perms.has('policies:manage') || perms.has('policies:acknowledge')) {
    return next();
  }
  return requirePermissions('policies:view')(req, res, next);
};

const requirePolicyAck = (req, res, next) => {
  const perms = new Set(req.user?.permissions || []);
  if (perms.has('policies:acknowledge') || perms.has('policies:manage')) {
    return next();
  }
  return requirePermissions('policies:acknowledge')(req, res, next);
};

router.get('/', requirePolicyRead, validateRequest({ query: listPoliciesQuerySchema }), getPolicies);
router.get('/:id', requirePolicyRead, validateRequest({ params: policyIdParamSchema }), getPolicy);
router.get(
  '/:id/read-status',
  requirePermissions('policies:manage'),
  validateRequest({ params: policyIdParamSchema }),
  getPolicyReadStatusHandler
);
router.post('/', requirePermissions('policies:manage'), validateRequest({ body: createPolicySchema }), postPolicy);
router.patch(
  '/:id',
  requirePermissions('policies:manage'),
  validateRequest({ params: policyIdParamSchema, body: updatePolicySchema }),
  patchPolicy
);
router.patch(
  '/:id/status',
  requirePermissions('policies:manage'),
  validateRequest({ params: policyIdParamSchema, body: updatePolicyStatusSchema }),
  patchPolicyStatus
);
router.post(
  '/:id/acknowledgements',
  requirePolicyAck,
  validateRequest({ params: policyIdParamSchema, body: acknowledgePolicySchema }),
  postPolicyAcknowledgement
);
router.delete(
  '/:id',
  requirePermissions('policies:manage'),
  validateRequest({ params: policyIdParamSchema }),
  removePolicy
);

export default router;

