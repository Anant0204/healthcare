import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addAdministrationCorrection,
  createMedication,
  createMedicationReview,
  createStockCount,
  getMedicationById,
  listAdministrations,
  listMedicationReviews,
  listMedications,
  listStockCounts,
  recordAdministration,
  updateMedicationStatus,
  deleteMedication,
} from '../services/medicationService.js';

export const getMedications = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listMedications(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const getMedication = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const medication = await getMedicationById(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { medication } });
});

export const postMedication = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const medication = await createMedication(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { medication } });
});

export const patchMedicationStatus = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const medication = await updateMedicationStatus(
    req.params.id,
    req.body.status,
    req.user.id,
    prisma
  );
  res.status(200).json({ success: true, data: { medication } });
});

export const getAdministrations = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listAdministrations(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const postAdministration = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const administration = await recordAdministration(req.params.id, req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { administration } });
});

export const postAdministrationCorrection = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const administration = await addAdministrationCorrection(
    req.params.adminId,
    req.body,
    req.user,
    prisma
  );
  res.status(201).json({ success: true, data: { administration } });
});

export const getStockCounts = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const items = await listStockCounts(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { items } });
});

export const postStockCount = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const stockCount = await createStockCount(req.params.id, req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { stockCount } });
});

export const getMedicationReviews = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const items = await listMedicationReviews(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { items } });
});

export const postMedicationReview = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const review = await createMedicationReview(req.params.id, req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { review } });
});


export const removeMedication = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteMedication(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});
