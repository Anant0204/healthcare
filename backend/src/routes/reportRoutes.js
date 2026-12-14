import { Router } from 'express';
import {
  downloadReportCsv,
  getReportByKey,
  getReportsOverview,
  makeCategoryReportHandler,
} from '../controllers/reportController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { reportKeyParamSchema, reportQuerySchema } from '../validators/reportValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/', validateRequest({ query: reportQuerySchema }), getReportsOverview);

router.get(
  '/staff',
  requirePermissions('staff_records:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('staff-directory', [
    'staff-directory',
    'staff-status',
    'staff-compliance',
  ])
);

router.get(
  '/training',
  requirePermissions('training:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('staff-training', ['staff-training', 'training-expiry'])
);

router.get(
  '/recruitment',
  requirePermissions('recruitment:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('recruitment-pipeline', ['recruitment-pipeline'])
);

router.get(
  '/service-users',
  requirePermissions('service_users:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('service-user-summary', [
    'service-user-summary',
    'service-user-status',
    'service-user-records',
  ])
);

router.get(
  '/care-plans',
  requirePermissions('care_plans:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('care-plan-status', ['care-plan-status', 'care-plan-reviews'])
);

router.get(
  '/risk-assessments',
  requirePermissions('risk_assessments:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('risk-assessments', [
    'risk-assessments',
    'overdue-risk-assessments',
  ])
);

router.get(
  '/care-notes',
  requirePermissions('daily_care_notes:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('daily-care-notes', ['daily-care-notes'])
);

router.get(
  '/medication',
  requirePermissions('medication_records:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('medication-administration', [
    'medication-administration',
    'mar-history',
    'missed-administration',
    'medication-exceptions',
  ])
);

router.get(
  '/policies',
  requirePermissions('policies:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('policy-acknowledgements', [
    'policy-acknowledgements',
    'policy-compliance',
  ])
);

router.get(
  '/compliance',
  requirePermissions('compliance:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('compliance-records', ['compliance-records'])
);

router.get(
  '/audits',
  requirePermissions('audits:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('audit-summary', ['audit-summary', 'audit-findings'])
);

router.get(
  '/action-plans',
  requirePermissions('action_plans:view'),
  validateRequest({ query: reportQuerySchema }),
  makeCategoryReportHandler('action-plan-status', [
    'action-plan-status',
    'overdue-action-plans',
  ])
);

router.get(
  '/run/:reportKey',
  validateRequest({ params: reportKeyParamSchema, query: reportQuerySchema }),
  getReportByKey
);

router.get(
  '/export/:reportKey',
  validateRequest({ params: reportKeyParamSchema, query: reportQuerySchema }),
  downloadReportCsv
);

export default router;

