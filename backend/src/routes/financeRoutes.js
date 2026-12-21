import { Router } from 'express';
import { getFinanceEntries, postFinanceEntry } from '../controllers/financeController.js';
import { authenticate, rejectDemoWrites, requirePermissions } from '../middleware/auth.js';
import { validateRequest } from '../middleware/validate.js';
import { createFinanceEntrySchema, listFinanceQuerySchema } from '../validators/financeValidators.js';

const router = Router();

router.use(authenticate, rejectDemoWrites);

router.get(
  '/',
  requirePermissions('compliance:view'),
  validateRequest({ query: listFinanceQuerySchema }),
  getFinanceEntries
);

router.post(
  '/',
  requirePermissions('compliance:manage'),
  validateRequest({ body: createFinanceEntrySchema }),
  postFinanceEntry
);

export default router;
