import { Router } from 'express';
import {
  getComplianceDetail,
  getComplianceList,
  patchCompliance,
  postCompliance,
  removeCompliance,
} from '../controllers/complianceController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  complianceIdParamSchema,
  createComplianceSchema,
  listComplianceQuerySchema,
  updateComplianceSchema,
} from '../validators/complianceValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/', requirePermissions('compliance:view'), validateRequest({ query: listComplianceQuerySchema }), getComplianceList);
router.get('/:id', requirePermissions('compliance:view'), validateRequest({ params: complianceIdParamSchema }), getComplianceDetail);
router.post('/', requirePermissions('compliance:manage'), validateRequest({ body: createComplianceSchema }), postCompliance);
router.patch(
  '/:id',
  requirePermissions('compliance:manage'),
  validateRequest({ params: complianceIdParamSchema, body: updateComplianceSchema }),
  patchCompliance
);
router.delete(
  '/:id',
  requirePermissions('compliance:manage'),
  validateRequest({ params: complianceIdParamSchema }),
  removeCompliance
);

export default router;

