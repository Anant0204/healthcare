import { Router } from 'express';
import { getUsers, patchUser, postResetPassword, postUser } from '../controllers/userController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createUserSchema,
  resetPasswordSchema,
  updateUserSchema,
  userIdParamSchema,
} from '../validators/userValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites, requirePermissions('users:manage'));

router.get('/', getUsers);
router.post('/', validateRequest({ body: createUserSchema }), postUser);
router.patch(
  '/:id',
  validateRequest({ params: userIdParamSchema, body: updateUserSchema }),
  patchUser
);
router.post(
  '/:id/reset-password',
  validateRequest({ params: userIdParamSchema, body: resetPasswordSchema }),
  postResetPassword
);

export default router;

