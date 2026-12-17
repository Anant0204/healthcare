import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'crypto';
import { getPrismaClient } from '../src/config/prisma.js';
import {
  acceptFamilyInvite,
  loginFamilyDemo,
  resetFamilyPassword,
  staffCreateFamilyLink,
  staffCreateFamilyPasswordResetLink,
  staffResendFamilyInvite,
} from '../src/services/familyService.js';

const prisma = getPrismaClient();

describe('Family Service T5 (Demo isolation) & T6 (Resend invite revocation)', () => {
  let adminUser = null;
  let realServiceUser = null;
  let createdSuId = null;
  let createdAccountEmail = null;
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
    if (createdAccountEmail) {
      const acc = await prisma.familyAccount.findUnique({ where: { email: createdAccountEmail } });
      if (acc) {
        await prisma.familyAuditLog.deleteMany({ where: { familyAccountId: acc.id } });
        await prisma.serviceUserFamilyLink.deleteMany({ where: { familyAccountId: acc.id } });
        await prisma.familyAccount.delete({ where: { id: acc.id } });
      }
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
});
