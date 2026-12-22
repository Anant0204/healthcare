import { Router } from 'express';
import {
  getAdministrations,
  getMedication,
  getMedicationReviews,
  getMedications,
  getStockCounts,
  patchMedicationStatus,
  postAdministration,
  postAdministrationCorrection,
  postMedication,
  postMedicationReview,
  postStockCount,
  removeMedication,
} from '../controllers/medicationController.js';
import { AppError } from '../utils/AppError.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  administrationIdParamSchema,
  createAdministrationCorrectionSchema,
  createAdministrationSchema,
  createMedicationReviewSchema,
  createMedicationSchema,
  createStockCountSchema,
  listAdministrationsQuerySchema,
  listMedicationsQuerySchema,
  medicationIdParamSchema,
  updateMedicationStatusSchema,
} from '../validators/medicationValidators.js';

const requireAnyMarWritePerm = (req, _res, next) => {
  const perms = new Set(req.user?.permissions || []);
  if (perms.has('medication_records:administer') || perms.has('medication_records:manage')) {
    return next();
  }
  return next(new AppError('You do not have permission to record medication stock counts.', 403, 'FORBIDDEN'));
};

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/administrations',
  requirePermissions('medication_records:view'),
  validateRequest({ query: listAdministrationsQuerySchema }),
  getAdministrations
);

router.post(
  '/administrations/:adminId/corrections',
  requirePermissions('medication_records:correct'),
  validateRequest({
    params: administrationIdParamSchema,
    body: createAdministrationCorrectionSchema,
  }),
  postAdministrationCorrection
);

router.get(
  '/',
  requirePermissions('medication_records:view'),
  validateRequest({ query: listMedicationsQuerySchema }),
  getMedications
);

router.get(
  '/:id',
  requirePermissions('medication_records:view'),
  validateRequest({ params: medicationIdParamSchema }),
  getMedication
);

router.post(
  '/',
  requirePermissions('medication_records:manage'),
  validateRequest({ body: createMedicationSchema }),
  postMedication
);

router.patch(
  '/:id/status',
  requirePermissions('medication_records:manage'),
  validateRequest({ params: medicationIdParamSchema, body: updateMedicationStatusSchema }),
  patchMedicationStatus
);

router.post(
  '/:id/administrations',
  requirePermissions('medication_records:administer'),
  validateRequest({ params: medicationIdParamSchema, body: createAdministrationSchema }),
  postAdministration
);

router.get(
  '/:id/stock-counts',
  requirePermissions('medication_records:view'),
  validateRequest({ params: medicationIdParamSchema }),
  getStockCounts
);

router.post(
  '/:id/stock-counts',
  requireAnyMarWritePerm,
  validateRequest({ params: medicationIdParamSchema, body: createStockCountSchema }),
  postStockCount
);

router.get(
  '/:id/reviews',
  requirePermissions('medication_records:view'),
  validateRequest({ params: medicationIdParamSchema }),
  getMedicationReviews
);

router.post(
  '/:id/reviews',
  requirePermissions('medication_records:manage'),
  validateRequest({ params: medicationIdParamSchema, body: createMedicationReviewSchema }),
  postMedicationReview
);
router.delete(
  '/:id',
  requirePermissions('medication_records:manage'),
  validateRequest({ params: medicationIdParamSchema }),
  removeMedication
);

export default router;

