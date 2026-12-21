import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  archiveServiceUserDiagnosis,
  createServiceUser,
  createServiceUserDiagnosis,
  getServiceUserById,
  getServiceUserOverview as fetchServiceUserOverview,
  listServiceUserDiagnoses,
  listServiceUsers,
  updateServiceUser,
  updateServiceUserDiagnosis,
  updateServiceUserStatus,
} from '../services/serviceUserService.js';

export const getServiceUsers = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listServiceUsers(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const getServiceUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await getServiceUserById(req.params.id, prisma);
  res.status(200).json({ success: true, data: { serviceUser } });
});

export const postServiceUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await createServiceUser(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { serviceUser } });
});

export const patchServiceUser = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await updateServiceUser(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { serviceUser } });
});

export const patchServiceUserStatus = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const serviceUser = await updateServiceUserStatus(
    req.params.id,
    req.body.status,
    req.user.id,
    prisma
  );
  res.status(200).json({ success: true, data: { serviceUser } });
});

export const getServiceUserOverview = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await fetchServiceUserOverview(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const getServiceUserDiagnoses = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const items = await listServiceUserDiagnoses(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { items } });
});

export const postServiceUserDiagnosis = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const diagnosis = await createServiceUserDiagnosis(req.params.id, req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { diagnosis } });
});

export const patchServiceUserDiagnosis = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const diagnosis = await updateServiceUserDiagnosis(
    req.params.id,
    req.params.diagnosisId,
    req.body,
    req.user.id,
    prisma
  );
  res.status(200).json({ success: true, data: { diagnosis } });
});

export const deleteServiceUserDiagnosis = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const diagnosis = await archiveServiceUserDiagnosis(
    req.params.id,
    req.params.diagnosisId,
    req.user.id,
    prisma
  );
  res.status(200).json({ success: true, data: { diagnosis } });
});

