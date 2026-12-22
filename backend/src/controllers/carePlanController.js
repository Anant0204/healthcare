import { getPrismaClient } from "../config/prisma.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import {
  addCarePlanReview,
  createCarePlan,
  getCarePlanById,
  listCarePlanOwners,
  listCarePlans,
  updateCarePlan,
  updateCarePlanStatus,
  deleteCarePlan,
} from "../services/carePlanService.js";

export const getCarePlans = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listCarePlans(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const getCarePlanOwners = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const owners = await listCarePlanOwners(prisma);
  res.status(200).json({ success: true, data: { owners } });
});

export const getCarePlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const carePlan = await getCarePlanById(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { carePlan } });
});

export const postCarePlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const carePlan = await createCarePlan(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { carePlan } });
});

export const patchCarePlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const carePlan = await updateCarePlan(
    req.params.id,
    req.body,
    req.user.id,
    prisma,
  );
  res.status(200).json({ success: true, data: { carePlan } });
});

export const postCarePlanReview = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const carePlan = await addCarePlanReview(
    req.params.id,
    req.body,
    req.user.id,
    prisma,
  );
  res.status(201).json({ success: true, data: { carePlan } });
});

export const patchCarePlanStatus = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const carePlan = await updateCarePlanStatus(
    req.params.id,
    req.body.status,
    req.user.id,
    prisma,
  );
  res.status(200).json({ success: true, data: { carePlan } });
});

export const removeCarePlan = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteCarePlan(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});
