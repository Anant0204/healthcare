import { Router } from 'express';
import {
  getAssignableWorkers,
  getAssignments,
  patchRevokeAssignment,
  postAssignment,
} from '../controllers/assignmentController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  assignmentIdParamSchema,
  createAssignmentSchema,
  listAssignmentsQuerySchema,
} from '../validators/assignmentValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites, requirePermissions('assignments:manage'));

router.get('/workers', getAssignableWorkers);

router.get('/', validateRequest({ query: listAssignmentsQuerySchema }), getAssignments);

router.post('/', validateRequest({ body: createAssignmentSchema }), postAssignment);

router.patch(
  '/:id/revoke',
  validateRequest({ params: assignmentIdParamSchema }),
  patchRevokeAssignment
);

export default router;

