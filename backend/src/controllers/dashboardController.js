import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { getDashboardSummary } from '../services/dashboardService.js';

export const getSummary = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const summary = await getDashboardSummary(req.user, prisma);
  res.status(200).json({ success: true, data: summary });
});

