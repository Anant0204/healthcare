import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createKeyWorkerReport,
  getKeyWorkerReportById,
  listKeyWorkerReports,
  reviewKeyWorkerReport,
  submitKeyWorkerReport,
  updateKeyWorkerReport,
  deleteKeyWorkerReport,
} from '../services/keyWorkerReportService.js';

export const getKeyWorkerReports = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listKeyWorkerReports(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const getKeyWorkerReport = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const report = await getKeyWorkerReportById(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { report } });
});

export const postKeyWorkerReport = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const report = await createKeyWorkerReport(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { report } });
});

export const patchKeyWorkerReport = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const report = await updateKeyWorkerReport(req.params.id, req.body, req.user, prisma);
  res.status(200).json({ success: true, data: { report } });
});

export const postSubmitKeyWorkerReport = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const report = await submitKeyWorkerReport(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { report } });
});

export const postReviewKeyWorkerReport = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const report = await reviewKeyWorkerReport(req.params.id, req.body, req.user, prisma);
  res.status(200).json({ success: true, data: { report } });
});

export const removeKeyWorkerReport = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteKeyWorkerReport(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data });
});
