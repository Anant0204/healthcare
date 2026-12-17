import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { getPrismaClient } from '../src/config/prisma.js';
import {
  acceptFamilyInvite,
  createFamilyConversation,
  loginFamilyDemo,
  resetFamilyPassword,
  staffCreateFamilyLink,
  staffCreateFamilyPasswordResetLink,
  staffGetConversation,
  staffListAllFamilyLinks,
  staffListInbox,
  staffResendFamilyInvite,
} from '../src/services/familyService.js';

const prisma = getPrismaClient();

describe('Family Service T5 (Demo isolation) & T6 (Resend invite revocation)', () => {
  let adminUser = null;
  let realServiceUser = null;
  let createdSuId = null;
  let createdAccountEmail = null;
  const createdEmails = [];

  async function removeFamilyAccount(email) {
    const acc = await prisma.familyAccount.findUnique({ where: { email } });
    if (!acc) return;
    const links = (await prisma.serviceUserFamilyLink.findMany({ where: { familyAccountId: acc.id }, select: { id: true } })).map((l) => l.id);
    const convs = (await prisma.familyConversation.findMany({ where: { linkId: { in: links } }, select: { id: true } })).map((c) => c.id);
    await prisma.familyMessage.deleteMany({ where: { conversationId: { in: convs } } });
    await prisma.familyConversation.deleteMany({ where: { id: { in: convs } } });
    await prisma.familyNotification.deleteMany({ where: { familyAccountId: acc.id } });
    await prisma.familyAuditLog.deleteMany({ where: { familyAccountId: acc.id } });
    await prisma.serviceUserFamilyPermission.deleteMany({ where: { linkId: { in: links } } });
    await prisma.familyConsentRecord.deleteMany({ where: { linkId: { in: links } } });
    await prisma.familyInvitation.deleteMany({ where: { linkId: { in: links } } });
    await prisma.familyRefreshToken.deleteMany({ where: { familyAccountId: acc.id } });
    await prisma.familyAccountToken.deleteMany({ where: { familyAccountId: acc.id } });
    await prisma.serviceUserFamilyLink.deleteMany({ where: { id: { in: links } } });
    await prisma.familyAccount.delete({ where: { id: acc.id } });
  }
  let dbReady = false;

  before(async () => {
    if (!prisma) return;
    try {
      adminUser = await prisma.user.findFirst({
        where: { isActive: true, role: { name: 'ADMIN' } },
        select: { id: true, role: { select: { name: true } } },
      });
      if (!adminUser) return;
      realServiceUser = await prisma.serviceUser.findFirst({
        where: { referenceCode: { not: 'SU-DEMO-FAMILY-001' } },
        select: { id: true },
      });
      if (!realServiceUser) {
        realServiceUser = await prisma.serviceUser.create({
          data: {
            referenceCode: `SU-TEST-${Date.now()}`,
            firstName: 'Test',
            lastName: 'Resident',
            dateOfBirth: new Date('1955-01-01T00:00:00.000Z'),
            addressLine1: '1 Test Street',
            city: 'London',
            postcode: 'SW1A 1AA',
            emergencyContactName: 'Tester',
            emergencyContactPhone: '07700900000',
            emergencyContactRel: 'Sibling',
            status: 'ACTIVE',
            createdById: adminUser.id,
          },
          select: { id: true },
        });
        createdSuId = realServiceUser.id;
      }
      dbReady = true;
    } catch {
      dbReady = false;
    }
  });

  after(async () => {
    if (!prisma || !dbReady) return;
    for (const email of createdEmails) {
      await removeFamilyAccount(email).catch(() => {});
    }
    if (createdSuId) {
      await prisma.serviceUser.delete({ where: { id: createdSuId } }).catch(() => {});
    }
  });

  it('T5: loginFamilyDemo revokes non-synthetic links, expires their consents, and logs audit', async (t) => {
    if (!dbReady) {
      t.skip('Local PostgreSQL not available for integration check');
      return;
    }

    const demoAcc = await prisma.familyAccount.upsert({
      where: { email: 'family.demo@beaumontridge.local' },
      update: { status: 'ACTIVE' },
      create: {
        email: 'family.demo@beaumontridge.local',
        firstName: 'Demo',
        lastName: 'Family Member',
        status: 'ACTIVE',
      },
    });

    const staleLink = await prisma.serviceUserFamilyLink.upsert({
      where: {
        serviceUserId_familyAccountId: {
          serviceUserId: realServiceUser.id,
          familyAccountId: demoAcc.id,
        },
      },
      update: { status: 'ACTIVE', revokedAt: null },
      create: {
        serviceUserId: realServiceUser.id,
        familyAccountId: demoAcc.id,
        relationshipType: 'NEXT_OF_KIN',
        status: 'ACTIVE',
        createdById: adminUser.id,
      },
    });

    await prisma.familyConsentRecord.create({
      data: {
        linkId: staleLink.id,
        consentStatus: 'GRANTED',
        capacityStatus: 'HAS_CAPACITY',
        legalAuthorityType: 'SERVICE_USER_CONSENT',
        isCurrent: true,
        recordedById: adminUser.id,
      },
    });

    const res = await loginFamilyDemo({ userAgent: 'node-test', ipAddress: '127.0.0.1' });
    const links = res.familyAccount?.serviceUserLinks || [];
    assert.equal(links.every((l) => l.serviceUser.referenceCode === 'SU-DEMO-FAMILY-001'), true);

    const refreshedStale = await prisma.serviceUserFamilyLink.findUnique({ where: { id: staleLink.id } });
    assert.equal(refreshedStale.status, 'REVOKED');

    const activeConsents = await prisma.familyConsentRecord.count({
      where: { linkId: staleLink.id, isCurrent: true },
    });
    assert.equal(activeConsents, 0);

    const audit = await prisma.familyAuditLog.findFirst({
      where: { familyAccountId: demoAcc.id, action: 'DEMO_NON_SYNTHETIC_LINKS_REVOKED' },
      orderBy: { createdAt: 'desc' },
    });
    assert.ok(audit);
  });

  it('T6: staffResendFamilyInvite revokes prior invite token so old fails and new works', async (t) => {
    if (!dbReady) {
      t.skip('Local PostgreSQL not available for integration check');
      return;
    }

    createdAccountEmail = `family.resend.${crypto.randomUUID().slice(0, 8)}@example.test`;
    createdEmails.push(createdAccountEmail);
    const actor = { id: adminUser.id, role: { name: 'ADMIN' }, permissions: ['service_users:view', 'service_users:edit'] };

    const created = await staffCreateFamilyLink(
      realServiceUser.id,
      {
        firstName: 'Resend',
        lastName: 'Tester',
        email: createdAccountEmail,
        relationshipType: 'NEXT_OF_KIN',
        isPrimaryNextOfKin: true,
      },
      actor
    );
    const oldToken = created.inviteToken;
    assert.ok(oldToken);

    const resent = await staffResendFamilyInvite(created.link.id, actor);
    const newToken = resent.inviteToken;
    assert.ok(newToken);
    assert.notEqual(newToken, oldToken);

    await assert.rejects(
      () =>
        acceptFamilyInvite({
          token: oldToken,
          password: 'ValidPassword123!',
          userAgent: 'node-test',
          ipAddress: '127.0.0.1',
        }),
      /invalid|expired|revoked/i
    );

    const accepted = await acceptFamilyInvite({
      token: newToken,
      password: 'ValidPassword123!',
      userAgent: 'node-test',
      ipAddress: '127.0.0.1',
    });
    assert.ok(accepted.accessToken);

    // T2: Staff password reset link + refresh token revocation
    const reset1 = await staffCreateFamilyPasswordResetLink(created.link.id, actor);
    const reset2 = await staffCreateFamilyPasswordResetLink(created.link.id, actor);
    assert.notEqual(reset1.resetToken, reset2.resetToken);

    await assert.rejects(
      () => resetFamilyPassword({ token: reset1.resetToken, password: 'NewValidPassword123!' }),
      /invalid|expired/i
    );

    await resetFamilyPassword({ token: reset2.resetToken, password: 'NewValidPassword123!' });

    // Used token fails on reuse
    await assert.rejects(
      () => resetFamilyPassword({ token: reset2.resetToken, password: 'AnotherValidPassword123!' }),
      /invalid|expired/i
    );

    // All refresh tokens for the account were revoked
    const activeRefreshTokens = await prisma.familyRefreshToken.count({
      where: { familyAccountId: accepted.familyAccount.id, revokedAt: null },
    });
    assert.equal(activeRefreshTokens, 0);
  });

  it('F1: staffGetConversation marks FAMILY messages readByStaffAt and clears inbox unread state', async (t) => {
    if (!dbReady) {
      t.skip('Local PostgreSQL not available for integration check');
      return;
    }

    const email = `family.unread.${crypto.randomUUID().slice(0, 8)}@example.test`;
    createdEmails.push(email);
    const actor = { id: adminUser.id, role: { name: 'ADMIN' }, permissions: ['service_users:view', 'service_users:edit'] };
    const created = await staffCreateFamilyLink(
      realServiceUser.id,
      { firstName: 'Unread', lastName: 'Check', email, relationshipType: 'NEXT_OF_KIN' },
      actor
    );
    await acceptFamilyInvite({
      token: created.inviteToken,
      password: 'ValidPassword123!',
      userAgent: 'node-test',
      ipAddress: '127.0.0.1',
    });

    const convRes = await createFamilyConversation({
      serviceUserId: realServiceUser.id,
      linkId: created.link.id,
      familyAccountId: created.account.id,
      subject: 'Unread Test Thread',
      body: 'Hello care team, checking unread state.',
    });

    const inboxBefore = await staffListInbox(actor);
    const itemBefore = inboxBefore.find((c) => c.id === convRes.conversation.id);
    assert.equal(itemBefore.messages[0].readByStaffAt, null);

    const opened = await staffGetConversation(convRes.conversation.id, actor);
    assert.ok(opened.messages.every((m) => m.readByStaffAt !== null));

    const inboxAfter = await staffListInbox(actor);
    const itemAfter = inboxAfter.find((c) => c.id === convRes.conversation.id);
    assert.ok(itemAfter.messages[0].readByStaffAt !== null);

  });

  it('F2: staffListAllFamilyLinks enforces assignment scoping and search filtering', async (t) => {
    if (!dbReady) {
      t.skip('Local PostgreSQL not available for integration check');
      return;
    }

    const email = `family.search.${crypto.randomUUID().slice(0, 8)}@example.test`;
    createdEmails.push(email);
    const adminActor = { id: adminUser.id, role: { name: 'ADMIN' }, permissions: ['service_users:view'] };
    const created = await staffCreateFamilyLink(
      realServiceUser.id,
      { firstName: 'Searchable', lastName: 'Relative', email, relationshipType: 'PARENT' },
      adminActor
    );

    const adminRes = await staffListAllFamilyLinks({ search: email }, adminActor);
    assert.equal(adminRes.items.some((l) => l.id === created.link.id), true);

    const workerActor = {
      id: `worker-unassigned-${crypto.randomUUID()}`,
      role: { name: 'CARE_WORKER' },
      permissions: ['daily_care_notes:view'],
    };
    const workerRes = await staffListAllFamilyLinks({ search: email }, workerActor);
    assert.equal(workerRes.items.length, 0);

  });
});
