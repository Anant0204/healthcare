import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addAuditFinding,
  addCustomAuditQuestion,
  answerAuditQuestion,
  completeAudit,
  createAudit,
  createAuditTemplate,
  getAuditById,
  getAuditSchedule as fetchAuditSchedule,
  getAuditTemplateById,
  listAuditActionPlans,
  listAuditTemplates,
  listAudits,
  signOffAudit,
  updateAudit,
  updateAuditFinding,
  updateAuditTemplate,
  deleteAudit,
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

export const getAuditTemplates = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const items = await listAuditTemplates(prisma);
  res.status(200).json({ success: true, data: { items } });
});

export const getAuditTemplate = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const template = await getAuditTemplateById(req.params.templateId, prisma);
  res.status(200).json({ success: true, data: { template } });
});

export const postAuditTemplate = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const template = await createAuditTemplate(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { template } });
});

export const patchAuditTemplate = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const template = await updateAuditTemplate(req.params.templateId, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { template } });
});

export const getAuditSchedule = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const items = await fetchAuditSchedule(prisma);
  res.status(200).json({ success: true, data: { items } });
});

export const postCustomAuditQuestion = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const answer = await addCustomAuditQuestion(req.params.id, req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { answer } });
});

export const patchAuditAnswer = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await answerAuditQuestion(req.params.id, req.params.answerId, req.body, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const postCompleteAudit = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await completeAudit(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const postSignOffAudit = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const audit = await signOffAudit(req.params.id, req.body, req.user, prisma);
  res.status(200).json({ success: true, data: { audit } });
});

export const getAuditActionPlans = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const items = await listAuditActionPlans(req.params.id, prisma);
  res.status(200).json({ success: true, data: { items } });
});


export const removeAudit = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteAudit(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});
