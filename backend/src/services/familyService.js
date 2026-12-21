import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { getPrismaClient } from '../config/prisma.js';

const prisma = getPrismaClient();
import { AppError } from '../utils/AppError.js';
import {
  assertAssignedServiceUserAccess,
  getAssignedServiceUserFilter,
} from '../utils/assignmentAccess.js';
import { FILE_EXTENSIONS, resolveStorage, uploadBufferToStorage } from './attachmentService.js';
import {
  signFamilyAccessToken,
  signFamilyRefreshToken,
  verifyFamilyRefreshToken,
} from '../middleware/familyAuth.js';

function hashToken(raw) {
  return crypto.createHash('sha256').update(String(raw)).digest('hex');
}

function generateRawToken() {
  return crypto.randomBytes(32).toString('hex');
}

async function logFamilyAudit(tx, { serviceUserId, familyAccountId, actorType, actorUserId, action, entityType, entityId, metadata }) {
  await tx.familyAuditLog.create({
    data: {
      serviceUserId: serviceUserId || null,
      familyAccountId: familyAccountId || null,
      actorType,
      actorUserId: actorUserId || null,
      action,
      entityType,
      entityId: entityId || null,
      metadata: metadata || undefined,
    },
  });
}

async function notifyPermittedFamilyLinks(tx, { serviceUserId, moduleKey, title, message, targetPath }) {
  const links = await tx.serviceUserFamilyLink.findMany({
    where: {
      serviceUserId,
      status: 'ACTIVE',
      consentRecords: { some: { isCurrent: true, consentStatus: 'GRANTED' } },
      modulePermissions: { some: { module: moduleKey, canView: true } },
    },
    select: { id: true, familyAccountId: true },
  });

  if (!links.length) return;
  await tx.familyNotification.createMany({
    data: links.map((l) => ({
      familyAccountId: l.familyAccountId,
      linkId: l.id,
      serviceUserId,
      module: moduleKey,
      title,
      message,
      targetPath,
    })),
  });
}

// ============================================================================
// FAMILY AUTH & PROFILE
// ============================================================================

export async function acceptFamilyInvite({ token, password, userAgent, ipAddress }) {
  const tokenHash = hashToken(token);
  const invite = await prisma.familyInvitation.findUnique({
    where: { tokenHash },
    include: { link: { include: { familyAccount: true } } },
  });

  if (!invite || invite.revokedAt || invite.acceptedAt || invite.expiresAt < new Date()) {
    throw new AppError('Invitation token is invalid or expired.', 400, 'INVALID_INVITE');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const familyId = crypto.randomUUID();

  const { account, rawRefreshToken } = await prisma.$transaction(async (tx) => {
    const now = new Date();
    await tx.familyInvitation.update({ where: { id: invite.id }, data: { acceptedAt: now } });
    await tx.serviceUserFamilyLink.update({ where: { id: invite.linkId }, data: { status: 'ACTIVE' } });

    const acc = await tx.familyAccount.update({
      where: { id: invite.link.familyAccountId },
      data: { passwordHash, status: 'ACTIVE', emailVerifiedAt: now, lastLoginAt: now },
    });

    const rawRefresh = signFamilyRefreshToken(acc, familyId);
    await tx.familyRefreshToken.create({
      data: {
        tokenHash: hashToken(rawRefresh),
        familyId,
        familyAccountId: acc.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        userAgent,
        ipAddress,
      },
    });

    await logFamilyAudit(tx, {
      serviceUserId: invite.link.serviceUserId,
      familyAccountId: acc.id,
      actorType: 'FAMILY',
      action: 'INVITE_ACCEPTED',
      entityType: 'FamilyInvitation',
      entityId: invite.id,
    });

    return { account: acc, rawRefreshToken: rawRefresh };
  });

  const accessToken = signFamilyAccessToken(account);
  const me = await getFamilyMe(account.id);
  return { accessToken, refreshToken: rawRefreshToken, familyAccount: me };
}

export async function loginFamily({ email, password, userAgent, ipAddress }) {
  const account = await prisma.familyAccount.findUnique({ where: { email: email.trim().toLowerCase() } });
  if (!account || !account.passwordHash) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }
  if (account.status !== 'ACTIVE') {
    throw new AppError('Your family portal account is not active.', 403, 'ACCOUNT_DISABLED');
  }

  const ok = await bcrypt.compare(password, account.passwordHash);
  if (!ok) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const familyId = crypto.randomUUID();
  const rawRefresh = signFamilyRefreshToken(account, familyId);

  await prisma.$transaction(async (tx) => {
    await tx.familyAccount.update({ where: { id: account.id }, data: { lastLoginAt: new Date() } });
    await tx.familyRefreshToken.create({
      data: {
        tokenHash: hashToken(rawRefresh),
        familyId,
        familyAccountId: account.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        userAgent,
        ipAddress,
      },
    });
  });

  const accessToken = signFamilyAccessToken(account);
  const me = await getFamilyMe(account.id);
  return { accessToken, refreshToken: rawRefresh, familyAccount: me };
}

const DEMO_FAMILY_EMAIL = 'family.demo@beaumontridge.local';
const ALL_FAMILY_MODULES = [
  'CARE_UPDATES',
  'APPOINTMENTS',
  'CARE_PLANS',
  'ACTIVITIES',
  'MESSAGES',
  'DOCUMENTS',
  'FEEDBACK',
  'CONCERNS',
  'NOTIFICATIONS',
];

const DEMO_RESIDENT_REF = 'SU-DEMO-FAMILY-001';

export async function loginFamilyDemo({ userAgent, ipAddress }) {
  if (!env.DEMO_LOGIN_ENABLED) {
    throw new AppError('Family demo login is not enabled on this server.', 503, 'DEMO_NOT_CONFIGURED');
  }
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  let account = await prisma.familyAccount.findUnique({ where: { email: DEMO_FAMILY_EMAIL } });
  if (!account) {
    account = await prisma.familyAccount.create({
      data: {
        email: DEMO_FAMILY_EMAIL,
        firstName: 'Demo',
        lastName: 'Family Member',
        preferredContactMethod: 'PORTAL',
        status: 'ACTIVE',
        emailVerifiedAt: new Date(),
      },
    });
  }

  if (account.status !== 'ACTIVE') {
    throw new AppError('This demo family account is currently disabled.', 403, 'ACCOUNT_DISABLED');
  }

  const sampleStaff = await prisma.user.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'asc' },
    select: { id: true },
  });

  if (sampleStaff) {
    let demoServiceUser = await prisma.serviceUser.findUnique({
      where: { referenceCode: DEMO_RESIDENT_REF },
      select: { id: true },
    });
    if (!demoServiceUser) {
      demoServiceUser = await prisma.serviceUser.create({
        data: {
          referenceCode: DEMO_RESIDENT_REF,
          firstName: 'Demo Resident',
          lastName: '(Sample)',
          preferredName: 'Demo Resident',
          dateOfBirth: new Date('1950-01-01T00:00:00.000Z'),
          addressLine1: '10 Demo Lane',
          city: 'Beaumont',
          postcode: 'SW1A 1AA',
          emergencyContactName: 'Demo Family Member',
          emergencyContactPhone: '07700900000',
          emergencyContactRel: 'Next of Kin',
          status: 'ACTIVE',
          createdById: sampleStaff.id,
        },
        select: { id: true },
      });
    }

    const existingDemoLink = await prisma.serviceUserFamilyLink.findUnique({
      where: {
        serviceUserId_familyAccountId: {
          serviceUserId: demoServiceUser.id,
          familyAccountId: account.id,
        },
      },
    });

    await prisma.$transaction(async (tx) => {
      const staleLinks = await tx.serviceUserFamilyLink.findMany({
        where: {
          familyAccountId: account.id,
          serviceUserId: { not: demoServiceUser.id },
          status: { not: 'REVOKED' },
        },
        select: { id: true, serviceUserId: true },
      });

      if (staleLinks.length > 0) {
        const staleLinkIds = staleLinks.map((l) => l.id);
        await tx.serviceUserFamilyLink.updateMany({
          where: { id: { in: staleLinkIds } },
          data: {
            status: 'REVOKED',
            revokedAt: new Date(),
            revocationReason: 'Demo family account restricted to synthetic demo resident only.',
          },
        });
        await tx.familyConsentRecord.updateMany({
          where: { linkId: { in: staleLinkIds }, isCurrent: true },
          data: { isCurrent: false },
        });
        await logFamilyAudit(tx, {
          familyAccountId: account.id,
          actorType: 'SYSTEM',
          action: 'DEMO_NON_SYNTHETIC_LINKS_REVOKED',
          entityType: 'FamilyAccount',
          entityId: account.id,
          metadata: { revokedLinkIds: staleLinkIds },
        });
      }

      if (!existingDemoLink) {
        const link = await tx.serviceUserFamilyLink.create({
          data: {
            serviceUserId: demoServiceUser.id,
            familyAccountId: account.id,
            relationshipType: 'NEXT_OF_KIN',
            isPrimaryNextOfKin: true,
            status: 'ACTIVE',
            notes: 'Demo Family Portal link (synthetic resident only)',
            createdById: sampleStaff.id,
          },
        });
        await tx.familyConsentRecord.create({
          data: {
            linkId: link.id,
            consentStatus: 'GRANTED',
            capacityStatus: 'HAS_CAPACITY',
            legalAuthorityType: 'SERVICE_USER_CONSENT',
            evidenceNotes: 'Demo environment consent',
            verifiedById: sampleStaff.id,
            verifiedAt: new Date(),
            recordedById: sampleStaff.id,
            isCurrent: true,
          },
        });
        await tx.serviceUserFamilyPermission.createMany({
          data: ALL_FAMILY_MODULES.map((module) => ({
            linkId: link.id,
            module,
            canView: true,
            canInteract: true,
            updatedById: sampleStaff.id,
          })),
        });
      }
    });
  }

  const familyId = crypto.randomUUID();
  const rawRefresh = signFamilyRefreshToken(account, familyId);

  await prisma.$transaction(async (tx) => {
    await tx.familyAccount.update({ where: { id: account.id }, data: { lastLoginAt: new Date() } });
    await tx.familyRefreshToken.create({
      data: {
        tokenHash: hashToken(rawRefresh),
        familyId,
        familyAccountId: account.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        userAgent,
        ipAddress,
      },
    });
  });

  const accessToken = signFamilyAccessToken(account);
  const me = await getFamilyMe(account.id);
  return { accessToken, refreshToken: rawRefresh, familyAccount: me };
}

export async function refreshFamilySession({ rawRefreshToken, userAgent, ipAddress }) {
  if (!rawRefreshToken) throw new AppError('Refresh token missing.', 401, 'REFRESH_TOKEN_MISSING');
  let decoded;
  try {
    decoded = verifyFamilyRefreshToken(rawRefreshToken);
  } catch {
    throw new AppError('Invalid or expired refresh token.', 401, 'INVALID_REFRESH_TOKEN');
  }

  const incomingHash = hashToken(rawRefreshToken);
  const existing = await prisma.familyRefreshToken.findUnique({
    where: { tokenHash: incomingHash },
    include: { familyAccount: true },
  });

  if (!existing || existing.revokedAt || existing.expiresAt < new Date() || existing.familyAccount.status !== 'ACTIVE') {
    if (existing) {
      await prisma.familyRefreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    throw new AppError('Family session expired. Please sign in again.', 401, 'REFRESH_TOKEN_REUSED');
  }

  const nextRefresh = signFamilyRefreshToken(existing.familyAccount, existing.familyId);
  const nextHash = hashToken(nextRefresh);

  await prisma.$transaction(async (tx) => {
    const res = await tx.familyRefreshToken.updateMany({
      where: { id: existing.id, revokedAt: null },
      data: { revokedAt: new Date(), replacedByTokenHash: nextHash },
    });
    if (res.count === 0) {
      await tx.familyRefreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new AppError('Refresh token reuse detected.', 401, 'REFRESH_TOKEN_REUSED');
    }
    await tx.familyRefreshToken.create({
      data: {
        tokenHash: nextHash,
        familyId: existing.familyId,
        familyAccountId: existing.familyAccountId,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        userAgent,
        ipAddress,
      },
    });
  });

  const accessToken = signFamilyAccessToken(existing.familyAccount);
  const me = await getFamilyMe(existing.familyAccountId);
  return { accessToken, refreshToken: nextRefresh, familyAccount: me };
}

export async function logoutFamily(rawRefreshToken) {
  if (!rawRefreshToken) return;
  await prisma.familyRefreshToken.updateMany({
    where: { tokenHash: hashToken(rawRefreshToken), revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function getFamilyMe(familyAccountId) {
  const account = await prisma.familyAccount.findUnique({
    where: { id: familyAccountId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      phone: true,
      addressLine1: true,
      city: true,
      postcode: true,
      preferredContactMethod: true,
      status: true,
      serviceUserLinks: {
        where: { status: 'ACTIVE' },
        select: {
          id: true,
          relationshipType: true,
          isPrimaryNextOfKin: true,
          serviceUser: { select: { id: true, firstName: true, lastName: true, preferredName: true, referenceCode: true } },
          consentRecords: { where: { isCurrent: true }, take: 1, select: { consentStatus: true, capacityStatus: true, legalAuthorityType: true, verifiedAt: true } },
          modulePermissions: { select: { module: true, canView: true, canInteract: true } },
        },
      },
    },
  });
  return account;
}

export async function updateFamilyProfile(familyAccountId, data) {
  const changedFields = Object.keys(data || {});
  return prisma.$transaction(async (tx) => {
    const updated = await tx.familyAccount.update({
      where: { id: familyAccountId },
      data,
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        addressLine1: true,
        city: true,
        postcode: true,
        preferredContactMethod: true,
      },
    });
    if (changedFields.length > 0) {
      // Lets staff see in Family Hub that the family member changed their own contact details.
      await logFamilyAudit(tx, {
        familyAccountId,
        actorType: 'FAMILY',
        action: 'FAMILY_CONTACT_UPDATED',
        entityType: 'FamilyAccount',
        entityId: familyAccountId,
        metadata: { fields: changedFields },
      });
    }
    return updated;
  });
}

// ============================================================================
// FAMILY PORTAL DATA (STRICT CONSENT & PERMISSION GATED)
// ============================================================================

export async function getFamilyDashboard(familyAccountId) {
  const me = await getFamilyMe(familyAccountId);
  const activeGrantedLinks = (me?.serviceUserLinks || []).filter(
    (l) => l.consentRecords[0]?.consentStatus === 'GRANTED'
  );

  const notifications = await listFamilyNotifications(familyAccountId);
  const now = new Date();

  const summaryByServiceUser = {};
  await Promise.all(
    activeGrantedLinks.map(async (link) => {
      const suId = link.serviceUser.id;
      const canView = (mod) => Boolean(link.modulePermissions?.find((m) => m.module === mod)?.canView);

      const feedbackTypes = [];
      if (canView('FEEDBACK')) feedbackTypes.push('COMPLIMENT', 'SUGGESTION');
      if (canView('CONCERNS')) feedbackTypes.push('QUESTION', 'CONCERN');

      const [
        latestCareUpdate,
        upcomingAppointmentsCount,
        nextAppointment,
        recentActivitiesCount,
        latestActivity,
        conversationsCount,
        sharedDocumentsCount,
        pendingResponsesCount,
      ] = await Promise.all([
        canView('CARE_UPDATES')
          ? prisma.familyCareUpdate.findFirst({
              where: { serviceUserId: suId, status: 'PUBLISHED' },
              orderBy: { publishedAt: 'desc' },
              select: { id: true, title: true, summaryText: true, category: true, wellbeingMood: true, publishedAt: true },
            })
          : null,
        canView('APPOINTMENTS')
          ? prisma.serviceUserAppointment.count({
              where: { serviceUserId: suId, shareWithFamily: true, startsAt: { gte: now }, status: { not: 'CANCELLED' } },
            })
          : null,
        canView('APPOINTMENTS')
          ? prisma.serviceUserAppointment.findFirst({
              where: { serviceUserId: suId, shareWithFamily: true, startsAt: { gte: now }, status: { not: 'CANCELLED' } },
              orderBy: { startsAt: 'asc' },
              select: { id: true, title: true, startsAt: true, location: true },
            })
          : null,
        canView('ACTIVITIES')
          ? prisma.serviceUserActivity.count({
              where: { serviceUserId: suId, visibility: 'AUTHORISED_FAMILY' },
            })
          : null,
        canView('ACTIVITIES')
          ? prisma.serviceUserActivity.findFirst({
              where: { serviceUserId: suId, visibility: 'AUTHORISED_FAMILY' },
              orderBy: { occurredAt: 'desc' },
              select: { id: true, title: true, occurredAt: true },
            })
          : null,
        canView('MESSAGES')
          ? prisma.familyConversation.count({
              where: { linkId: link.id, serviceUserId: suId, isClosed: false },
            })
          : null,
        canView('DOCUMENTS')
          ? prisma.familySharedDocument.count({
              where: { serviceUserId: suId, status: 'PUBLISHED' },
            })
          : null,
        feedbackTypes.length > 0
          ? prisma.familyFeedbackItem.count({
              where: {
                linkId: link.id,
                serviceUserId: suId,
                type: { in: feedbackTypes },
                status: { in: ['OPEN', 'IN_REVIEW'] },
              },
            })
          : null,
      ]);

      summaryByServiceUser[suId] = {
        latestCareUpdate,
        upcomingAppointmentsCount,
        nextAppointment,
        recentActivitiesCount,
        latestActivity,
        conversationsCount,
        sharedDocumentsCount,
        pendingResponsesCount,
      };
    })
  );

  return {
    familyAccount: me,
    authorisedServiceUsers: activeGrantedLinks,
    unreadNotifications: notifications.filter((n) => !n.readAt).length,
    summaryByServiceUser,
  };
}

export async function listFamilyNotifications(familyAccountId) {
  const items = await prisma.familyNotification.findMany({
    where: {
      familyAccountId,
      OR: [
        { linkId: null },
        {
          link: {
            status: 'ACTIVE',
            consentRecords: { some: { isCurrent: true, consentStatus: 'GRANTED' } },
          },
        },
      ],
    },
    include: {
      link: { select: { modulePermissions: { select: { module: true, canView: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 30,
  });

  return items.filter((n) => {
    if (!n.linkId) return true;
    const perm = n.link?.modulePermissions?.find((p) => p.module === n.module);
    return Boolean(perm?.canView);
  });
}

export async function markNotificationRead(familyAccountId, notificationId) {
  const allowed = await listFamilyNotifications(familyAccountId);
  if (!allowed.some((n) => n.id === notificationId)) {
    throw new AppError('Notification not found or access revoked.', 404, 'RECORD_NOT_FOUND');
  }
  return prisma.familyNotification.update({
    where: { id: notificationId },
    data: { readAt: new Date() },
  });
}

export async function listPublishedCareUpdates(serviceUserId) {
  return prisma.familyCareUpdate.findMany({
    where: { serviceUserId, status: 'PUBLISHED' },
    select: {
      id: true,
      title: true,
      summaryText: true,
      wellbeingMood: true,
      category: true,
      publishedAt: true,
      publishedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { publishedAt: 'desc' },
    take: 30,
  });
}

export async function listApprovedCarePlanShares(serviceUserId) {
  return prisma.familyCarePlanShare.findMany({
    where: { serviceUserId, status: 'PUBLISHED' },
    select: {
      id: true,
      title: true,
      approvedSummary: true,
      goalsSummary: true,
      sourceVersion: true,
      publishedAt: true,
      approvedBy: { select: { firstName: true, lastName: true } },
    },
    orderBy: { publishedAt: 'desc' },
    take: 20,
  });
}

export async function listFamilyAppointments(serviceUserId) {
  return prisma.serviceUserAppointment.findMany({
    where: { serviceUserId, shareWithFamily: true },
    select: {
      id: true,
      title: true,
      appointmentType: true,
      location: true,
      startsAt: true,
      endsAt: true,
      status: true,
      familyVisibleNote: true,
    },
    orderBy: { startsAt: 'asc' },
    take: 30,
  });
}

export async function listFamilyActivities(serviceUserId) {
  return prisma.serviceUserActivity.findMany({
    where: { serviceUserId, visibility: 'AUTHORISED_FAMILY' },
    select: {
      id: true,
      title: true,
      category: true,
      description: true,
      engagementLevel: true,
      occurredAt: true,
    },
    orderBy: { occurredAt: 'desc' },
    take: 30,
  });
}

export async function listFamilyDocuments(serviceUserId) {
  return prisma.familySharedDocument.findMany({
    where: { serviceUserId, status: 'PUBLISHED' },
    select: {
      id: true,
      title: true,
      category: true,
      description: true,
      originalFilename: true,
      mimeType: true,
      sizeBytes: true,
      publishedAt: true,
    },
    orderBy: { publishedAt: 'desc' },
    take: 30,
  });
}

function getFamilyDocResourceType(mimeType) {
  return mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ? 'raw'
    : 'image';
}

const FAMILY_DOC_SAFE_SELECT = {
  id: true,
  serviceUserId: true,
  title: true,
  category: true,
  description: true,
  originalFilename: true,
  mimeType: true,
  sizeBytes: true,
  checksumSha256: true,
  storageProvider: true,
  status: true,
  uploadedById: true,
  publishedAt: true,
  withdrawnAt: true,
  createdAt: true,
};

export async function staffUploadFamilyDocument({ serviceUserId, body, file, actor, customStorage }) {
  await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);

  const su = await prisma.serviceUser.findUnique({
    where: { id: serviceUserId },
    select: { id: true },
  });
  if (!su) {
    throw new AppError('Service user not found.', 404, 'NOT_FOUND');
  }

  const root = env.CLOUDINARY_FOLDER_ROOT || 'beaumont-connect';
  const stage = env.NODE_ENV || 'development';
  const folder = `${root}/${stage}/service-users/${serviceUserId}/family-documents`;
  const uploaded = await uploadBufferToStorage(file, folder, customStorage);

  return prisma.familySharedDocument.create({
    data: {
      serviceUserId,
      title: body.title,
      category: body.category || 'GENERAL',
      description: body.description ?? null,
      originalFilename: uploaded.originalFilename,
      mimeType: uploaded.mimeType,
      sizeBytes: uploaded.sizeBytes,
      storageProvider: 'CLOUDINARY',
      storageKey: uploaded.storageKey,
      checksumSha256: uploaded.checksumSha256,
      status: 'DRAFT',
      uploadedById: actor.id,
    },
    select: FAMILY_DOC_SAFE_SELECT,
  });
}

export async function staffListFamilyDocuments(serviceUserId, actor) {
  await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);
  return prisma.familySharedDocument.findMany({
    where: { serviceUserId },
    select: FAMILY_DOC_SAFE_SELECT,
    orderBy: { createdAt: 'desc' },
  });
}

export async function staffPublishFamilyDocument(id, actor) {
  const doc = await prisma.familySharedDocument.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, status: true },
  });
  if (!doc) {
    throw new AppError('Document not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(doc.serviceUserId, actor, prisma);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.familySharedDocument.update({
      where: { id },
      data: {
        status: 'PUBLISHED',
        publishedAt: new Date(),
      },
      select: FAMILY_DOC_SAFE_SELECT,
    });
    await logFamilyAudit(tx, {
      serviceUserId: doc.serviceUserId,
      actorType: 'STAFF',
      actorUserId: actor.id,
      action: 'FAMILY_DOCUMENT_PUBLISHED',
      entityType: 'FamilySharedDocument',
      entityId: doc.id,
    });
    return updated;
  });
}

export async function staffWithdrawFamilyDocument(id, actor) {
  const doc = await prisma.familySharedDocument.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, status: true },
  });
  if (!doc) {
    throw new AppError('Document not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(doc.serviceUserId, actor, prisma);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.familySharedDocument.update({
      where: { id },
      data: {
        status: 'WITHDRAWN',
        withdrawnAt: new Date(),
        withdrawnById: actor.id,
      },
      select: FAMILY_DOC_SAFE_SELECT,
    });
    await logFamilyAudit(tx, {
      serviceUserId: doc.serviceUserId,
      actorType: 'STAFF',
      actorUserId: actor.id,
      action: 'FAMILY_DOCUMENT_WITHDRAWN',
      entityType: 'FamilySharedDocument',
      entityId: doc.id,
    });
    return updated;
  });
}

export async function staffGetFamilyDocumentUrl(id, actor, customStorage) {
  const doc = await prisma.familySharedDocument.findUnique({
    where: { id },
    select: { id: true, serviceUserId: true, storageKey: true, mimeType: true },
  });
  if (!doc) {
    throw new AppError('Document not found.', 404, 'NOT_FOUND');
  }
  await assertAssignedServiceUserAccess(doc.serviceUserId, actor, prisma);

  const storage = resolveStorage(customStorage);
  const resourceType = getFamilyDocResourceType(doc.mimeType);
  const format = resourceType === 'raw' ? '' : FILE_EXTENSIONS[doc.mimeType] || '';
  return storage.signedUrl(doc.storageKey, resourceType, 300, format);
}

export async function familyGetDocumentUrl({ serviceUserId, docId, familyAccountId, customStorage }) {
  const doc = await prisma.familySharedDocument.findFirst({
    where: { id: docId, serviceUserId, status: 'PUBLISHED' },
    select: { id: true, serviceUserId: true, storageKey: true, mimeType: true },
  });
  if (!doc) {
    throw new AppError('Document not found.', 404, 'NOT_FOUND');
  }

  const storage = resolveStorage(customStorage);
  const resourceType = getFamilyDocResourceType(doc.mimeType);
  const format = resourceType === 'raw' ? '' : FILE_EXTENSIONS[doc.mimeType] || '';
  const signed = await storage.signedUrl(doc.storageKey, resourceType, 300, format);

  await logFamilyAudit(prisma, {
    serviceUserId,
    familyAccountId,
    actorType: 'FAMILY',
    action: 'FAMILY_DOCUMENT_OPENED',
    entityType: 'FamilySharedDocument',
    entityId: doc.id,
  });

  return signed;
}

export async function listFamilyConversations(linkId) {
  return prisma.familyConversation.findMany({
    where: { linkId },
    include: {
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { lastMessageAt: 'desc' },
  });
}

export async function createFamilyConversation({ serviceUserId, linkId, familyAccountId, subject, body }) {
  return prisma.$transaction(async (tx) => {
    const conv = await tx.familyConversation.create({
      data: { serviceUserId, linkId, subject: subject || 'Care Enquiry' },
    });
    const msg = await tx.familyMessage.create({
      data: { conversationId: conv.id, senderType: 'FAMILY', senderFamilyId: familyAccountId, body },
    });
    return { conversation: conv, message: msg };
  });
}

export async function listFamilyMessages({ convId, linkId, serviceUserId }) {
  const conv = await prisma.familyConversation.findUnique({ where: { id: convId } });
  if (!conv || conv.linkId !== linkId || conv.serviceUserId !== serviceUserId) {
    throw new AppError('Conversation not found.', 404, 'RECORD_NOT_FOUND');
  }
  await prisma.familyMessage.updateMany({
    where: { conversationId: convId, senderType: 'STAFF', readByFamilyAt: null },
    data: { readByFamilyAt: new Date() },
  });
  return prisma.familyMessage.findMany({
    where: { conversationId: convId },
    include: {
      senderFamily: { select: { firstName: true, lastName: true } },
      senderStaff: { select: { firstName: true, lastName: true } },
    },
    orderBy: { createdAt: 'asc' },
  });
}

export async function sendFamilyMessage({ convId, linkId, serviceUserId, familyAccountId, body }) {
  const conv = await prisma.familyConversation.findUnique({ where: { id: convId } });
  if (!conv || conv.linkId !== linkId || conv.serviceUserId !== serviceUserId) {
    throw new AppError('Conversation not found.', 404, 'RECORD_NOT_FOUND');
  }
  if (conv.isClosed) {
    throw new AppError('This conversation is closed.', 400, 'CONVERSATION_CLOSED');
  }
  return prisma.$transaction(async (tx) => {
    const msg = await tx.familyMessage.create({
      data: { conversationId: convId, senderType: 'FAMILY', senderFamilyId: familyAccountId, body },
    });
    await tx.familyConversation.update({ where: { id: convId }, data: { lastMessageAt: new Date() } });
    return msg;
  });
}

export async function listFamilyFeedback({ linkId, types }) {
  return prisma.familyFeedbackItem.findMany({
    where: { linkId, type: { in: types } },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createFamilyFeedback({ serviceUserId, linkId, familyAccountId, data }) {
  return prisma.$transaction(async (tx) => {
    const item = await tx.familyFeedbackItem.create({
      data: {
        serviceUserId,
        linkId,
        type: data.type,
        subject: data.subject,
        description: data.description,
      },
    });
    await logFamilyAudit(tx, {
      serviceUserId,
      familyAccountId,
      actorType: 'FAMILY',
      action: `SUBMITTED_${data.type}`,
      entityType: 'FamilyFeedbackItem',
      entityId: item.id,
    });
    return item;
  });
}

// ============================================================================
// STAFF-SIDE FAMILY GOVERNANCE
// ============================================================================

export async function staffListAllFamilyLinks(query, actor) {
  const page = Number(query?.page || 1);
  const limit = Number(query?.limit || 20);
  const skip = (page - 1) * limit;

  let serviceUserScope = {};
  if (query?.serviceUserId) {
    await assertAssignedServiceUserAccess(query.serviceUserId, actor, prisma);
    serviceUserScope = { serviceUserId: query.serviceUserId };
  } else {
    const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
    if (assignedIds !== null) {
      serviceUserScope = { serviceUserId: { in: assignedIds } };
    }
  }

  const search = query?.search?.trim();
  const where = {
    ...serviceUserScope,
    ...(query?.status ? { status: query.status } : {}),
    ...(search
      ? {
          OR: [
            { serviceUser: { firstName: { contains: search, mode: 'insensitive' } } },
            { serviceUser: { lastName: { contains: search, mode: 'insensitive' } } },
            { serviceUser: { referenceCode: { contains: search, mode: 'insensitive' } } },
            { familyAccount: { firstName: { contains: search, mode: 'insensitive' } } },
            { familyAccount: { lastName: { contains: search, mode: 'insensitive' } } },
            { familyAccount: { email: { contains: search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const [items, total] = await Promise.all([
    prisma.serviceUserFamilyLink.findMany({
      where,
      include: {
        serviceUser: { select: { id: true, firstName: true, lastName: true, referenceCode: true } },
        familyAccount: { select: FAMILY_CONTACT_SELECT },
        consentRecords: {
          where: { isCurrent: true },
          take: 1,
          select: { consentStatus: true, capacityStatus: true, legalAuthorityType: true, verifiedAt: true },
        },
        modulePermissions: { select: { module: true, canView: true, canInteract: true } },
        invitations: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: { expiresAt: true, acceptedAt: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
    prisma.serviceUserFamilyLink.count({ where }),
  ]);

  return {
    items: await attachContactUpdatedAt(items),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

const FAMILY_CONTACT_SELECT = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  addressLine1: true,
  city: true,
  postcode: true,
  preferredContactMethod: true,
  status: true,
};

// Adds familyAccount.contactUpdatedAt (last time the family member changed their own contact details).
async function attachContactUpdatedAt(links) {
  const accountIds = [...new Set(links.map((l) => l.familyAccount?.id).filter(Boolean))];
  if (accountIds.length === 0) return links;
  const logs = await prisma.familyAuditLog.findMany({
    where: { familyAccountId: { in: accountIds }, action: 'FAMILY_CONTACT_UPDATED' },
    orderBy: { createdAt: 'desc' },
    select: { familyAccountId: true, createdAt: true },
  });
  const latest = new Map();
  for (const log of logs) {
    if (!latest.has(log.familyAccountId)) latest.set(log.familyAccountId, log.createdAt);
  }
  return links.map((l) =>
    l.familyAccount
      ? { ...l, familyAccount: { ...l.familyAccount, contactUpdatedAt: latest.get(l.familyAccount.id) || null } }
      : l
  );
}

export async function staffListServiceUserFamilyLinks(serviceUserId, actor) {
  if (actor) {
    await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);
  }
  const links = await prisma.serviceUserFamilyLink.findMany({
    where: { serviceUserId },
    include: {
      familyAccount: { select: FAMILY_CONTACT_SELECT },
      consentRecords: {
        where: { isCurrent: true },
        take: 1,
        include: {
          recordedBy: { select: { id: true, firstName: true, lastName: true } },
          verifiedBy: { select: { id: true, firstName: true, lastName: true } },
        },
      },
      modulePermissions: true,
      invitations: { orderBy: { createdAt: 'desc' }, take: 1, select: { id: true, expiresAt: true, acceptedAt: true, createdAt: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  return attachContactUpdatedAt(links);
}

export async function staffCreateFamilyLink(serviceUserId, data, actor) {
  await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);
  const su = await prisma.serviceUser.findUnique({ where: { id: serviceUserId }, select: { id: true } });
  if (!su) throw new AppError('Service user not found.', 404, 'SERVICE_USER_NOT_FOUND');

  const rawInviteToken = generateRawToken();
  const inviteHash = hashToken(rawInviteToken);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

  const result = await prisma.$transaction(async (tx) => {
    let account = await tx.familyAccount.findUnique({ where: { email: data.email } });
    if (!account) {
      account = await tx.familyAccount.create({
        data: {
          email: data.email,
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
          status: 'INVITED',
        },
      });
    }

    const link = await tx.serviceUserFamilyLink.create({
      data: {
        serviceUserId,
        familyAccountId: account.id,
        relationshipType: data.relationshipType,
        isPrimaryNextOfKin: data.isPrimaryNextOfKin,
        status: account.status === 'ACTIVE' ? 'ACTIVE' : 'PENDING_INVITE',
        notes: data.notes,
        createdById: actor.id,
      },
    });

    await tx.familyConsentRecord.create({
      data: {
        linkId: link.id,
        consentStatus: 'PENDING',
        capacityStatus: 'ASSESSMENT_PENDING',
        legalAuthorityType: 'NONE',
        isCurrent: true,
        recordedById: actor.id,
      },
    });

    if (account.status !== 'ACTIVE') {
      // TODO: Send invitation email via transactional email provider once configured.
      await tx.familyInvitation.create({
        data: {
          linkId: link.id,
          tokenHash: inviteHash,
          invitedEmail: account.email,
          expiresAt,
          invitedById: actor.id,
        },
      });
    }

    await logFamilyAudit(tx, {
      serviceUserId,
      familyAccountId: account.id,
      actorType: 'STAFF',
      actorUserId: actor.id,
      action: 'FAMILY_LINK_CREATED',
      entityType: 'ServiceUserFamilyLink',
      entityId: link.id,
    });

    return { link, account };
  });

  return {
    ...result,
    inviteToken: result.account.status === 'ACTIVE' ? null : rawInviteToken,
    expiresAt: result.account.status === 'ACTIVE' ? null : expiresAt,
  };
}

export async function staffResendFamilyInvite(linkId, actor) {
  const link = await prisma.serviceUserFamilyLink.findUnique({
    where: { id: linkId },
    include: { familyAccount: true },
  });
  if (!link) throw new AppError('Family link not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(link.serviceUserId, actor, prisma);

  if (link.familyAccount.status === 'ACTIVE') {
    throw new AppError('This family account is already active.', 400, 'ACCOUNT_ALREADY_ACTIVE');
  }

  const rawInviteToken = generateRawToken();
  const inviteHash = hashToken(rawInviteToken);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

  await prisma.$transaction(async (tx) => {
    await tx.familyInvitation.updateMany({
      where: { linkId: link.id, acceptedAt: null, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    // TODO: Send invitation email via transactional email provider once configured.
    await tx.familyInvitation.create({
      data: {
        linkId: link.id,
        tokenHash: inviteHash,
        invitedEmail: link.familyAccount.email,
        expiresAt,
        invitedById: actor.id,
      },
    });
    await logFamilyAudit(tx, {
      serviceUserId: link.serviceUserId,
      familyAccountId: link.familyAccountId,
      actorType: 'STAFF',
      actorUserId: actor.id,
      action: 'FAMILY_INVITE_RESENT',
      entityType: 'ServiceUserFamilyLink',
      entityId: link.id,
    });
  });

  return { inviteToken: rawInviteToken, expiresAt };
}

export async function staffCreateFamilyPasswordResetLink(linkId, actor) {
  const link = await prisma.serviceUserFamilyLink.findUnique({
    where: { id: linkId },
    include: { familyAccount: true },
  });
  if (!link) throw new AppError('Family link not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(link.serviceUserId, actor, prisma);

  if (link.familyAccount.status !== 'ACTIVE') {
    throw new AppError('Password reset links can only be generated for active family accounts.', 400, 'ACCOUNT_NOT_ACTIVE');
  }

  const rawResetToken = generateRawToken();
  const tokenHash = hashToken(rawResetToken);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.familyAccountToken.updateMany({
      where: {
        familyAccountId: link.familyAccountId,
        type: 'PASSWORD_RESET',
        usedAt: null,
      },
      data: { usedAt: now },
    });

    await tx.familyAccountToken.create({
      data: {
        familyAccountId: link.familyAccountId,
        type: 'PASSWORD_RESET',
        tokenHash,
        expiresAt,
      },
    });

    await logFamilyAudit(tx, {
      serviceUserId: link.serviceUserId,
      familyAccountId: link.familyAccountId,
      actorType: 'STAFF',
      actorUserId: actor.id,
      action: 'FAMILY_PASSWORD_RESET_LINK_CREATED',
      entityType: 'ServiceUserFamilyLink',
      entityId: link.id,
    });
  });

  return { resetToken: rawResetToken, expiresAt };
}

export async function resetFamilyPassword({ token, password }) {
  const tokenHash = hashToken(token);
  const record = await prisma.familyAccountToken.findUnique({
    where: { tokenHash },
    include: { familyAccount: true },
  });

  if (!record || record.type !== 'PASSWORD_RESET' || record.usedAt || record.expiresAt < new Date()) {
    throw new AppError('Invalid or expired password reset link.', 400, 'INVALID_OR_EXPIRED_TOKEN');
  }

  if (record.familyAccount.status !== 'ACTIVE') {
    throw new AppError('Your family portal account is not active.', 403, 'ACCOUNT_DISABLED');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.familyAccountToken.update({
      where: { id: record.id },
      data: { usedAt: now },
    });
    await tx.familyAccount.update({
      where: { id: record.familyAccountId },
      data: {
        passwordHash,
        failedLoginAttempts: 0,
        lockedUntil: null,
      },
    });
    await tx.familyRefreshToken.updateMany({
      where: { familyAccountId: record.familyAccountId, revokedAt: null },
      data: { revokedAt: now },
    });
    await logFamilyAudit(tx, {
      familyAccountId: record.familyAccountId,
      actorType: 'FAMILY',
      action: 'FAMILY_PASSWORD_RESET_COMPLETED',
      entityType: 'FamilyAccount',
      entityId: record.familyAccountId,
    });
  });

  return { message: 'Your password has been updated. You can now sign in with your new password.' };
}

export async function staffRecordConsent(linkId, data, actor) {
  const link = await prisma.serviceUserFamilyLink.findUnique({ where: { id: linkId } });
  if (!link) throw new AppError('Family link not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(link.serviceUserId, actor, prisma);

  return prisma.$transaction(async (tx) => {
    await tx.familyConsentRecord.updateMany({
      where: { linkId, isCurrent: true },
      data: { isCurrent: false },
    });

    const now = new Date();
    const record = await tx.familyConsentRecord.create({
      data: {
        linkId,
        consentStatus: data.consentStatus,
        capacityStatus: data.capacityStatus,
        legalAuthorityType: data.legalAuthorityType,
        authorityReference: data.authorityReference,
        evidenceNotes: data.evidenceNotes,
        reviewDate: data.reviewDate,
        verifiedById: data.verifyNow ? actor.id : null,
        verifiedAt: data.verifyNow ? now : null,
        withdrawnAt: data.consentStatus === 'WITHDRAWN' ? now : null,
        withdrawnById: data.consentStatus === 'WITHDRAWN' ? actor.id : null,
        withdrawalReason: data.withdrawalReason,
        isCurrent: true,
        recordedById: actor.id,
      },
    });

    await logFamilyAudit(tx, {
      serviceUserId: link.serviceUserId,
      familyAccountId: link.familyAccountId,
      actorType: 'STAFF',
      actorUserId: actor.id,
      action: `CONSENT_${data.consentStatus}`,
      entityType: 'FamilyConsentRecord',
      entityId: record.id,
    });

    return record;
  });
}

export async function staffUpdatePermissions(linkId, permissions, actor) {
  const link = await prisma.serviceUserFamilyLink.findUnique({
    where: { id: linkId },
    include: { consentRecords: { where: { isCurrent: true }, take: 1 } },
  });
  if (!link) throw new AppError('Family link not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(link.serviceUserId, actor, prisma);

  const consent = link.consentRecords[0];
  const enablingAny = permissions.some((p) => p.canView);
  if (enablingAny && (!consent || consent.consentStatus !== 'GRANTED')) {
    throw new AppError(
      'Cannot enable sharing permissions before consent is GRANTED.',
      400,
      'CONSENT_REQUIRED'
    );
  }
  const enablingSensitive = permissions.some(
    (p) => p.canView && (p.module === 'CARE_PLANS' || p.module === 'DOCUMENTS')
  );
  if (enablingSensitive && !consent?.verifiedAt) {
    throw new AppError(
      'Care Plans and Documents require verified consent before enabling.',
      400,
      'CONSENT_VERIFICATION_REQUIRED'
    );
  }

  return prisma.$transaction(async (tx) => {
    for (const p of permissions) {
      await tx.serviceUserFamilyPermission.upsert({
        where: { linkId_module: { linkId, module: p.module } },
        update: { canView: p.canView, canInteract: p.canInteract, updatedById: actor.id },
        create: { linkId, module: p.module, canView: p.canView, canInteract: p.canInteract, updatedById: actor.id },
      });
    }
    await logFamilyAudit(tx, {
      serviceUserId: link.serviceUserId,
      familyAccountId: link.familyAccountId,
      actorType: 'STAFF',
      actorUserId: actor.id,
      action: 'PERMISSIONS_UPDATED',
      entityType: 'ServiceUserFamilyLink',
      entityId: linkId,
    });
    return tx.serviceUserFamilyPermission.findMany({ where: { linkId } });
  });
}

export async function staffCreateCareUpdate(serviceUserId, data, actor) {
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const update = await tx.familyCareUpdate.create({
      data: {
        serviceUserId,
        title: data.title,
        summaryText: data.summaryText,
        wellbeingMood: data.wellbeingMood,
        category: data.category,
        status: data.publishNow ? 'PUBLISHED' : 'DRAFT',
        publishedAt: data.publishNow ? now : null,
        publishedById: data.publishNow ? actor.id : null,
        createdById: actor.id,
      },
    });
    if (data.publishNow) {
      await notifyPermittedFamilyLinks(tx, {
        serviceUserId,
        moduleKey: 'CARE_UPDATES',
        title: 'New Care Update Available',
        message: 'A new authorised care update has been published.',
        targetPath: '/family/updates',
      });
    }
    return update;
  });
}

export async function staffCreateCarePlanShare(serviceUserId, data, actor) {
  const cp = await prisma.carePlan.findUnique({ where: { id: data.carePlanId } });
  if (!cp || cp.serviceUserId !== serviceUserId) {
    throw new AppError('Care plan does not belong to this service user.', 400, 'INVALID_CARE_PLAN');
  }
  return prisma.$transaction(async (tx) => {
    const now = new Date();
    const share = await tx.familyCarePlanShare.create({
      data: {
        serviceUserId,
        carePlanId: cp.id,
        sourceVersion: cp.currentVersion,
        title: data.title,
        approvedSummary: data.approvedSummary,
        goalsSummary: data.goalsSummary,
        status: data.publishNow ? 'PUBLISHED' : 'DRAFT',
        approvedById: actor.id,
        publishedAt: data.publishNow ? now : null,
      },
    });
    if (data.publishNow) {
      await notifyPermittedFamilyLinks(tx, {
        serviceUserId,
        moduleKey: 'CARE_PLANS',
        title: 'Care Plan Summary Shared',
        message: 'An approved care plan summary is available to view.',
        targetPath: '/family/care-plans',
      });
    }
    return share;
  });
}

export async function staffListInbox(actor) {
  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  const where = assignedIds !== null ? { serviceUserId: { in: assignedIds } } : {};
  return prisma.familyConversation.findMany({
    where,
    include: {
      serviceUser: { select: { id: true, firstName: true, lastName: true, referenceCode: true } },
      link: {
        include: { familyAccount: { select: { id: true, firstName: true, lastName: true, email: true } } },
      },
      messages: { orderBy: { createdAt: 'desc' }, take: 1 },
    },
    orderBy: { lastMessageAt: 'desc' },
    take: 50,
  });
}

export async function staffGetConversation(convId, actor) {
  const conv = await prisma.familyConversation.findUnique({
    where: { id: convId },
    select: { id: true, serviceUserId: true },
  });
  if (!conv) throw new AppError('Conversation not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(conv.serviceUserId, actor, prisma);

  await prisma.familyMessage.updateMany({
    where: { conversationId: convId, senderType: 'FAMILY', readByStaffAt: null },
    data: { readByStaffAt: new Date() },
  });

  return prisma.familyConversation.findUnique({
    where: { id: convId },
    include: {
      serviceUser: { select: { id: true, firstName: true, lastName: true, referenceCode: true } },
      link: {
        include: { familyAccount: { select: { id: true, firstName: true, lastName: true, email: true } } },
      },
      messages: { orderBy: { createdAt: 'asc' } },
    },
  });
}

export async function staffReplyConversation(convId, body, actor) {
  const conv = await prisma.familyConversation.findUnique({ where: { id: convId } });
  if (!conv) throw new AppError('Conversation not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(conv.serviceUserId, actor, prisma);

  return prisma.$transaction(async (tx) => {
    const msg = await tx.familyMessage.create({
      data: { conversationId: convId, senderType: 'STAFF', senderStaffId: actor.id, body },
    });
    await tx.familyConversation.update({ where: { id: convId }, data: { lastMessageAt: new Date() } });
    await notifyPermittedFamilyLinks(tx, {
      serviceUserId: conv.serviceUserId,
      moduleKey: 'MESSAGES',
      title: 'New Message from Care Team',
      message: 'You have a new message from the care team.',
      targetPath: '/family/messages',
    });
    return msg;
  });
}

export async function staffListFeedback(actor) {
  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  const where = assignedIds !== null ? { serviceUserId: { in: assignedIds } } : {};
  return prisma.familyFeedbackItem.findMany({
    where,
    include: {
      serviceUser: { select: { id: true, firstName: true, lastName: true } },
      link: { include: { familyAccount: { select: { firstName: true, lastName: true, email: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: 50,
  });
}

export async function staffRespondFeedback(id, data, actor) {
  const existing = await prisma.familyFeedbackItem.findUnique({ where: { id } });
  if (!existing) throw new AppError('Feedback item not found.', 404, 'RECORD_NOT_FOUND');
  await assertAssignedServiceUserAccess(existing.serviceUserId, actor, prisma);

  return prisma.familyFeedbackItem.update({
    where: { id },
    data: {
      status: data.status,
      staffResponse: data.staffResponse,
      respondedById: actor.id,
      respondedAt: new Date(),
    },
  });
}
