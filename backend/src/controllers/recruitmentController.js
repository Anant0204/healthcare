import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createVacancy,
  deleteApplicant,
  deleteVacancy,
  getVacancyById,
  hireApplicant,
  listVacancies,
  registerApplicant,
  updateApplicantStage,
  updateVacancy,
} from '../services/recruitmentService.js';

export const getVacancies = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listVacancies(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const getVacancy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const vacancy = await getVacancyById(req.params.id, prisma);
  res.status(200).json({ success: true, data: { vacancy } });
});

export const postVacancy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const vacancy = await createVacancy(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { vacancy } });
});

export const patchVacancy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const vacancy = await updateVacancy(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { vacancy } });
});

export const postApplicant = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const applicant = await registerApplicant(req.params.id, req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { applicant } });
});

export const patchApplicantStage = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const applicant = await updateApplicantStage(req.params.applicantId, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { applicant } });
});

export const postHireApplicant = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const result = await hireApplicant(req.params.applicantId, req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: result });
});

export const removeVacancy = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteVacancy(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

export const removeApplicant = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteApplicant(req.params.applicantId, prisma);
  res.status(200).json({ success: true, data });
});

