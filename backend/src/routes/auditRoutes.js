import { Router } from 'express';
import {
  getAudit,
  getAudits,
  patchAudit,
  patchAuditFinding,
  postAudit,
  postAuditFinding,
} from '../controllers/auditController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  auditFindingParamSchema,
  auditIdParamSchema,
  createAuditFindingSchema,
  createAuditSchema,
  listAuditsQuerySchema,
  updateAuditFindingSchema,
  updateAuditSchema,
} from '../validators/auditValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/', requirePermissions('audits:view'), validateRequest({ query: listAuditsQuerySchema }), getAudits);
router.get('/:id', requirePermissions('audits:view'), validateRequest({ params: auditIdParamSchema }), getAudit);
router.post('/', requirePermissions('audits:manage'), validateRequest({ body: createAuditSchema }), postAudit);
router.patch(
  '/:id',
  requirePermissions('audits:manage'),
  validateRequest({ params: auditIdParamSchema, body: updateAuditSchema }),
  patchAudit
);
router.post(
  '/:id/findings',
  requirePermissions('audits:manage'),
  validateRequest({ params: auditIdParamSchema, body: createAuditFindingSchema }),
  postAuditFinding
);
router.patch(
  '/:id/findings/:findingId',
  requirePermissions('audits:manage'),
  validateRequest({ params: auditFindingParamSchema, body: updateAuditFindingSchema }),
  patchAuditFinding
);

export default router;

