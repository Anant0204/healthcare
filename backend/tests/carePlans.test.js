import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Phase 3.2 Care Plans & Reviews (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let nurseToken;
  let workerToken;
  let demoAdminToken;
  let testServiceUserId;
  const createdCarePlanIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    assert.ok(prisma, 'DATABASE_URL must be configured for PostgreSQL integration tests');

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const address = server.address();
        baseUrl = `http://127.0.0.1:${address.port}`;
        resolve();
      });
    });

    const adminRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_SEED_EMAIL,
        password: process.env.ADMIN_SEED_PASSWORD,
      }),
    });
    const adminBody = await adminRes.json();
    adminToken = adminBody.data.accessToken;
    adminUserId = adminBody.data.user.id;

    const nurseRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'NURSE' }),
    });
    nurseToken = (await nurseRes.json()).data.accessToken;

    const workerRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'CARE_WORKER' }),
    });
    workerToken = (await workerRes.json()).data.accessToken;

    const demoAdminRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'ADMIN' }),
    });
    demoAdminToken = (await demoAdminRes.json()).data.accessToken;

    // Create a temporary active ServiceUser for CarePlan tests
    const suRes = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        referenceCode: `SU-CP-${suffix}`,
        firstName: 'Clara',
        lastName: 'Oswald',
        dateOfBirth: '1958-04-10',
        addressLine1: '22 Care Lane',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Danny Pink',
        emergencyContactPhone: '07700900111',
        emergencyContactRel: 'Partner',
      }),
    });
    assert.equal(suRes.status, 201);
    testServiceUserId = (await suRes.json()).data.serviceUser.id;
  });

  after(async () => {
    if (prisma) {
      if (createdCarePlanIds.length > 0) {
        await prisma.carePlan.deleteMany({
          where: { id: { in: createdCarePlanIds } },
        });
      }
      if (testServiceUserId) {
        await prisma.serviceUser.deleteMany({
          where: { id: testServiceUserId },
        });
      }
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('NURSE can fetch /api/care-plans/owners without exposing email or passwordHash', async () => {
    const res = await fetch(`${baseUrl}/api/care-plans/owners`, {
      headers: { Authorization: `Bearer ${nurseToken}` },
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.ok(body.data.owners.length > 0);
    for (const owner of body.data.owners) {
      assert.equal('email' in owner, false);
      assert.equal('passwordHash' in owner, false);
      assert.ok(owner.firstName);
      assert.ok(owner.role?.name);
    }
  });

  it('full CarePlan lifecycle: create, versioned edit, 409 conflict, review, status transitions, archive lock, CARE_WORKER & Demo RBAC', async () => {
    const futureReviewDate = '2030-06-01';
    const nextReviewDate = '2030-09-01';

    // 1. Create CarePlan -> automatic v1 snapshot
    const createRes = await fetch(`${baseUrl}/api/care-plans`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planReference: `CP-TEST-${suffix}`,
        serviceUserId: testServiceUserId,
        title: 'Mobility & Transfers Support Plan',
        domain: 'Mobility',
        summary: 'Assistance with transfers and walking frame.',
        goals: 'Maintain safe independent indoor mobility.',
        supportNeeds: 'One carer supervision during transfers.',
        preferences: 'Prefers morning physiotherapy exercises.',
        startDate: '2026-12-01',
        nextReviewDate: futureReviewDate,
        leadOwnerId: adminUserId,
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data.carePlan;
    createdCarePlanIds.push(created.id);

    assert.equal(created.status, 'DRAFT');
    assert.equal(created.currentVersion, 1);
    assert.equal(created.versions.length, 1);
    assert.equal(created.versions[0].versionNumber, 1);
    assert.equal(created.versions[0].snapshot.title, 'Mobility & Transfers Support Plan');

    // 2. CARE_WORKER cannot view plans they do not own (record-level 403) and cannot create
    const workerGet = await fetch(`${baseUrl}/api/care-plans/${created.id}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerGet.status, 403);

    const workerList = await fetch(`${baseUrl}/api/care-plans?search=CP-TEST-${suffix}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerList.status, 200);
    assert.equal((await workerList.json()).data.items.length, 0);

    const workerPost = await fetch(`${baseUrl}/api/care-plans`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${workerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(workerPost.status, 403);

    // 3. Edit with correct expectedVersion (1 -> 2), v1 snapshot preserved
    const editRes = await fetch(`${baseUrl}/api/care-plans/${created.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expectedVersion: 1,
        changeReason: 'Added outdoor mobility guidance',
        supportNeeds: 'Two carers for outdoor transfers; one carer indoors.',
      }),
    });
    assert.equal(editRes.status, 200);
    const edited = (await editRes.json()).data.carePlan;
    assert.equal(edited.currentVersion, 2);
    assert.equal(edited.versions.length, 2);
    assert.equal(edited.versions[0].versionNumber, 2);
    assert.equal(edited.versions[1].versionNumber, 1);
    assert.equal(
      edited.versions[1].snapshot.supportNeeds,
      'One carer supervision during transfers.'
    );

    // 4. Concurrent edit with stale expectedVersion (1) -> 409 VERSION_CONFLICT
    const conflictRes = await fetch(`${baseUrl}/api/care-plans/${created.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expectedVersion: 1,
        changeReason: 'Stale concurrent edit attempt',
        title: 'Should Fail',
      }),
    });
    assert.equal(conflictRes.status, 409);
    assert.equal((await conflictRes.json()).error.code, 'VERSION_CONFLICT');

    // 5. Status transitions: DRAFT -> ACTIVE (valid), ACTIVE -> DRAFT (invalid)
    const activateRes = await fetch(`${baseUrl}/api/care-plans/${created.id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
    assert.equal(activateRes.status, 200);
    assert.equal((await activateRes.json()).data.carePlan.status, 'ACTIVE');

    const invalidTrans = await fetch(`${baseUrl}/api/care-plans/${created.id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'DRAFT' }),
    });
    assert.equal(invalidTrans.status, 400);
    assert.equal((await invalidTrans.json()).error.code, 'INVALID_STATUS_TRANSITION');

    // 6. Append-only review updates lastReviewedAt & nextReviewDate
    const reviewRes = await fetch(`${baseUrl}/api/care-plans/${created.id}/reviews`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        outcome: 'NO_CHANGES_REQUIRED',
        notes: 'Plan remains effective and aligned with service user goals.',
        nextReviewDate,
      }),
    });
    assert.equal(reviewRes.status, 201);
    const reviewed = (await reviewRes.json()).data.carePlan;
    assert.ok(reviewed.lastReviewedAt);
    assert.equal(String(reviewed.nextReviewDate).slice(0, 10), nextReviewDate);
    assert.equal(reviewed.reviews.length, 1);
    assert.equal(reviewed.reviews[0].resultingVersion, 2);

    // 7. Demo Admin blocked from mutations (403 DEMO_READ_ONLY)
    const demoEdit = await fetch(`${baseUrl}/api/care-plans/${created.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${demoAdminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expectedVersion: 2,
        changeReason: 'Demo edit attempt',
        title: 'Blocked',
      }),
    });
    assert.equal(demoEdit.status, 403);
    assert.equal((await demoEdit.json()).error.code, 'DEMO_READ_ONLY');

    // 8. Archive plan & verify content edit rejection (400 CANNOT_EDIT_ARCHIVED_PLAN)
    const archiveRes = await fetch(`${baseUrl}/api/care-plans/${created.id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'ARCHIVED' }),
    });
    assert.equal(archiveRes.status, 200);
    const archived = (await archiveRes.json()).data.carePlan;
    assert.equal(archived.status, 'ARCHIVED');
    assert.ok(archived.archivedAt);

    const editArchivedRes = await fetch(`${baseUrl}/api/care-plans/${created.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        expectedVersion: 2,
        changeReason: 'Attempt edit on archived plan',
        title: 'Blocked',
      }),
    });
    assert.equal(editArchivedRes.status, 400);
    assert.equal((await editArchivedRes.json()).error.code, 'CANNOT_EDIT_ARCHIVED_PLAN');
  });
});

