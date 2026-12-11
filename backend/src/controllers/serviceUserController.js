import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createServiceUser,
  getServiceUserById,
  listServiceUsers,
  updateServiceUser,
  updateServiceUserStatus,
} from '../services/serviceUserService.js';

export const getServiceUsers = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listServiceUsers(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const getServiceUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await getServiceUserById(req.params.id, prisma);
  res.status(200).json({ success: true, data: { serviceUser } });
});

export const postServiceUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await createServiceUser(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { serviceUser } });
});

export const patchServiceUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await updateServiceUser(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { serviceUser } });
});

export const patchServiceUserStatus = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await updateServiceUserStatus(
    req.params.id,
    req.body.status,
    req.user.id,
    prisma
  );
  res.status(200).json({ success: true, data: { serviceUser } });
});

