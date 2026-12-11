import { Router } from 'express';
import { getUsers, patchUser, postUser } from '../controllers/userController.js';
import { authenticate, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createUserSchema,
  updateUserSchema,
  userIdParamSchema,
} from '../validators/userValidators.js';

const router = Router();

router.use(authenticate, requirePermissions('users:manage'));

router.get('/', getUsers);
router.post('/', validateRequest({ body: createUserSchema }), postUser);
router.patch(
  '/:id',
  validateRequest({ params: userIdParamSchema, body: updateUserSchema }),
  patchUser
);

export default router;

