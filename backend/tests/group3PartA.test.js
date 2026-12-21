import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n');

function makeFakeStorage() {
  return {
    async upload(buffer, { folder, publicId, resourceType }) {
      return {
        storageKey: `${folder}/${publicId}`,
        resourceType,
        bytes: buffer.length,
      };
    },
    async signedUrl(key, resourceType, ttlSeconds = 300) {
      return {
        url: `https://fake-cloudinary.local/${resourceType}/${encodeURIComponent(key)}?ttl=${ttlSeconds}`,
        expiresAt: new Date(Date.now() + ttlSeconds * 1000).toISOString(),
      };
    },
  };
}

describe('Group 3A (Supervision, Appraisal & Key Worker Reports)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let worker1Token;
  let worker1UserId;
  let worker2Token;
  let worker2UserId;
  let staff1Id;
  let assignedSuId;
  let unassignedSuId;
  const createdAttachmentIds = [];
  const createdSupervisionIds = [];
  const createdReportIds = [];
  const createdServiceUserIds = [];
  const createdStaffIds = [];
  const createdUserIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    assert.ok(prisma, 'DATABASE_URL must be configured');
    app.locals.storage = makeFakeStorage();

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    const adminRole = await prisma.role.findUnique({ where: { name: 'ADMIN' } });
    const workerRole = await prisma.role.findUnique({ where: { name: 'CARE_WORKER' } });
    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    const admin = await prisma.user.create({
      data: {
        email: `g3a-admin-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'G3A',
        lastName: 'Admin',
        roleId: adminRole.id,
      },
    });
    const w1 = await prisma.user.create({
      data: {
        email: `g3a-w1-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Worker',
        lastName: 'One',
        roleId: workerRole.id,
      },
    });
    const w2 = await prisma.user.create({
      data: {
        email: `g3a-w2-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Worker',
        lastName: 'Two',
        roleId: workerRole.id,
      },
    });
    createdUserIds.push(admin.id, w1.id, w2.id);
    adminUserId = admin.id;
    worker1UserId = w1.id;
    worker2UserId = w2.id;

    const login = async (email) =>
      (
        await (
          await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password: 'TestPass123!' }),
          })
        ).json()
      ).data.accessToken;

    adminToken = await login(admin.email);
    worker1Token = await login(w1.email);
    worker2Token = await login(w2.email);

    const staff1 = await prisma.staffProfile.create({
      data: {
        employeeCode: `EMP-G3A-${suffix}`,
        userId: worker1UserId,
        firstName: 'Worker',
        lastName: 'One',
        email: w1.email,
        jobTitle: 'Care Worker',
        startDate: new Date('2025-01-01T00:00:00.000Z'),
        createdById: adminUserId,
      },
    });
    createdStaffIds.push(staff1.id);
    staff1Id = staff1.id;

    const su1 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-G3A1-${suffix}`,
        firstName: 'Assigned',
        lastName: 'User',
        dateOfBirth: new Date('1950-01-01T00:00:00.000Z'),
        addressLine1: '1 Test Road',
        city: 'Leeds',
        postcode: 'LS1 1AA',
        emergencyContactName: 'Test Contact',
        emergencyContactPhone: '07700900000',
        emergencyContactRel: 'Family',
        createdById: adminUserId,
      },
    });
    const su2 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-G3A2-${suffix}`,
        firstName: 'Unassigned',
        lastName: 'User',
        dateOfBirth: new Date('1950-01-01T00:00:00.000Z'),
        addressLine1: '1 Test Road',
        city: 'Leeds',
        postcode: 'LS1 1AA',
        emergencyContactName: 'Test Contact',
        emergencyContactPhone: '07700900000',
        emergencyContactRel: 'Family',
        createdById: adminUserId,
      },
    });
    createdServiceUserIds.push(su1.id, su2.id);
    assignedSuId = su1.id;
    unassignedSuId = su2.id;

    await prisma.serviceUserAssignment.create({
      data: {
        serviceUserId: assignedSuId,
        userId: worker1UserId,
        assignedById: adminUserId,
        isActive: true,
      },
    });
  });

  after(async () => {
    delete app.locals.storage;
    if (createdAttachmentIds.length) {
      await prisma.attachment.deleteMany({ where: { id: { in: createdAttachmentIds } } });
    }
    if (createdSupervisionIds.length) {
      await prisma.staffSupervision.deleteMany({ where: { id: { in: createdSupervisionIds } } });
    }
    if (createdReportIds.length) {
      await prisma.keyWorkerReport.deleteMany({ where: { id: { in: createdReportIds } } });
    }
    if (createdServiceUserIds.length) {
      await prisma.serviceUserAssignment.deleteMany({
        where: { serviceUserId: { in: createdServiceUserIds } },
      });
      await prisma.serviceUser.deleteMany({ where: { id: { in: createdServiceUserIds } } });
    }
    if (createdStaffIds.length) {
      await prisma.staffProfile.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    if (createdUserIds.length) {
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('supervision lifecycle: create, submit, attachment access, acknowledge, lock (409), and access control', async () => {
    // Non-manager cannot create
    const forbiddenCreate = await fetch(`${baseUrl}/api/supervisions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${worker1Token}`,
      },
      body: JSON.stringify({
        staffProfileId: staff1Id,
        sessionType: 'SUPERVISION',
        sessionDate: '2026-12-01',
        discussionNotes: 'Should fail.',
      }),
    });
    assert.equal(forbiddenCreate.status, 403);

    // Manager creates supervision
    const createRes = await fetch(`${baseUrl}/api/supervisions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        staffProfileId: staff1Id,
        sessionType: 'SUPERVISION',
        sessionDate: '2026-12-01',
        discussionNotes: 'Great progress this quarter.',
        outcome: 'SATISFACTORY',
      }),
    });
    assert.equal(createRes.status, 201);
    const sup = (await createRes.json()).data.supervision;
    createdSupervisionIds.push(sup.id);

    // Manager uploads SUPERVISION attachment
    const form = new FormData();
    form.append('file', new Blob([PDF_BYTES], { type: 'application/pdf' }), 'notes.pdf');
    form.append('entityType', 'SUPERVISION');
    form.append('entityId', sup.id);
    form.append('category', 'GENERAL');
    form.append('title', 'Meeting Notes');
    const attRes = await fetch(`${baseUrl}/api/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
      body: form,
    });
    assert.equal(attRes.status, 201);
    createdAttachmentIds.push((await attRes.json()).data.attachment.id);

    // Submit supervision
    const submitRes = await fetch(`${baseUrl}/api/supervisions/${sup.id}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(submitRes.status, 200);

    // Supervised staff (worker1) can view supervision & attachment
    const w1View = await fetch(`${baseUrl}/api/supervisions/${sup.id}`, {
      headers: { Authorization: `Bearer ${worker1Token}` },
    });
    assert.equal(w1View.status, 200);

    const w1Att = await fetch(
      `${baseUrl}/api/attachments?entityType=SUPERVISION&entityId=${sup.id}`,
      { headers: { Authorization: `Bearer ${worker1Token}` } }
    );
    assert.equal(w1Att.status, 200);
    assert.equal((await w1Att.json()).data.attachments.length, 1);

    // Unrelated staff (worker2) cannot view supervision or attachment
    const w2View = await fetch(`${baseUrl}/api/supervisions/${sup.id}`, {
      headers: { Authorization: `Bearer ${worker2Token}` },
    });
    assert.equal(w2View.status, 403);

    const w2Att = await fetch(
      `${baseUrl}/api/attachments?entityType=SUPERVISION&entityId=${sup.id}`,
      { headers: { Authorization: `Bearer ${worker2Token}` } }
    );
    assert.equal(w2Att.status, 403);

    // Worker1 acknowledges
    const ackRes = await fetch(`${baseUrl}/api/supervisions/${sup.id}/acknowledge`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${worker1Token}`,
      },
      body: JSON.stringify({
        hasRead: true,
        staffAgrees: true,
        staffComments: 'Agreed, thank you.',
      }),
    });
    assert.equal(ackRes.status, 200);
    assert.equal((await ackRes.json()).data.supervision.status, 'ACKNOWLEDGED');

    // Edits after ACKNOWLEDGED -> 409
    const lockedEdit = await fetch(`${baseUrl}/api/supervisions/${sup.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ discussionNotes: 'Attempted edit' }),
    });
    assert.equal(lockedEdit.status, 409);
  });

  it('key worker report: assignment check, review permission, and read-only lock after review', async () => {
    // Care worker blocked for unassigned service user
    const blockedCreate = await fetch(`${baseUrl}/api/key-worker-reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${worker1Token}`,
      },
      body: JSON.stringify({
        serviceUserId: unassignedSuId,
        periodStart: '2026-11-01',
        periodEnd: '2026-11-30',
        healthAndWellbeing: 'Blocked.',
      }),
    });
    assert.equal(blockedCreate.status, 403);

    // Care worker creates for assigned service user
    const createRes = await fetch(`${baseUrl}/api/key-worker-reports`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${worker1Token}`,
      },
      body: JSON.stringify({
        serviceUserId: assignedSuId,
        periodStart: '2026-11-01',
        periodEnd: '2026-11-30',
        healthAndWellbeing: 'Settled and engaging well.',
      }),
    });
    assert.equal(createRes.status, 201);
    const report = (await createRes.json()).data.report;
    createdReportIds.push(report.id);

    // Submit
    const subRes = await fetch(`${baseUrl}/api/key-worker-reports/${report.id}/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${worker1Token}` },
    });
    assert.equal(subRes.status, 200);

    // Care worker cannot review (lacks care_plans:edit) -> 403
    const workerReview = await fetch(`${baseUrl}/api/key-worker-reports/${report.id}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${worker1Token}`,
      },
      body: JSON.stringify({ reviewNotes: 'Self review' }),
    });
    assert.equal(workerReview.status, 403);

    // Admin reviews
    const adminReview = await fetch(`${baseUrl}/api/key-worker-reports/${report.id}/review`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ reviewNotes: 'Reviewed and approved.' }),
    });
    assert.equal(adminReview.status, 200);
    assert.equal((await adminReview.json()).data.report.status, 'REVIEWED');

    // After review -> read-only (409)
    const editAfterReview = await fetch(`${baseUrl}/api/key-worker-reports/${report.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ healthAndWellbeing: 'Should fail' }),
    });
    assert.equal(editAfterReview.status, 409);
  });
});
