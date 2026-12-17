import { Router } from 'express';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import * as familyController from '../controllers/familyController.js';
import {
  createCarePlanShareSchema,
  createCareUpdateSchema,
  createFamilyLinkSchema,
  createFamilyMessageSchema,
  itemIdParamSchema,
  linkIdParamSchema,
  recordConsentSchema,
  respondFamilyFeedbackSchema,
  serviceUserIdParamSchema,
  staffListFamilyLinksQuerySchema,
  updateFamilyPermissionsSchema,
} from '../validators/familyValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/links',
  requirePermissions('service_users:view'),
  validateRequest({ query: staffListFamilyLinksQuerySchema }),
  familyController.getStaffAllFamilyLinks
);
router.get(
  '/service-users/:serviceUserId/links',
  requirePermissions('service_users:view'),
  validateRequest({ params: serviceUserIdParamSchema }),
  familyController.getStaffFamilyLinks
);
router.post(
  '/service-users/:serviceUserId/links',
  requirePermissions('service_users:edit'),
  validateRequest({ params: serviceUserIdParamSchema, body: createFamilyLinkSchema }),
  familyController.postStaffFamilyLink
);
router.post(
  '/links/:linkId/resend-invite',
  requirePermissions('service_users:edit'),
  validateRequest({ params: linkIdParamSchema }),
  familyController.postStaffResendInvite
);
router.post(
  '/links/:linkId/reset-link',
  requirePermissions('service_users:edit'),
  validateRequest({ params: linkIdParamSchema }),
  familyController.postStaffResetLink
);
router.post(
  '/links/:linkId/consent',
  requirePermissions('service_users:edit'),
  validateRequest({ params: linkIdParamSchema, body: recordConsentSchema }),
  familyController.postStaffRecordConsent
);
router.put(
  '/links/:linkId/permissions',
  requirePermissions('service_users:edit'),
  validateRequest({ params: linkIdParamSchema, body: updateFamilyPermissionsSchema }),
  familyController.putStaffPermissions
);
router.post(
  '/service-users/:serviceUserId/care-updates',
  requirePermissions('service_users:edit'),
  validateRequest({ params: serviceUserIdParamSchema, body: createCareUpdateSchema }),
  familyController.postStaffCareUpdate
);
router.post(
  '/service-users/:serviceUserId/care-plan-shares',
  requirePermissions('care_plans:edit'),
  validateRequest({ params: serviceUserIdParamSchema, body: createCarePlanShareSchema }),
  familyController.postStaffCarePlanShare
);
router.get('/conversations', requirePermissions('service_users:view'), familyController.getStaffFamilyInbox);
router.get(
  '/conversations/:id',
  requirePermissions('service_users:view'),
  validateRequest({ params: itemIdParamSchema }),
  familyController.getStaffFamilyConversation
);
router.post(
  '/conversations/:id/messages',
  requirePermissions('service_users:edit'),
  validateRequest({ params: itemIdParamSchema, body: createFamilyMessageSchema }),
  familyController.postStaffReply
);
router.get('/feedback', requirePermissions('service_users:view'), familyController.getStaffFeedbackList);
router.patch(
  '/feedback/:id',
  requirePermissions('service_users:edit'),
  validateRequest({ params: itemIdParamSchema, body: respondFamilyFeedbackSchema }),
  familyController.patchStaffFeedback
);

export default router;
