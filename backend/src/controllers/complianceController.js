import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createComplianceRecord,
  deleteComplianceRecord,
  getComplianceRecordById,
  listComplianceRecords,
  updateComplianceRecord,
} from '../services/complianceService.js';

export const getComplianceList = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listComplianceRecords(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const getComplianceDetail = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const complianceRecord = await getComplianceRecordById(req.params.id, prisma);
  res.status(200).json({ success: true, data: { complianceRecord } });
});

export const postCompliance = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const complianceRecord = await createComplianceRecord(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { complianceRecord } });
});

export const patchCompliance = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const complianceRecord = await updateComplianceRecord(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { complianceRecord } });
});

export const removeCompliance = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteComplianceRecord(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

