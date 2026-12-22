import { Router } from 'express';
import {
  getAudit,
  getAuditActionPlans,
  getAuditSchedule,
  getAuditTemplate,
  getAuditTemplates,
  getAudits,
  patchAudit,
  patchAuditAnswer,
  patchAuditFinding,
  patchAuditTemplate,
  postAudit,
  postAuditFinding,
  postAuditTemplate,
  postCompleteAudit,
  postCustomAuditQuestion,
  postSignOffAudit,
  removeAudit,
} from '../controllers/auditController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  addCustomQuestionSchema,
  answerAuditQuestionSchema,
  answerIdParamSchema,
  auditFindingParamSchema,
  auditIdParamSchema,
  createAuditFindingSchema,
  createAuditSchema,
  createAuditTemplateSchema,
  listAuditsQuerySchema,
  signOffAuditSchema,
  templateIdParamSchema,
  updateAuditFindingSchema,
  updateAuditSchema,
  updateAuditTemplateSchema,
} from '../validators/auditValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/', requirePermissions('audits:view'), validateRequest({ query: listAuditsQuerySchema }), getAudits);
router.get('/schedule', requirePermissions('audits:view'), getAuditSchedule);
router.get('/templates', requirePermissions('audits:view'), getAuditTemplates);
router.get(
  '/templates/:templateId',
  requirePermissions('audits:view'),
  validateRequest({ params: templateIdParamSchema }),
  getAuditTemplate
);
router.post(
  '/templates',
  requirePermissions('audits:manage'),
  validateRequest({ body: createAuditTemplateSchema }),
  postAuditTemplate
);
router.patch(
  '/templates/:templateId',
  requirePermissions('audits:manage'),
  validateRequest({ params: templateIdParamSchema, body: updateAuditTemplateSchema }),
  patchAuditTemplate
);

router.get('/:id', requirePermissions('audits:view'), validateRequest({ params: auditIdParamSchema }), getAudit);
router.get(
  '/:id/action-plans',
  requirePermissions('audits:view'),
  validateRequest({ params: auditIdParamSchema }),
  getAuditActionPlans
);
router.post(
  '/:id/questions',
  requirePermissions('audits:view'),
  validateRequest({ params: auditIdParamSchema, body: addCustomQuestionSchema }),
  postCustomAuditQuestion
);
router.patch(
  '/:id/answers/:answerId',
  requirePermissions('audits:view'),
  validateRequest({ params: answerIdParamSchema, body: answerAuditQuestionSchema }),
  patchAuditAnswer
);
router.post(
  '/:id/complete',
  requirePermissions('audits:view'),
  validateRequest({ params: auditIdParamSchema }),
  postCompleteAudit
);
router.post(
  '/:id/sign-off',
  requirePermissions('audits:manage'),
  validateRequest({ params: auditIdParamSchema, body: signOffAuditSchema }),
  postSignOffAudit
);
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
router.delete('/:id', requirePermissions('audits:manage'), validateRequest({ params: auditIdParamSchema }), removeAudit);

export default router;

