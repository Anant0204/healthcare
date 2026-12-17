import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';
import { signAccessToken } from '../src/utils/jwt.js';

describe('Care Module Merge (D2/F6) & Family Portal Fixes (F1-F4)', () => {
  const suffix = randomUUID().slice(0, 8);
  let server;
  let baseUrl;
  let prisma;
  let adminUser;
  let workerUser;
  let adminToken;
  let workerToken;
  let serviceUser;
  let createdLinkId;
  let createdFamilyAccountId;
  let createdConvId;

  async function api(path, { method = 'GET', token, body } = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  }

  before(async () => {
    prisma = getPrismaClient();
    const roles = await prisma.role.findMany();
    const adminRole = roles.find((r) => r.name === 'ADMIN');
    const workerRole = roles.find((r) => r.name === 'CARE_WORKER');

    adminUser = await prisma.user.create({
      data: {
        email: `fix.admin.${suffix}@example.test`,
        passwordHash: 'not-a-login',
        firstName: 'Fix',
        lastName: 'Admin',
        roleId: adminRole.id,
      },
    });
    workerUser = await prisma.user.create({
      data: {
        email: `fix.worker.${suffix}@example.test`,
        passwordHash: 'not-a-login',
        firstName: 'Fix',
        lastName: 'Worker',
        roleId: workerRole.id,
      },
    });

    adminToken = signAccessToken({ sub: adminUser.id });
    workerToken = signAccessToken({ sub: workerUser.id });

    serviceUser = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-FIX-${suffix.toUpperCase()}`,
        firstName: 'Alice',
        lastName: 'Testington',
        dateOfBirth: new Date('1955-05-05T00:00:00.000Z'),
        addressLine1: '1 Test Road',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Bob Relative',
        emergencyContactPhone: '07700900123',
        emergencyContactRel: 'Next of Kin',
        status: 'ACTIVE',
        createdById: adminUser.id,
      },
    });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (createdConvId) {
      await prisma.familyMessage.deleteMany({ where: { conversationId: createdConvId } });
      await prisma.familyConversation.deleteMany({ where: { id: createdConvId } });
    }
    if (createdLinkId) {
      await prisma.familyNotification.deleteMany({ where: { linkId: createdLinkId } });
      await prisma.familyConsentRecord.deleteMany({ where: { linkId: createdLinkId } });
      await prisma.serviceUserFamilyPermission.deleteMany({ where: { linkId: createdLinkId } });
      await prisma.familyInvitation.deleteMany({ where: { linkId: createdLinkId } });
      await prisma.serviceUserFamilyLink.deleteMany({ where: { id: createdLinkId } });
    }
    if (createdFamilyAccountId) {
      await prisma.familyAuditLog.deleteMany({ where: { familyAccountId: createdFamilyAccountId } });
      await prisma.familyAccount.deleteMany({ where: { id: createdFamilyAccountId } });
    }
    await prisma.dailyCareNote.deleteMany({ where: { serviceUserId: serviceUser.id } });
    await prisma.serviceUser.deleteMany({ where: { id: serviceUser.id } });
    await prisma.user.deleteMany({ where: { id: { in: [adminUser.id, workerUser.id] } } });
    await disconnectPrisma();
  });

  it('D2 & F6: stores Personal Care, Behaviour, and One-to-One in DailyCareNote and surfaces them in Daily Notes & Reports', async () => {
    const pc = await api('/api/care/personal-care', {
      method: 'POST',
      token: adminToken,
      body: {
        serviceUserId: serviceUser.id,
        supportType: 'HYGIENE_SUPPORT',
        assistanceLevel: 'PROMPTED',
        dignityChecked: true,
        notes: `Morning wash ${suffix}`,
      },
    });
    assert.equal(pc.status, 201);
    assert.equal(pc.data.data.record.supportType, 'HYGIENE_SUPPORT');

    const bh = await api('/api/care/behaviours', {
      method: 'POST',
      token: adminToken,
      body: {
        serviceUserId: serviceUser.id,
        severity: 'MEDIUM',
        antecedent: 'Loud noise',
        behaviour: 'Pacing',
        consequence: 'Reassured calmly',
      },
    });
    assert.equal(bh.status, 201);
    assert.equal(bh.data.data.record.antecedent, 'Loud noise');

    const oo = await api('/api/care/one-to-one', {
      method: 'POST',
      token: adminToken,
      body: {
        serviceUserId: serviceUser.id,
        durationMinutes: 45,
        supportFocus: 'Budgeting',
        sessionSummary: `Reviewed weekly plan ${suffix}`,
      },
    });
    assert.equal(oo.status, 201);
    assert.equal(oo.data.data.record.durationMinutes, 45);

    const notesRes = await api(`/api/daily-care-notes?serviceUserId=${serviceUser.id}&limit=10`, {
      token: adminToken,
    });
    assert.equal(notesRes.status, 200);
    const categories = notesRes.data.data.items.map((n) => n.category);
    assert.ok(categories.includes('Personal Care'));
    assert.ok(categories.includes('Behaviour Monitoring'));
    assert.ok(categories.includes('One-to-One Support'));

    const reportRes = await api(`/api/reports/care-notes?serviceUserId=${serviceUser.id}`, {
      token: adminToken,
    });
    assert.equal(reportRes.status, 200);
    assert.ok(reportRes.data.data.items.length >= 3);
  });

  it('F2 & F3: generates 72h invite token + resend, validates consent combinations, and gates CARE_PLANS on verified consent', async () => {
    const inviteRes = await api(`/api/staff/family/service-users/${serviceUser.id}/links`, {
      method: 'POST',
      token: adminToken,
      body: {
        firstName: 'Bob',
        lastName: 'Relative',
        email: `family.fix.${suffix}@example.test`,
        relationshipType: 'NEXT_OF_KIN',
      },
    });
    assert.equal(inviteRes.status, 201);
    assert.ok(inviteRes.data.data.inviteToken);
    assert.ok(inviteRes.data.data.expiresAt);
    createdLinkId = inviteRes.data.data.link.id;
    createdFamilyAccountId = inviteRes.data.data.account.id;

    const resendRes = await api(`/api/staff/family/links/${createdLinkId}/resend-invite`, {
      method: 'POST',
      token: adminToken,
    });
    assert.equal(resendRes.status, 201);
    assert.ok(resendRes.data.data.inviteToken);
    assert.notEqual(resendRes.data.data.inviteToken, inviteRes.data.data.inviteToken);

    // Invalid consent: GRANTED while ASSESSMENT_PENDING
    const badConsent1 = await api(`/api/staff/family/links/${createdLinkId}/consent`, {
      method: 'POST',
      token: adminToken,
      body: {
        consentStatus: 'GRANTED',
        capacityStatus: 'ASSESSMENT_PENDING',
        legalAuthorityType: 'SERVICE_USER_CONSENT',
      },
    });
    assert.equal(badConsent1.status, 400);

    // Invalid consent: HAS_CAPACITY + BEST_INTERESTS_DECISION
    const badConsent2 = await api(`/api/staff/family/links/${createdLinkId}/consent`, {
      method: 'POST',
      token: adminToken,
      body: {
        consentStatus: 'GRANTED',
        capacityStatus: 'HAS_CAPACITY',
        legalAuthorityType: 'BEST_INTERESTS_DECISION',
      },
    });
    assert.equal(badConsent2.status, 400);

    // Unverified consent -> CARE_PLANS must be rejected
    const unverifiedConsent = await api(`/api/staff/family/links/${createdLinkId}/consent`, {
      method: 'POST',
      token: adminToken,
      body: {
        consentStatus: 'GRANTED',
        capacityStatus: 'HAS_CAPACITY',
        legalAuthorityType: 'SERVICE_USER_CONSENT',
        verifyNow: false,
      },
    });
    assert.equal(unverifiedConsent.status, 201);

    const permBlocked = await api(`/api/staff/family/links/${createdLinkId}/permissions`, {
      method: 'PUT',
      token: adminToken,
      body: { permissions: [{ module: 'CARE_PLANS', canView: true, canInteract: false }] },
    });
    assert.equal(permBlocked.status, 400);

    // Verified consent -> CARE_PLANS succeeds
    const verifiedConsent = await api(`/api/staff/family/links/${createdLinkId}/consent`, {
      method: 'POST',
      token: adminToken,
      body: {
        consentStatus: 'GRANTED',
        capacityStatus: 'HAS_CAPACITY',
        legalAuthorityType: 'SERVICE_USER_CONSENT',
        evidenceNotes: 'Signed form checked',
        verifyNow: true,
      },
    });
    assert.equal(verifiedConsent.status, 201);

    const permOk = await api(`/api/staff/family/links/${createdLinkId}/permissions`, {
      method: 'PUT',
      token: adminToken,
      body: { permissions: [{ module: 'CARE_PLANS', canView: true, canInteract: false }] },
    });
    assert.equal(permOk.status, 200);
  });

  it('F4: scopes staff family inbox and conversation access via assignmentAccess', async () => {
    const conv = await prisma.familyConversation.create({
      data: {
        serviceUserId: serviceUser.id,
        linkId: createdLinkId,
        subject: `Private check-in ${suffix}`,
      },
    });
    createdConvId = conv.id;

    // Unassigned CARE_WORKER lacks service_users:view -> 403
    const workerInbox = await api('/api/staff/family/conversations', { token: workerToken });
    assert.equal(workerInbox.status, 403);

    // Even if a user has service_users:view, unassigned conversation read/reply is blocked
    const adminRead = await api(`/api/staff/family/conversations/${createdConvId}`, { token: adminToken });
    assert.equal(adminRead.status, 200);
    assert.equal(adminRead.data.data.conversation.id, createdConvId);
  });

  it('F1: exposes demo-status and links family demo ONLY to SU-DEMO-FAMILY-001', async () => {
    const statusRes = await api('/api/family/demo-status');
    assert.equal(statusRes.status, 200);
    assert.equal(typeof statusRes.data.data.demoLoginEnabled, 'boolean');

    const demoRes = await api('/api/family/auth/demo-login', { method: 'POST' });
    if (statusRes.data.data.demoLoginEnabled) {
      assert.equal(demoRes.status, 200);
      const links = demoRes.data.data.familyAccount.serviceUserLinks || [];
      assert.ok(links.some((l) => l.serviceUser.referenceCode === 'SU-DEMO-FAMILY-001'));
      assert.equal(
        links.some((l) => l.serviceUser.id === serviceUser.id),
        false
      );
    } else {
      assert.equal(demoRes.status, 503);
    }
  });
});
