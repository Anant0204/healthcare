import crypto from 'node:crypto';
import { cloudinaryStorage, isStorageConfigured } from '../config/cloudinary.js';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { assertAssignedServiceUserAccess } from '../utils/assignmentAccess.js';

const FILE_SIGNATURES = {
  'image/jpeg': {
    resourceType: 'image',
    label: 'JPEG',
    matches: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff,
  },
  'image/png': {
    resourceType: 'image',
    label: 'PNG',
    matches: (buf) =>
      buf.length >= 4 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47,
  },
  'image/webp': {
    resourceType: 'image',
    label: 'WEBP',
    matches: (buf) =>
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP',
  },
  'application/pdf': {
    // Cloudinary serves PDFs uploaded as 'image' with Content-Type application/pdf,
    // so "View" opens them in the browser instead of downloading a nameless file.
    resourceType: 'image',
    label: 'PDF',
    matches: (buf) => buf.length >= 4 && buf.subarray(0, 4).toString('ascii') === '%PDF',
  },
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': {
    resourceType: 'raw',
    label: 'DOCX',
    matches: (buf) => buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b,
  },
};

const ENTITY_CONFIG = {
  STAFF_PROFILE: {
    viewPerms: ['staff_records:view', 'hr:view'],
    writePerms: ['staff_records:manage'],
    async loadParent(entityId, prisma) {
      const record = await prisma.staffProfile.findUnique({
        where: { id: entityId },
        select: { id: true },
      });
      if (!record) throw new AppError('Staff profile not found.', 404, 'NOT_FOUND');
      return { serviceUserId: null, staffProfileId: record.id };
    },
  },
  STAFF_DOCUMENT: {
    viewPerms: ['staff_records:view', 'hr:view'],
    writePerms: ['staff_records:manage'],
    async loadParent(entityId, prisma) {
      const record = await prisma.staffDocument.findUnique({
        where: { id: entityId },
        select: { id: true, staffId: true },
      });
      if (!record) throw new AppError('Staff document not found.', 404, 'NOT_FOUND');
      return { serviceUserId: null, staffProfileId: record.staffId };
    },
  },
  TRAINING_COURSE: {
    viewPerms: ['training:view'],
    writePerms: ['training:manage'],
    async loadParent(entityId, prisma) {
      const record = await prisma.trainingCourse.findUnique({
        where: { id: entityId },
        select: { id: true },
      });
      if (!record) throw new AppError('Training course not found.', 404, 'NOT_FOUND');
      return { serviceUserId: null, staffProfileId: null };
    },
  },
  TRAINING_RECORD: {
    viewPerms: ['training:view'],
    writePerms: ['training:manage'],
    async loadParent(entityId, prisma) {
      const record = await prisma.trainingRecord.findUnique({
        where: { id: entityId },
        select: { id: true, staffId: true },
      });
      if (!record) throw new AppError('Training record not found.', 404, 'NOT_FOUND');
      return { serviceUserId: null, staffProfileId: record.staffId };
    },
  },
  POLICY: {
    viewPerms: ['policies:view', 'policies:manage', 'policies:acknowledge'],
    writePerms: ['policies:manage'],
    async loadParent(entityId, prisma) {
      const record = await prisma.policyDocument.findUnique({
        where: { id: entityId },
        select: { id: true },
      });
      if (!record) throw new AppError('Policy not found.', 404, 'NOT_FOUND');
      return { serviceUserId: null, staffProfileId: null };
    },
  },
  SERVICE_USER: {
    viewPerms: ['service_users:view'],
    writePerms: ['service_users:edit'],
    async loadParent(entityId, prisma) {
      const record = await prisma.serviceUser.findUnique({
        where: { id: entityId },
        select: { id: true },
      });
      if (!record) throw new AppError('Service user not found.', 404, 'NOT_FOUND');
      return { serviceUserId: record.id, staffProfileId: null };
    },
  },
  DIAGNOSIS: {
    viewPerms: ['service_users:view'],
    writePerms: ['service_users:edit'],
    async loadParent(entityId, prisma) {
      const record = await prisma.serviceUserDiagnosis.findFirst({
        where: { id: entityId, archivedAt: null },
        select: { id: true, serviceUserId: true },
      });
      if (!record) throw new AppError('Diagnosis not found.', 404, 'NOT_FOUND');
      return { serviceUserId: record.serviceUserId, staffProfileId: null };
    },
  },
  CARE_PLAN: {
    viewPerms: ['care_plans:view'],
    writePerms: ['care_plans:edit'],
    async loadParent(entityId, prisma) {
      const record = await prisma.carePlan.findUnique({
        where: { id: entityId },
        select: { id: true, serviceUserId: true },
      });
      if (!record) throw new AppError('Care plan not found.', 404, 'NOT_FOUND');
      return { serviceUserId: record.serviceUserId, staffProfileId: null };
    },
  },
  RISK_ASSESSMENT: {
    viewPerms: ['risk_assessments:view'],
    writePerms: ['risk_assessments:edit'],
    async loadParent(entityId, prisma) {
      const record = await prisma.riskAssessment.findUnique({
        where: { id: entityId },
        select: { id: true, serviceUserId: true },
      });
      if (!record) throw new AppError('Risk assessment not found.', 404, 'NOT_FOUND');
      return { serviceUserId: record.serviceUserId, staffProfileId: null };
    },
  },
  DAILY_CARE_NOTE: {
    viewPerms: ['daily_care_notes:view'],
    writePerms: ['daily_care_notes:create', 'daily_care_notes:amend'],
    async loadParent(entityId, prisma) {
      const record = await prisma.dailyCareNote.findUnique({
        where: { id: entityId },
        select: { id: true, serviceUserId: true },
      });
      if (!record) throw new AppError('Daily care note not found.', 404, 'NOT_FOUND');
      return { serviceUserId: record.serviceUserId, staffProfileId: null };
    },
  },
  SUPERVISION: {
    viewPerms: ['staff_records:manage'],
    writePerms: ['staff_records:manage'],
    async loadParent(entityId, prisma) {
      const record = await prisma.staffSupervision.findUnique({
        where: { id: entityId },
        select: {
          id: true,
          staffProfileId: true,
          staffProfile: { select: { userId: true } },
        },
      });
      if (!record) throw new AppError('Supervision record not found.', 404, 'NOT_FOUND');
      return {
        serviceUserId: null,
        staffProfileId: record.staffProfileId,
        ownerUserId: record.staffProfile?.userId || null,
      };
    },
    canCustomView(actor, parent) {
      return Boolean(parent?.ownerUserId && actor?.id && parent.ownerUserId === actor.id);
    },
  },
  // Photos on audit questions. Same rule as answering: the auditor or an audit manager,
  // and nothing changes once the audit is signed off.
  AUDIT_ANSWER: {
    viewPerms: ['audits:view'],
    writePerms: ['audits:view'],
    async loadParent(entityId, prisma) {
      const record = await prisma.auditAnswer.findUnique({
        where: { id: entityId },
        select: { id: true, audit: { select: { auditorId: true, signedOffAt: true } } },
      });
      if (!record) throw new AppError('Audit question not found.', 404, 'NOT_FOUND');
      return { serviceUserId: null, staffProfileId: null, audit: record.audit };
    },
    assertCanWrite(actor, parent) {
      if (parent.audit.signedOffAt) {
        throw new AppError('Signed-off audits are read-only and cannot be edited.', 409, 'AUDIT_SIGNED_OFF');
      }
      if (parent.audit.auditorId !== actor.id && !actor.permissions?.includes('audits:manage')) {
        throw new AppError('Only the assigned auditor or an audit manager can conduct this audit.', 403, 'FORBIDDEN');
      }
    },
  },
  KEY_WORKER_REPORT: {
    viewPerms: ['daily_care_notes:view', 'care_plans:view'],
    writePerms: ['daily_care_notes:create', 'care_plans:edit'],
    async loadParent(entityId, prisma) {
      const record = await prisma.keyWorkerReport.findUnique({
        where: { id: entityId },
        select: { id: true, serviceUserId: true },
      });
      if (!record) throw new AppError('Key worker report not found.', 404, 'NOT_FOUND');
      return { serviceUserId: record.serviceUserId, staffProfileId: null };
    },
  },
};

function assertHasAnyPermission(actor, requiredPerms) {
  const userPerms = new Set(actor?.permissions || []);
  const allowed = requiredPerms.some((p) => userPerms.has(p));
  if (!allowed) {
    throw new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN');
  }
}

export function validateFileTypeAndMagicBytes(file) {
  if (!file || !file.buffer || file.buffer.length === 0) {
    throw new AppError('A non-empty file is required.', 400, 'FILE_REQUIRED');
  }

  const rule = FILE_SIGNATURES[file.mimetype];
  if (!rule) {
    throw new AppError(
      'Unsupported file type. Allowed types: JPG, PNG, WEBP, PDF, and DOCX.',
      400,
      'INVALID_FILE_TYPE'
    );
  }

  if (!rule.matches(file.buffer)) {
    throw new AppError(
      `File contents do not match declared ${rule.label} type.`,
      400,
      'INVALID_FILE_SIGNATURE'
    );
  }

  return rule.resourceType;
}

export const FILE_EXTENSIONS = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
};

export function buildFolderPath(entityType, serviceUserId, staffProfileId) {
  const root = env.CLOUDINARY_FOLDER_ROOT || 'beaumont-connect';
  const stage = env.NODE_ENV || 'development';
  const typeSegment = entityType.toLowerCase();

  if (serviceUserId) {
    return `${root}/${stage}/service-users/${serviceUserId}/${typeSegment}`;
  }
  if (staffProfileId) {
    return `${root}/${stage}/staff/${staffProfileId}/${typeSegment}`;
  }
  return `${root}/${stage}/general/${typeSegment}`;
}

function serializeAttachment(row) {
  return {
    id: row.id,
    entityType: row.entityType,
    entityId: row.entityId,
    serviceUserId: row.serviceUserId,
    staffProfileId: row.staffProfileId,
    category: row.category,
    title: row.title,
    description: row.description,
    originalFilename: row.originalFilename,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    checksumSha256: row.checksumSha256,
    storageProvider: row.storageProvider,
    resourceType: row.resourceType,
    uploadedById: row.uploadedById,
    uploadedBy: row.uploadedBy || undefined,
    createdAt: row.createdAt,
  };
}

export function resolveStorage(customStorage) {
  if (customStorage) {
    return customStorage;
  }
  if (!isStorageConfigured()) {
    throw new AppError('File storage is not configured.', 503, 'STORAGE_NOT_CONFIGURED');
  }
  return cloudinaryStorage;
}

export async function uploadBufferToStorage(file, folder, customStorage) {
  const storage = resolveStorage(customStorage);
  const resourceType = validateFileTypeAndMagicBytes(file);
  const checksumSha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');
  const extension = FILE_EXTENSIONS[file.mimetype];
  const publicId =
    resourceType === 'raw' ? `${crypto.randomUUID()}.${extension}` : crypto.randomUUID();

  let uploaded;
  try {
    uploaded = await storage.upload(file.buffer, {
      folder,
      publicId,
      resourceType,
    });
  } catch (err) {
    // Cloudinary rejects damaged files (e.g. "Invalid PDF file"): that is a user error, not a 500.
    if (/invalid|corrupt|unsupported/i.test(err?.message || '')) {
      throw new AppError(
        'The file could not be read. Please check it opens correctly and try again.',
        400,
        'INVALID_FILE'
      );
    }
    throw new AppError('File storage is unavailable. Please try again later.', 502, 'STORAGE_UPLOAD_FAILED');
  }

  return {
    checksumSha256,
    storageKey: uploaded.storageKey,
    resourceType: uploaded.resourceType || resourceType,
    sizeBytes: file.size ?? file.buffer.length,
    originalFilename: file.originalname || 'upload',
    mimeType: file.mimetype,
  };
}

export async function uploadAttachment(body, file, actor, prisma, customStorage) {
  const config = ENTITY_CONFIG[body.entityType];
  if (!config) {
    throw new AppError('Unsupported entity type.', 400, 'INVALID_ENTITY_TYPE');
  }

  assertHasAnyPermission(actor, config.writePerms);
  const parent = await config.loadParent(body.entityId, prisma);
  config.assertCanWrite?.(actor, parent);
  const { serviceUserId, staffProfileId } = parent;

  if (serviceUserId) {
    await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);
  }

  const folder = buildFolderPath(body.entityType, serviceUserId, staffProfileId);
  const uploaded = await uploadBufferToStorage(file, folder, customStorage);

  const created = await prisma.attachment.create({
    data: {
      entityType: body.entityType,
      entityId: body.entityId,
      serviceUserId,
      staffProfileId,
      category: body.category,
      title: body.title,
      description: body.description,
      originalFilename: uploaded.originalFilename,
      mimeType: uploaded.mimeType,
      sizeBytes: uploaded.sizeBytes,
      checksumSha256: uploaded.checksumSha256,
      storageProvider: 'CLOUDINARY',
      storageKey: uploaded.storageKey,
      resourceType: uploaded.resourceType,
      uploadedById: actor.id,
    },
    include: {
      uploadedBy: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  });

  return serializeAttachment(created);
}

// Service user profile documents are viewable by anyone with service_users:view,
// including care workers who are not assigned to that service user (client feedback 3.1).
const PROFILE_VIEW_ENTITY_TYPES = new Set(['SERVICE_USER', 'DIAGNOSIS']);

export async function getProfilePhotosBatch(query, actor, prisma, customStorage) {
  const config = ENTITY_CONFIG[query.entityType];
  if (!config) {
    throw new AppError('Unsupported entity type.', 400, 'INVALID_ENTITY_TYPE');
  }

  assertHasAnyPermission(actor, config.viewPerms);

  const targetIds = query.ids;

  if (targetIds.length === 0) {
    return {};
  }

  const rows = await prisma.attachment.findMany({
    where: {
      entityType: query.entityType,
      entityId: { in: targetIds },
      category: 'PROFILE_PHOTO',
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    distinct: ['entityId'],
    select: {
      entityId: true,
      storageKey: true,
      resourceType: true,
      mimeType: true,
    },
  });

  if (rows.length === 0) {
    return {};
  }

  const storage = resolveStorage(customStorage);
  const entries = await Promise.all(
    rows.map(async (row) => {
      const format = row.resourceType === 'raw' ? '' : FILE_EXTENSIONS[row.mimeType] || '';
      const signed = await storage.signedUrl(row.storageKey, row.resourceType, 300, format);
      return [row.entityId, signed];
    })
  );

  return Object.fromEntries(entries);
}

export async function listAttachments(query, actor, prisma) {
  const config = ENTITY_CONFIG[query.entityType];
  if (!config) {
    throw new AppError('Unsupported entity type.', 400, 'INVALID_ENTITY_TYPE');
  }

  const parent = await config.loadParent(query.entityId, prisma);
  if (!config.canCustomView?.(actor, parent)) {
    assertHasAnyPermission(actor, config.viewPerms);
  }
  const { serviceUserId } = parent;

  if (serviceUserId && !PROFILE_VIEW_ENTITY_TYPES.has(query.entityType)) {
    await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);
  }

  const rows = await prisma.attachment.findMany({
    where: {
      entityType: query.entityType,
      entityId: query.entityId,
      deletedAt: null,
    },
    orderBy: { createdAt: 'desc' },
    include: {
      uploadedBy: {
        select: { id: true, firstName: true, lastName: true, email: true },
      },
    },
  });

  return rows.map(serializeAttachment);
}

export async function getAttachmentSignedUrl(attachmentId, actor, prisma, customStorage) {
  const row = await prisma.attachment.findFirst({
    where: { id: attachmentId, deletedAt: null },
  });

  if (!row) {
    throw new AppError('Attachment not found.', 404, 'NOT_FOUND');
  }

  const config = ENTITY_CONFIG[row.entityType];
  const parent = config.canCustomView ? await config.loadParent(row.entityId, prisma) : null;
  if (!config.canCustomView?.(actor, parent)) {
    assertHasAnyPermission(actor, config.viewPerms);
  }

  if (row.serviceUserId && !PROFILE_VIEW_ENTITY_TYPES.has(row.entityType)) {
    await assertAssignedServiceUserAccess(row.serviceUserId, actor, prisma);
  }

  const storage = resolveStorage(customStorage);
  const format = row.resourceType === 'raw' ? '' : FILE_EXTENSIONS[row.mimeType] || '';
  return storage.signedUrl(row.storageKey, row.resourceType, 300, format);
}

async function destroyStoredFile(row, customStorage) {
  let storage = customStorage;
  if (!storage) {
    if (!isStorageConfigured()) return;
    storage = cloudinaryStorage;
  }
  if (typeof storage.destroy !== 'function') return;
  try {
    await storage.destroy(row.storageKey, row.resourceType);
  } catch (err) {
    // The database row goes either way; a leftover file in storage must not block the delete.
    console.error(`Could not delete stored file ${row.storageKey}:`, err?.message || err);
  }
}

// For deleting a parent record: find its attachments, delete the rows in the same
// transaction as the parent (see attachmentDeleteOp), then remove the stored files.
export async function findAttachmentsForEntities(targets, prisma) {
  const or = targets
    .filter((t) => t.entityId)
    .map((t) => ({ entityType: t.entityType, entityId: t.entityId }));
  if (or.length === 0) return [];
  return prisma.attachment.findMany({
    where: { OR: or },
    select: { id: true, storageKey: true, resourceType: true },
  });
}

export function attachmentDeleteOp(rows, prisma) {
  return prisma.attachment.deleteMany({ where: { id: { in: rows.map((r) => r.id) } } });
}

export async function destroyStoredFiles(rows, customStorage) {
  await Promise.all(rows.map((row) => destroyStoredFile(row, customStorage)));
}

export async function softDeleteAttachment(attachmentId, actor, prisma, customStorage) {
  const row = await prisma.attachment.findFirst({
    where: { id: attachmentId, deletedAt: null },
  });

  if (!row) {
    throw new AppError('Attachment not found.', 404, 'NOT_FOUND');
  }

  const config = ENTITY_CONFIG[row.entityType];
  assertHasAnyPermission(actor, config.writePerms);
  if (config.assertCanWrite) {
    config.assertCanWrite(actor, await config.loadParent(row.entityId, prisma));
  }

  if (row.serviceUserId) {
    await assertAssignedServiceUserAccess(row.serviceUserId, actor, prisma);
  }

  await prisma.attachment.delete({ where: { id: row.id } });
  await destroyStoredFile(row, customStorage);

  return {
    id: row.id,
    deletedAt: new Date(),
    deletedById: actor.id,
  };
}
