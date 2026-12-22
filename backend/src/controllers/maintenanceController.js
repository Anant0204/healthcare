import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createMaintenanceRequest,
  deleteMaintenanceRequest,
  listMaintenanceRequests,
  updateMaintenanceRequest,
} from '../services/maintenanceService.js';

export const getMaintenanceList = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listMaintenanceRequests(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const postMaintenanceRequest = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const item = await createMaintenanceRequest(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { item } });
});

export const patchMaintenanceRequest = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const item = await updateMaintenanceRequest(req.params.id, req.body, prisma);
  res.status(200).json({ success: true, data: { item } });
});

export const removeMaintenanceRequest = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteMaintenanceRequest(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});
