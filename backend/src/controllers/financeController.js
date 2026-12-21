import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { createFinanceEntry, listFinanceEntries } from '../services/financeService.js';

export const getFinanceEntries = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listFinanceEntries(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const postFinanceEntry = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const entry = await createFinanceEntry(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { entry } });
});
