import { getPrismaClient } from '../config/prisma.js';
import { disconnectForumUser } from '../realtime/forumSocket.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addStaffDocument,
  createStaffProfile,
  deleteStaffDocument,
  deleteStaffProfile,
  getStaffProfileById,
  listLinkableUsers,
  listStaffProfiles,
  updateStaffDocument,
  updateStaffProfile,
} from '../services/staffService.js';

export const getLinkableUsers = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const users = await listLinkableUsers(prisma);
  res.status(200).json({ success: true, data: { users } });
});

export const getStaffList = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listStaffProfiles(req.query, prisma, req.user);
  res.status(200).json({ success: true, data });
});

export const getStaffDetail = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const staff = await getStaffProfileById(req.params.id, prisma, req.user);
  res.status(200).json({ success: true, data: { staff } });
});

export const postStaff = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const staff = await createStaffProfile(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { staff } });
});

export const patchStaff = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const staff = await updateStaffProfile(req.params.id, req.body, req.user, prisma);
  if (staff.user?.isActive === false) {
    disconnectForumUser(req.app.locals.io, staff.user.id);
  }
  res.status(200).json({ success: true, data: { staff } });
});

export const postStaffDocument = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const document = await addStaffDocument(req.params.id, req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { document } });
});

export const patchStaffDocument = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const document = await updateStaffDocument(req.params.id, req.params.docId, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { document } });
});

export const removeStaffDocument = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteStaffDocument(req.params.id, req.params.docId, prisma);
  res.status(200).json({ success: true, data });
});

export const removeStaff = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteStaffProfile(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

