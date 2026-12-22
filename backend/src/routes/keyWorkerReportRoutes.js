import { Router } from 'express';
import {
  getKeyWorkerReport,
  getKeyWorkerReports,
  patchKeyWorkerReport,
  postKeyWorkerReport,
  postReviewKeyWorkerReport,
  postSubmitKeyWorkerReport,
  removeKeyWorkerReport,
} from '../controllers/keyWorkerReportController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createKeyWorkerReportSchema,
  keyWorkerReportIdParamSchema,
  listKeyWorkerReportsQuerySchema,
  reviewKeyWorkerReportSchema,
  updateKeyWorkerReportSchema,
} from '../validators/keyWorkerReportValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

const requireReportView = (req, res, next) => {
  const perms = new Set(req.user?.permissions || []);
  if (perms.has('daily_care_notes:view') || perms.has('care_plans:view')) {
    return next();
  }
  return requirePermissions('daily_care_notes:view')(req, res, next);
};

router.get(
  '/',
  requireReportView,
  validateRequest({ query: listKeyWorkerReportsQuerySchema }),
  getKeyWorkerReports
);
router.get(
  '/:id',
  requireReportView,
  validateRequest({ params: keyWorkerReportIdParamSchema }),
  getKeyWorkerReport
);
router.post(
  '/',
  requirePermissions('daily_care_notes:create'),
  validateRequest({ body: createKeyWorkerReportSchema }),
  postKeyWorkerReport
);
router.patch(
  '/:id',
  requirePermissions('daily_care_notes:create'),
  validateRequest({ params: keyWorkerReportIdParamSchema, body: updateKeyWorkerReportSchema }),
  patchKeyWorkerReport
);
router.delete(
  '/:id',
  requirePermissions('daily_care_notes:create'),
  validateRequest({ params: keyWorkerReportIdParamSchema }),
  removeKeyWorkerReport
);
router.post(
  '/:id/submit',
  requirePermissions('daily_care_notes:create'),
  validateRequest({ params: keyWorkerReportIdParamSchema }),
  postSubmitKeyWorkerReport
);
router.post(
  '/:id/review',
  requirePermissions('care_plans:edit'),
  validateRequest({ params: keyWorkerReportIdParamSchema, body: reviewKeyWorkerReportSchema }),
  postReviewKeyWorkerReport
);

export default router;
