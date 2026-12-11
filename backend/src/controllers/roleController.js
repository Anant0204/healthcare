import { getPrismaClient } from '../config/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createRole,
  listPermissions,
  listRoles,
  updateRolePermissions,
} from '../services/roleService.js';

export const getRoles = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const roles = await listRoles(prisma);
  res.status(200).json({ success: true, data: { roles } });
});

export const getPermissions = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const permissions = await listPermissions(prisma);
  res.status(200).json({ success: true, data: { permissions } });
});

export const postRole = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const role = await createRole(req.body, prisma);
  res.status(201).json({ success: true, data: { role } });
});

export const putRolePermissions = asyncHandler(async (req, res) => {
  const prisma = req.app.locals.prisma || getPrismaClient();
  const role = await updateRolePermissions(req.params.id, req.body, prisma);
  res.status(200).json({ success: true, data: { role } });
});

