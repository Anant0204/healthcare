import { Router } from 'express';
import {
  getAdministrations,
  getMedication,
  getMedications,
  patchMedicationStatus,
  postAdministration,
  postAdministrationCorrection,
  postMedication,
} from '../controllers/medicationController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  administrationIdParamSchema,
  createAdministrationCorrectionSchema,
  createAdministrationSchema,
  createMedicationSchema,
  listAdministrationsQuerySchema,
  listMedicationsQuerySchema,
  medicationIdParamSchema,
  updateMedicationStatusSchema,
} from '../validators/medicationValidators.js';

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

export default router;

