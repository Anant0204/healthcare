import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  acknowledgePolicy,
  createPolicy,
  deletePolicy,
  getPolicyById,
  getPolicyReadStatus,
  listPolicies,
  updatePolicy,
  updatePolicyStatus,
} from '../services/policyService.js';

export const getPolicies = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listPolicies(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const getPolicy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const policy = await getPolicyById(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { policy } });
});

export const getPolicyReadStatusHandler = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await getPolicyReadStatus(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

export const postPolicy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const policy = await createPolicy(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { policy } });
});

export const patchPolicy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const policy = await updatePolicy(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { policy } });
});

export const patchPolicyStatus = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const policy = await updatePolicyStatus(req.params.id, req.body.status, req.user.id, prisma);
  res.status(200).json({ success: true, data: { policy } });
});

export const postPolicyAcknowledgement = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const acknowledgement = await acknowledgePolicy(req.params.id, req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { acknowledgement } });
});

export const removePolicy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deletePolicy(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

