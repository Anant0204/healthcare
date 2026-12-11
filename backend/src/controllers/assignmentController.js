import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createAssignment,
  listAssignableWorkers,
  listAssignments,
  revokeAssignment,
} from '../services/assignmentService.js';

export const getAssignments = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const assignments = await listAssignments(req.query, prisma);
  res.status(200).json({ success: true, data: { assignments } });
});

export const getAssignableWorkers = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const workers = await listAssignableWorkers(prisma);
  res.status(200).json({ success: true, data: { workers } });
});

export const postAssignment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const assignment = await createAssignment(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { assignment } });
});

export const patchRevokeAssignment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const assignment = await revokeAssignment(req.params.id, prisma);
  res.status(200).json({ success: true, data: { assignment } });
});

