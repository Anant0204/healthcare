import { Router } from 'express';
import {
  getLinkableUsers,
  getStaffDetail,
  getStaffList,
  patchStaff,
  patchStaffDocument,
  postStaff,
  postStaffDocument,
  removeStaff,
  removeStaffDocument,
} from '../controllers/staffController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createStaffDocumentSchema,
  createStaffSchema,
  listStaffQuerySchema,
  staffDocumentParamSchema,
  staffIdParamSchema,
  updateStaffDocumentSchema,
  updateStaffSchema,
} from '../validators/staffValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

const requireStaffView = (req, res, next) => {
  const perms = new Set(req.user?.permissions || []);
  if (perms.has('staff_records:view') || perms.has('hr:view')) {
    return next();
  }
  return requirePermissions('staff_records:view')(req, res, next);
};

router.get('/users/linkable', requirePermissions('staff_records:manage'), getLinkableUsers);
router.get('/', requireStaffView, validateRequest({ query: listStaffQuerySchema }), getStaffList);
router.get('/:id', requireStaffView, validateRequest({ params: staffIdParamSchema }), getStaffDetail);
router.post('/', requirePermissions('staff_records:manage'), validateRequest({ body: createStaffSchema }), postStaff);
router.patch(
  '/:id',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: staffIdParamSchema, body: updateStaffSchema }),
  patchStaff
);
router.post(
  '/:id/documents',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: staffIdParamSchema, body: createStaffDocumentSchema }),
  postStaffDocument
);
router.patch(
  '/:id/documents/:docId',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: staffDocumentParamSchema, body: updateStaffDocumentSchema }),
  patchStaffDocument
);
router.delete(
  '/:id/documents/:docId',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: staffDocumentParamSchema }),
  removeStaffDocument
);
router.delete(
  '/:id',
  requirePermissions('staff_records:manage'),
  validateRequest({ params: staffIdParamSchema }),
  removeStaff
);

export default router;

