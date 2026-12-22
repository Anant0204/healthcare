import { Router } from 'express';
import {
  getForumDepartments,
  getForumMessages,
  getForumTopics,
  postForumMessage,
  postForumTopic,
  removeForumMessage,
  removeForumTopic,
} from '../controllers/forumController.js';
import { authenticate, rejectDemoWrites } from '../middleware/auth.js';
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
router.use(authenticate, rejectDemoWrites);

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
router.delete('/topics/:id', validateRequest({ params: forumTopicParamSchema }), removeForumTopic);

export default router;
