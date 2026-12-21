import { Router } from 'express';
import multer from 'multer';
import { env } from '../config/env.js';
import {
  getAttachments,
  getAttachmentUrl,
  getProfilePhotos,
  postAttachment,
  removeAttachment,
} from '../controllers/attachmentController.js';
import { authenticate, rejectDemoWrites } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { AppError } from '../utils/AppError.js';
import {
  attachmentIdParamSchema,
  listAttachmentsQuerySchema,
  profilePhotosQuerySchema,
  uploadAttachmentBodySchema,
} from '../validators/attachmentValidators.js';

const router = Router();

const maxBytes = (env.UPLOAD_MAX_FILE_MB || 10) * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    files: 1,
    fileSize: maxBytes,
  },
});

function handleSingleFileUpload(req, res, next) {
  upload.single('file')(req, res, (err) => {
    if (!err) {
      return next();
    }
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

router.post(
  '/',
  handleSingleFileUpload,
  validateRequest({ body: uploadAttachmentBodySchema }),
  postAttachment
);

router.get(
  '/',
  validateRequest({ query: listAttachmentsQuerySchema }),
  getAttachments
);

router.get(
  '/profile-photos',
  validateRequest({ query: profilePhotosQuerySchema }),
  getProfilePhotos
);

router.get(
  '/:id/url',
  validateRequest({ params: attachmentIdParamSchema }),
  getAttachmentUrl
);

router.delete(
  '/:id',
  validateRequest({ params: attachmentIdParamSchema }),
  removeAttachment
);

export default router;
