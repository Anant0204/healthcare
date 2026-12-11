import { Router } from 'express';
import {
  getCourses,
  getRecords,
  patchCourse,
  patchRecord,
  postCourse,
  postRecord,
} from '../controllers/trainingController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  courseIdParamSchema,
  createCourseSchema,
  createTrainingRecordSchema,
  listCoursesQuerySchema,
  listTrainingRecordsQuerySchema,
  trainingRecordIdParamSchema,
  updateCourseSchema,
  updateTrainingRecordSchema,
} from '../validators/trainingValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/courses', requirePermissions('training:view'), validateRequest({ query: listCoursesQuerySchema }), getCourses);
router.post('/courses', requirePermissions('training:manage'), validateRequest({ body: createCourseSchema }), postCourse);
router.patch(
  '/courses/:id',
  requirePermissions('training:manage'),
  validateRequest({ params: courseIdParamSchema, body: updateCourseSchema }),
  patchCourse
);

router.get('/records', requirePermissions('training:view'), validateRequest({ query: listTrainingRecordsQuerySchema }), getRecords);
router.post('/records', requirePermissions('training:manage'), validateRequest({ body: createTrainingRecordSchema }), postRecord);
router.patch(
  '/records/:id',
  requirePermissions('training:manage'),
  validateRequest({ params: trainingRecordIdParamSchema, body: updateTrainingRecordSchema }),
  patchRecord
);

export default router;

