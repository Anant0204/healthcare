import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  acknowledgeSupervision,
  createSupervision,
  getSupervisionById,
  listMySupervisions,
  listSupervisions,
  submitSupervision,
  updateSupervision,
  deleteSupervision,
} from '../services/supervisionService.js';

export const getSupervisions = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listSupervisions(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const getMySupervisions = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listMySupervisions(req.user.id, prisma);
  res.status(200).json({ success: true, data });
});

export const getSupervision = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const supervision = await getSupervisionById(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { supervision } });
});

export const postSupervision = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const supervision = await createSupervision(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { supervision } });
});

export const patchSupervision = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const supervision = await updateSupervision(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { supervision } });
});

export const postSubmitSupervision = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const supervision = await submitSupervision(req.params.id, req.user.id, prisma);
  res.status(200).json({ success: true, data: { supervision } });
});

export const postAcknowledgeSupervision = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const supervision = await acknowledgeSupervision(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { supervision } });
});

export const removeSupervision = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteSupervision(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});
