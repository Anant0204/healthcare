import { Router } from 'express';
import {
  getRiskAssessment,
  getRiskAssessments,
  getRiskOwners,
  patchRiskAssessment,
  patchRiskAssessmentStatus,
  patchRiskControlAction,
  postRiskAssessment,
  postRiskControlAction,
  removeRiskAssessment,
} from '../controllers/riskAssessmentController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createRiskAssessmentSchema,
  createRiskControlActionSchema,
  listRiskAssessmentsQuerySchema,
  riskActionParamSchema,
  riskAssessmentIdParamSchema,
  updateRiskAssessmentSchema,
  updateRiskAssessmentStatusSchema,
  updateRiskControlActionSchema,
} from '../validators/riskAssessmentValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/owners',
  (req, res, next) => {
    const perms = new Set(req.user?.permissions || []);
    if (perms.has('risk_assessments:create') || perms.has('risk_assessments:edit')) {
      return next();
    }
    return requirePermissions('risk_assessments:create')(req, res, next);
  },
  getRiskOwners
);

router.get(
  '/',
  requirePermissions('risk_assessments:view'),
  validateRequest({ query: listRiskAssessmentsQuerySchema }),
  getRiskAssessments
);

router.get(
  '/:id',
  requirePermissions('risk_assessments:view'),
  validateRequest({ params: riskAssessmentIdParamSchema }),
  getRiskAssessment
);

router.post(
  '/',
  requirePermissions('risk_assessments:create'),
  validateRequest({ body: createRiskAssessmentSchema }),
  postRiskAssessment
);

router.patch(
  '/:id',
  requirePermissions('risk_assessments:edit'),
  validateRequest({ params: riskAssessmentIdParamSchema, body: updateRiskAssessmentSchema }),
  patchRiskAssessment
);

router.post(
  '/:id/actions',
  requirePermissions('risk_assessments:edit'),
  validateRequest({ params: riskAssessmentIdParamSchema, body: createRiskControlActionSchema }),
  postRiskControlAction
);

router.patch(
  '/:id/actions/:actionId',
  requirePermissions('risk_assessments:edit'),
  validateRequest({ params: riskActionParamSchema, body: updateRiskControlActionSchema }),
  patchRiskControlAction
);

router.patch(
  '/:id/status',
  requirePermissions('risk_assessments:archive'),
  validateRequest({ params: riskAssessmentIdParamSchema, body: updateRiskAssessmentStatusSchema }),
  patchRiskAssessmentStatus
);
router.delete(
  '/:id',
  requirePermissions('risk_assessments:archive'),
  validateRequest({ params: riskAssessmentIdParamSchema }),
  removeRiskAssessment
);

export default router;

