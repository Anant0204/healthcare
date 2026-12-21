import { Router } from 'express';
import {
  getForumDepartments,
  getForumMessages,
  getForumTopics,
  postForumMessage,
  postForumTopic,
  removeForumMessage,
} from '../controllers/forumController.js';
import { authenticate, rejectDemoWrites } from '../middleware/auth.js';
import { forumRateLimiter } from '../middleware/forumRateLimit.js';
import { validateRequest } from '../middleware/validate.js';
import {
  createForumMessageSchema,
  createForumTopicSchema,
  forumMessageParamSchema,
  forumTopicParamSchema,
  listForumMessagesQuerySchema,
  listForumTopicsQuerySchema,
} from '../validators/forumValidators.js';

const router = Router();

// Open to every signed-in staff member, so there is deliberately no requirePermissions here.
router.use(authenticate, forumRateLimiter, rejectDemoWrites);

router.get('/departments', getForumDepartments);
router.get('/topics', validateRequest({ query: listForumTopicsQuerySchema }), getForumTopics);
router.post('/topics', validateRequest({ body: createForumTopicSchema }), postForumTopic);
router.get(
  '/topics/:id/messages',
  validateRequest({ params: forumTopicParamSchema, query: listForumMessagesQuerySchema }),
  getForumMessages
);
router.post(
  '/topics/:id/messages',
  validateRequest({ params: forumTopicParamSchema, body: createForumMessageSchema }),
  postForumMessage
);
router.delete(
  '/messages/:id',
  validateRequest({ params: forumMessageParamSchema }),
  removeForumMessage
);

export default router;
