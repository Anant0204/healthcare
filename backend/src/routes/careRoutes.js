import { Router } from 'express';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import * as careController from '../controllers/careController.js';
import {
  createActivitySchema,
  createAppointmentSchema,
  createBehaviourSchema,
  createClinicalObservationSchema,
  createDailyTaskSchema,
  createFoodNutritionSchema,
  createHandoverSchema,
  createIncidentSchema,
  createOneToOneSchema,
  createPersonalCareSchema,
  debriefIncidentSchema,
  listCareRecordsQuerySchema,
  otherCareRecordsQuerySchema,
  recordIdParamSchema,
  serviceUserIdParamSchema,
  signOffIncidentSchema,
  updateActivityVisibilitySchema,
  updateAppointmentSchema,
  updateDailyTaskSchema,
  updateIncidentSchema,
} from '../validators/careValidators.js';

const router = Router();

const requireAnyCarePerm = (...allowed) => (req, _res, next) => {
  const perms = new Set(req.user?.permissions || []);
  if (allowed.some((p) => perms.has(p))) {
    return next();
  }
  return next(new AppError('You do not have permission to access this care module.', 403, 'FORBIDDEN'));
};

const canViewCare = requireAnyCarePerm(
  'daily_care_notes:view',
  'care_plans:view',
  'risk_assessments:view',
  'medication_records:view',
  'service_users:view'
);

const canWriteCare = requireAnyCarePerm(
  'daily_care_notes:create',
  'care_plans:create',
  'care_plans:edit',
  'risk_assessments:create',
  'risk_assessments:edit',
  'medication_records:administer',
  'service_users:edit'
);

router.use(authenticate, rejectDemoWrites);

router.get('/service-users', canViewCare, careController.getAuthorisedServiceUsers);
router.get(
  '/other-records',
  canViewCare,
  validateRequest({ query: otherCareRecordsQuerySchema }),
  careController.getOtherCareRecords
);
router.get(
  '/service-users/:serviceUserId/context',
  canViewCare,
  validateRequest({ params: serviceUserIdParamSchema }),
  careController.getServiceUserContext
);

// Food & Nutrition
router.get('/food-nutrition', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getFoodNutritionList);
router.post('/food-nutrition', canWriteCare, validateRequest({ body: createFoodNutritionSchema }), careController.postFoodNutrition);

// Clinical Observations (Clinical Care, Health Recordings, Mental Health & Wellbeing)
router.get('/clinical-observations', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getClinicalObservations);
router.post('/clinical-observations', canWriteCare, validateRequest({ body: createClinicalObservationSchema }), careController.postClinicalObservation);

// Personal Care
router.get('/personal-care', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getPersonalCareList);
router.post('/personal-care', canWriteCare, validateRequest({ body: createPersonalCareSchema }), careController.postPersonalCare);

// Activities & Social Engagement
router.get('/activities', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getActivitiesList);
router.post('/activities', canWriteCare, validateRequest({ body: createActivitySchema }), careController.postActivity);
router.patch(
  '/activities/:id/visibility',
  canWriteCare,
  validateRequest({ params: recordIdParamSchema, body: updateActivityVisibilitySchema }),
  careController.patchActivityVisibility
);

// Health Visits & Appointments
router.get('/appointments', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getAppointmentsList);
router.post('/appointments', canWriteCare, validateRequest({ body: createAppointmentSchema }), careController.postAppointment);
router.patch(
  '/appointments/:id',
  canWriteCare,
  validateRequest({ params: recordIdParamSchema, body: updateAppointmentSchema }),
  careController.patchAppointment
);

// Incident Reporting & Safeguarding
router.get('/incidents', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getIncidentsList);
router.post('/incidents', canWriteCare, validateRequest({ body: createIncidentSchema }), careController.postIncident);
router.patch(
  '/incidents/:id',
  canWriteCare,
  validateRequest({ params: recordIdParamSchema, body: updateIncidentSchema }),
  careController.patchIncident
);
router.post(
  '/incidents/:id/debrief',
  canWriteCare,
  validateRequest({ params: recordIdParamSchema, body: debriefIncidentSchema }),
  careController.postIncidentDebrief
);
router.post(
  '/incidents/:id/sign-off',
  requirePermissions('care_plans:review'),
  validateRequest({ params: recordIdParamSchema, body: signOffIncidentSchema }),
  careController.postIncidentSignOff
);

// Daily Handover
router.get('/handovers', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getHandoversList);
router.post('/handovers', canWriteCare, validateRequest({ body: createHandoverSchema }), careController.postHandover);

// Behaviour Monitoring (ABC Charts)
router.get('/behaviours', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getBehavioursList);
router.post('/behaviours', canWriteCare, validateRequest({ body: createBehaviourSchema }), careController.postBehaviour);

// One-to-One Support
router.get('/one-to-one', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getOneToOneList);
router.post('/one-to-one', canWriteCare, validateRequest({ body: createOneToOneSchema }), careController.postOneToOne);

// Tasks & Daily Checks
router.get('/daily-checks', canViewCare, validateRequest({ query: listCareRecordsQuerySchema }), careController.getDailyChecksList);
router.post('/daily-checks', canWriteCare, validateRequest({ body: createDailyTaskSchema }), careController.postDailyCheck);
router.patch(
  '/daily-checks/:id',
  canWriteCare,
  validateRequest({ params: recordIdParamSchema, body: updateDailyTaskSchema }),
  careController.patchDailyCheck
);

export default router;
