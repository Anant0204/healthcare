import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addRiskControlAction,
  createRiskAssessment,
  getRiskAssessmentById,
  listRiskAssessments,
  listRiskOwners,
  updateRiskAssessment,
  updateRiskAssessmentStatus,
  updateRiskControlActionStatus,
  deleteRiskAssessment,
} from '../services/riskAssessmentService.js';

export const getRiskOwners = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const owners = await listRiskOwners(prisma);
  res.status(200).json({ success: true, data: { owners } });
});

export const getRiskAssessments = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listRiskAssessments(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const getRiskAssessment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const riskAssessment = await getRiskAssessmentById(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { riskAssessment } });
});

export const postRiskAssessment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const riskAssessment = await createRiskAssessment(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { riskAssessment } });
});

export const patchRiskAssessment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const riskAssessment = await updateRiskAssessment(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { riskAssessment } });
});

export const postRiskControlAction = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const riskAssessment = await addRiskControlAction(req.params.id, req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { riskAssessment } });
});

export const patchRiskControlAction = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const riskAssessment = await updateRiskControlActionStatus(
    req.params.id,
    req.params.actionId,
    req.body.status,
    prisma
  );
  res.status(200).json({ success: true, data: { riskAssessment } });
});

export const patchRiskAssessmentStatus = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const riskAssessment = await updateRiskAssessmentStatus(
    req.params.id,
    req.body.status,
    req.user.id,
    prisma
  );
  res.status(200).json({ success: true, data: { riskAssessment } });
});


export const removeRiskAssessment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteRiskAssessment(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});
