import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createTrainingCourse,
  createTrainingRecord,
  deleteTrainingCourse,
  deleteTrainingRecord,
  listTrainingCourses,
  listTrainingRecords,
  updateTrainingCourse,
  updateTrainingRecord,
} from '../services/trainingService.js';

export const getCourses = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const courses = await listTrainingCourses(req.query, prisma);
  res.status(200).json({ success: true, data: { courses } });
});

export const postCourse = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const course = await createTrainingCourse(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { course } });
});

export const patchCourse = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const course = await updateTrainingCourse(req.params.id, req.body, prisma);
  res.status(200).json({ success: true, data: { course } });
});

export const getRecords = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listTrainingRecords(req.query, prisma);
  res.status(200).json({ success: true, data });
});

export const postRecord = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const record = await createTrainingRecord(req.body, req.user.id, prisma);
  res.status(201).json({ success: true, data: { record } });
});

export const patchRecord = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const record = await updateTrainingRecord(req.params.id, req.body, req.user.id, prisma);
  res.status(200).json({ success: true, data: { record } });
});

export const removeCourse = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteTrainingCourse(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

export const removeRecord = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await deleteTrainingRecord(req.params.id, prisma);
  res.status(200).json({ success: true, data });
});

