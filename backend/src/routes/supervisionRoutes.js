import { Router } from 'express';
import {
  getMySupervisions,
  getSupervision,
  getSupervisions,
  patchSupervision,
  postAcknowledgeSupervision,
  postSubmitSupervision,
  postSupervision,
  removeSupervision,
} from '../controllers/supervisionController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  acknowledgeSupervisionSchema,
  createSupervisionSchema,
  listSupervisionsQuerySchema,
  supervisionIdParamSchema,
  updateSupervisionSchema,
} from '../validators/supervisionValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/my', getMySupervisions);
router.get(
  '/',
  requirePermissions('staff_records:manage'),
  validateRequest({ query: listSupervisionsQuerySchema }),
  getSupervisions
);
router.get('/:id', validateRequest({ params: supervisionIdParamSchema }), getSupervision);
router.post(
  '/',
  requirePermissions('staff_records:manage'),
  validateRequest({ body: createSupervisionSchema }),
  postSupervision
);
router.patch(
  '/:id',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: supervisionIdParamSchema, body: updateSupervisionSchema }),
  patchSupervision
);
router.delete(
  '/:id',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: supervisionIdParamSchema }),
  removeSupervision
);
router.post(
  '/:id/submit',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: supervisionIdParamSchema }),
  postSubmitSupervision
);
router.post(
  '/:id/acknowledge',
  validateRequest({ params: supervisionIdParamSchema, body: acknowledgeSupervisionSchema }),
  postAcknowledgeSupervision
);

export default router;
