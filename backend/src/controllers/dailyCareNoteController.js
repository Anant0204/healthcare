import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  addDailyCareNoteAmendment,
  createDailyCareNote,
  getDailyCareNoteById,
  listDailyCareNotes,
} from '../services/dailyCareNoteService.js';

export const getDailyCareNotes = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const data = await listDailyCareNotes(req.query, req.user, prisma);
  res.status(200).json({ success: true, data });
});

export const getDailyCareNote = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const note = await getDailyCareNoteById(req.params.id, req.user, prisma);
  res.status(200).json({ success: true, data: { note } });
});

export const postDailyCareNote = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const note = await createDailyCareNote(req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { note } });
});

export const postDailyCareNoteAmendment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const note = await addDailyCareNoteAmendment(req.params.id, req.body, req.user, prisma);
  res.status(201).json({ success: true, data: { note } });
});

