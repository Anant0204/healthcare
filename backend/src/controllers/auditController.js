import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addAuditFinding,
  createAudit,
  getAuditById,
  listAudits,
  updateAudit,
  updateAuditFinding,
} from '../services/auditService.js';

export const getAudits = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listAudits(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const getAudit = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const audit = await getAuditById(req.params.id, prisma);
  res.status(200).json({ success: true, data: { audit } });
});

export const postAudit = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const audit = await createAudit(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { audit } });
});

export const patchAudit = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const audit = await updateAudit(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { audit } });
});

export const postAuditFinding = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const finding = await addAuditFinding(req.params.id, req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { finding } });
});

export const patchAuditFinding = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const finding = await updateAuditFinding(req.params.id, req.params.findingId, req.body, prisma);
  res.status(200).json({ success: true, data: { finding } });
});

