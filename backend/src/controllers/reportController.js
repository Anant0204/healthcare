import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  exportReportCsv,
  getFluidIntakeReport,
  getReportCatalog,
  runReport,
} from '../services/reportService.js';

export const getReportsOverview = asyncHandler(async (req, res) => {
  if (req.query.reportKey) {
    const data = await runReport(req.query.reportKey, req.query, req.user, getPrismaClient());
    return res.status(200).json({ success: true, data });
  }
  const catalog = getReportCatalog(req.user);
  return res.status(200).json({ success: true, data: catalog });
});

export const getReportByKey = asyncHandler(async (req, res) => {
  const data = await runReport(req.params.reportKey, req.query, req.user, getPrismaClient());
  return res.status(200).json({ success: true, data });
});

export function makeCategoryReportHandler(defaultReportKey, allowedKeys) {
  return asyncHandler(async (req, res) => {
    const requestedKey = req.query.reportKey || defaultReportKey;
    const key = allowedKeys.includes(requestedKey) ? requestedKey : defaultReportKey;
    const data = await runReport(key, req.query, req.user, getPrismaClient());
    return res.status(200).json({ success: true, data });
  });
}

export const downloadReportCsv = asyncHandler(async (req, res) => {
  const { filename, csvContent } = await exportReportCsv(
    req.params.reportKey,
    req.query,
    req.user,
    getPrismaClient()
  );

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  return res.status(200).send(csvContent);
});

export const getFluidIntake = asyncHandler(async (req, res) => {
  const data = await getFluidIntakeReport(req.query, req.user, getPrismaClient());
  return res.status(200).json({ success: true, data });
});

