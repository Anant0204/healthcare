import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getAttachmentSignedUrl,
  getProfilePhotosBatch,
  listAttachments,
  softDeleteAttachment,
  uploadAttachment,
} from '../services/attachmentService.js';

export const postAttachment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const storage = req.app.locals.storage;
  const attachment = await uploadAttachment(req.body, req.file, req.user, prisma, storage);
  res.status(201).json({ success: true, data: { attachment } });
});

export const getAttachments = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const attachments = await listAttachments(req.query, req.user, prisma);
  res.status(200).json({ success: true, data: { attachments } });
});

export const getProfilePhotos = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const storage = req.app.locals.storage;
  const photos = await getProfilePhotosBatch(req.query, req.user, prisma, storage);
  res.status(200).json({ success: true, data: { photos } });
});

export const getAttachmentUrl = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const storage = req.app.locals.storage;
  const result = await getAttachmentSignedUrl(req.params.id, req.user, prisma, storage);
  res.status(200).json({ success: true, data: result });
});

export const removeAttachment = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const storage = req.app.locals.storage;
  const deleted = await softDeleteAttachment(req.params.id, req.user, prisma, storage);
  res.status(200).json({ success: true, data: { attachment: deleted } });
});
