import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { disconnectForumUser } from '../realtime/forumSocket.js';
import { createUser, listUsers, resetUserPassword, updateUser } from '../services/userService.js';

export const getUsers = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const users = await listUsers(prisma);
  res.status(200).json({ success: true, data: { users } });
});

export const postUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const user = await createUser(req.body, prisma);
  res.status(201).json({ success: true, data: { user } });
});

export const patchUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const user = await updateUser(req.params.id, req.body, req.user.id, prisma);
  if (user.isActive === false) {
    disconnectForumUser(req.app.locals.io, user.id);
  }
  res.status(200).json({ success: true, data: { user } });
});

export const postResetPassword = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  await resetUserPassword(req.params.id, req.body.password, req.user.id, prisma);
  res.status(200).json({ success: true, data: { message: 'Password reset successfully.' } });
});
