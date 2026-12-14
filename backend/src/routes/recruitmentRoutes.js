import { Router } from 'express';
import {
  getVacancies,
  getVacancy,
  patchApplicantStage,
  patchVacancy,
  postApplicant,
  postHireApplicant,
  postVacancy,
  removeApplicant,
  removeVacancy,
} from '../controllers/recruitmentController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  applicantIdParamSchema,
  createApplicantSchema,
  createVacancySchema,
  hireApplicantSchema,
  listVacanciesQuerySchema,
  updateApplicantStageSchema,
  updateVacancySchema,
  vacancyIdParamSchema,
} from '../validators/recruitmentValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get('/vacancies', requirePermissions('recruitment:view'), validateRequest({ query: listVacanciesQuerySchema }), getVacancies);
router.get('/vacancies/:id', requirePermissions('recruitment:view'), validateRequest({ params: vacancyIdParamSchema }), getVacancy);
router.post('/vacancies', requirePermissions('recruitment:manage'), validateRequest({ body: createVacancySchema }), postVacancy);
router.patch(
  '/vacancies/:id',
  requirePermissions('recruitment:manage'),
  validateRequest({ params: vacancyIdParamSchema, body: updateVacancySchema }),
  patchVacancy
);
router.post(
  '/vacancies/:id/applicants',
  requirePermissions('recruitment:manage'),
  validateRequest({ params: vacancyIdParamSchema, body: createApplicantSchema }),
  postApplicant
);
router.patch(
  '/applicants/:applicantId/stage',
  requirePermissions('recruitment:manage'),
  validateRequest({ params: applicantIdParamSchema, body: updateApplicantStageSchema }),
  patchApplicantStage
);
router.post(
  '/applicants/:applicantId/hire',
  requirePermissions('recruitment:manage'),
  validateRequest({ params: applicantIdParamSchema, body: hireApplicantSchema }),
  postHireApplicant
);
router.delete(
  '/vacancies/:id',
  requirePermissions('recruitment:manage'),
  validateRequest({ params: vacancyIdParamSchema }),
  removeVacancy
);
router.delete(
  '/applicants/:applicantId',
  requirePermissions('recruitment:manage'),
  validateRequest({ params: applicantIdParamSchema }),
  removeApplicant
);

export default router;

