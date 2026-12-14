import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createActionPlan,
  deleteActionPlan,
  getActionPlanById,
  listActionPlans,
  updateActionPlan,
} from '../services/actionPlanService.js';

export const getActionPlans = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listActionPlans(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const getActionPlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const actionPlan = await getActionPlanById(req.params.id, prisma);
  res.status(200).json({ success: true, data: { actionPlan } });
});

export const postActionPlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const actionPlan = await createActionPlan(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { actionPlan } });
});

export const patchActionPlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const actionPlan = await updateActionPlan(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { actionPlan } });
});

export const removeActionPlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteActionPlan(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

