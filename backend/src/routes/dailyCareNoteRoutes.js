import { Router } from 'express';
import {
  getDailyCareNote,
  getDailyCareNotes,
  postDailyCareNote,
  postDailyCareNoteAmendment,
} from '../controllers/dailyCareNoteController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createDailyCareNoteAmendmentSchema,
  createDailyCareNoteSchema,
  dailyCareNoteIdParamSchema,
  listDailyCareNotesQuerySchema,
} from '../validators/dailyCareNoteValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/',
  requirePermissions('daily_care_notes:view'),
  validateRequest({ query: listDailyCareNotesQuerySchema }),
  getDailyCareNotes
);

router.get(
  '/:id',
  requirePermissions('daily_care_notes:view'),
  validateRequest({ params: dailyCareNoteIdParamSchema }),
  getDailyCareNote
);

router.post(
  '/',
  requirePermissions('daily_care_notes:create'),
  validateRequest({ body: createDailyCareNoteSchema }),
  postDailyCareNote
);

router.post(
  '/:id/amendments',
  requirePermissions('daily_care_notes:amend'),
  validateRequest({ params: dailyCareNoteIdParamSchema, body: createDailyCareNoteAmendmentSchema }),
  postDailyCareNoteAmendment
);

export default router;

