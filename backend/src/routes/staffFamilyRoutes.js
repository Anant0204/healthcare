import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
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
  uploadFamilyDocBodySchema,
} from '../validators/familyValidators.js';

const router = Router();

const maxBytes = (env.UPLOAD_MAX_FILE_MB || 10) * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { files: 1, fileSize: maxBytes },
});

function handleSingleFileUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) return next();
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(
          new AppError(
            `File exceeds the maximum allowed size of ${env.UPLOAD_MAX_FILE_MB || 10} MB.`,
            400,
            'FILE_TOO_LARGE'
          )
        );
      }
      return next(new AppError(err.message || 'Invalid file upload.', 400, 'UPLOAD_ERROR'));
    }
    return next(err);
  });
}

router.use(authenticate, rejectDemoWrites);

// Care workers can view service user profiles, but not the Family Hub (family messages, feedback, appointments).
router.use((req, _res, next) => {
  if (req.user?.role?.name === 'CARE_WORKER') {
    return next(new AppError('You do not have access to the Family Hub.', 403, 'FORBIDDEN'));
  }
  return next();
});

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
router.post(
  '/service-users/:serviceUserId/documents',
  requirePermissions('service_users:edit'),
  handleSingleFileUpload,
  validateRequest({ params: serviceUserIdParamSchema, body: uploadFamilyDocBodySchema }),
  familyController.postStaffFamilyDocument
);
router.get(
  '/service-users/:serviceUserId/documents',
  requirePermissions('service_users:view'),
  validateRequest({ params: serviceUserIdParamSchema }),
  familyController.getStaffFamilyDocuments
);
router.patch(
  '/documents/:id/publish',
  requirePermissions('service_users:edit'),
  validateRequest({ params: itemIdParamSchema }),
  familyController.patchStaffPublishFamilyDocument
);
router.patch(
  '/documents/:id/withdraw',
  requirePermissions('service_users:edit'),
  validateRequest({ params: itemIdParamSchema }),
  familyController.patchStaffWithdrawFamilyDocument
);
router.get(
  '/documents/:id/url',
  requirePermissions('service_users:view'),
  validateRequest({ params: itemIdParamSchema }),
  familyController.getStaffFamilyDocumentUrl
);

export default router;
