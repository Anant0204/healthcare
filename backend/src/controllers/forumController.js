import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createMessage,
  createTopic,
  deleteMessage,
  listForumDepartments,
  listMessages,
  listTopics,
  deleteTopic,
} from '../services/forumService.js';
import {
  broadcastMessageCreated,
  broadcastMessageDeleted,
  broadcastTopic,
} from '../realtime/forumSocket.js';

export const getForumDepartments = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const departments = await listForumDepartments(prisma);
  res.status(200).json({ success: true, data: { departments } });
});

export const getForumTopics = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listTopics(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const postForumTopic = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const topic = await createTopic(req.body, req.user.id, prisma);
  broadcastTopic(req.app.locals.io, topic.id, topic);
  res.status(201).json({ success: true, data: { topic } });
});

export const getForumMessages = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listMessages(req.params.id, req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const postForumMessage = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const { message, topic } = await createMessage(req.params.id, req.body.body, req.user, prisma);
  broadcastMessageCreated(req.app.locals.io, message);
  broadcastTopic(req.app.locals.io, message.topicId, topic);
  res.status(201).json({ success: true, data: { message } });
});

export const removeForumMessage = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const { deletedId, topicId, topic } = await deleteMessage(req.params.id, req.user, prisma);
  broadcastMessageDeleted(req.app.locals.io, { topicId, messageId: deletedId });
  broadcastTopic(req.app.locals.io, topicId, topic);
  res.status(200).json({ success: true, data: { deletedId, topicDeleted: !topic } });
});

export const removeForumTopic = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteTopic(req.params.id, req.user, prisma);
  broadcastTopic(req.app.locals.io, data.deletedId, null);
  res.status(200).json({ success: true, data });
});
