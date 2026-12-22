import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { authenticateFamily, requireFamilyLinkAccess } from '../middleware/familyAuth.js';
import { validateRequest } from '../middleware/validate.js';
import * as familyController from '../controllers/familyController.js';
import {
  convParamsSchema,
  createFamilyFeedbackSchema,
  createFamilyMessageSchema,
  familyAcceptInviteSchema,
  familyLoginSchema,
  familyProfileUpdateSchema,
  familyResetPasswordSchema,
  familyDocIdParamSchema,
  itemIdParamSchema,
  serviceUserIdParamSchema,
} from '../validators/familyValidators.js';

const router = Router();

const familyAuthLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { success: false, error: { code: 'RATE_LIMITED', message: 'Too many attempts. Please try again later.' } },
});

router.get('/demo-status', familyController.getFamilyDemoStatus);
router.post('/auth/accept-invite', familyAuthLimiter, validateRequest({ body: familyAcceptInviteSchema }), familyController.postAcceptInvite);
// Login has no attempt limit (client request).
router.post('/auth/login', validateRequest({ body: familyLoginSchema }), familyController.postFamilyLogin);
router.post('/auth/reset-password', familyAuthLimiter, validateRequest({ body: familyResetPasswordSchema }), familyController.postFamilyResetPassword);
router.post('/auth/demo-login', familyController.postFamilyDemoLogin);
router.post('/auth/refresh', familyAuthLimiter, familyController.postFamilyRefresh);
router.post('/auth/logout', familyController.postFamilyLogout);

router.use(authenticateFamily);

router.get('/auth/me', familyController.getFamilyMe);
router.patch('/profile', validateRequest({ body: familyProfileUpdateSchema }), familyController.patchFamilyProfile);
router.get('/dashboard', familyController.getFamilyDashboard);
router.get('/notifications', familyController.getFamilyNotifications);
router.patch('/notifications/:id/read', validateRequest({ params: itemIdParamSchema }), familyController.patchFamilyNotificationRead);

router.get(
  '/service-users/:serviceUserId/care-updates',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('CARE_UPDATES'),
  familyController.getFamilyCareUpdates
);
router.get(
  '/service-users/:serviceUserId/care-plans',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('CARE_PLANS'),
  familyController.getFamilyCarePlans
);
router.get(
  '/service-users/:serviceUserId/appointments',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('APPOINTMENTS'),
  familyController.getFamilyAppointments
);
router.get(
  '/service-users/:serviceUserId/activities',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('ACTIVITIES'),
  familyController.getFamilyActivities
);
router.get(
  '/service-users/:serviceUserId/documents',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('DOCUMENTS'),
  familyController.getFamilyDocuments
);
router.get(
  '/service-users/:serviceUserId/documents/:docId/url',
  validateRequest({ params: familyDocIdParamSchema }),
  requireFamilyLinkAccess('DOCUMENTS'),
  familyController.getFamilyDocumentUrl
);

router.get(
  '/service-users/:serviceUserId/conversations',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('MESSAGES'),
  familyController.getFamilyConversations
);
router.post(
  '/service-users/:serviceUserId/conversations',
  validateRequest({ params: serviceUserIdParamSchema, body: createFamilyMessageSchema }),
  requireFamilyLinkAccess('MESSAGES', { requireInteract: true }),
  familyController.postFamilyConversation
);
router.get(
  '/service-users/:serviceUserId/conversations/:convId/messages',
  validateRequest({ params: convParamsSchema }),
  requireFamilyLinkAccess('MESSAGES'),
  familyController.getFamilyMessages
);
router.post(
  '/service-users/:serviceUserId/conversations/:convId/messages',
  validateRequest({ params: convParamsSchema, body: createFamilyMessageSchema }),
  requireFamilyLinkAccess('MESSAGES', { requireInteract: true }),
  familyController.postFamilyMessage
);

router.get(
  '/service-users/:serviceUserId/feedback',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('FEEDBACK'),
  familyController.getFamilyFeedback
);
router.post(
  '/service-users/:serviceUserId/feedback',
  validateRequest({ params: serviceUserIdParamSchema, body: createFamilyFeedbackSchema }),
  requireFamilyLinkAccess('FEEDBACK', { requireInteract: true }),
  familyController.postFamilyFeedback
);

router.get(
  '/service-users/:serviceUserId/concerns',
  validateRequest({ params: serviceUserIdParamSchema }),
  requireFamilyLinkAccess('CONCERNS'),
  familyController.getFamilyConcerns
);
router.post(
  '/service-users/:serviceUserId/concerns',
  validateRequest({ params: serviceUserIdParamSchema, body: createFamilyFeedbackSchema }),
  requireFamilyLinkAccess('CONCERNS', { requireInteract: true }),
  familyController.postFamilyFeedback
);

export default router;
