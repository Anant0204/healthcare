import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';
import { runAssignmentBackfill } from '../prisma/backfillAssignments.js';

describe('Batch 0: ServiceUserAssignment & Authoritative Access Control (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let nurseToken;
  let nurseUserId;
  let workerToken;
  let workerUserId;
  let secondWorkerId;
  let demoManagerToken;
  let serviceUserId;
  let legacyServiceUserId;
  const createdCarePlanIds = [];
  const createdAssignmentIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    assert.ok(prisma, 'DATABASE_URL must be configured');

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
    adminToken = (await adminRes.json()).data.accessToken;

    const nurseRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'NURSE' }),
    });
    const nurseBody = await nurseRes.json();
    nurseToken = nurseBody.data.accessToken;
    nurseUserId = nurseBody.data.user.id;

    const workerRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'CARE_WORKER' }),
    });
    const workerBody = await workerRes.json();
    workerToken = workerBody.data.accessToken;
    workerUserId = workerBody.data.user.id;

    const demoMgrRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'CARE_MANAGER' }),
    });
    demoManagerToken = (await demoMgrRes.json()).data.accessToken;

    // Create a second temporary CARE_WORKER user to verify Option A (multiple workers per ServiceUser)
    const workerRole = await prisma.role.findUnique({ where: { name: 'CARE_WORKER' } });
    const tempHash = await bcrypt.hash('TempWorkerPass123!', 10);
    const secondWorker = await prisma.user.create({
      data: {
        email: `worker2.${suffix}@beaumontridge.test`,
        passwordHash: tempHash,
        firstName: 'Second',
        lastName: 'Worker',
        isActive: true,
        roleId: workerRole.id,
      },
    });
    secondWorkerId = secondWorker.id;

    // Create two ServiceUsers: one for assignment tests, one for legacy fallback test
    for (const [idx, ref] of [
      [0, `SU-ASN-${suffix}`],
      [1, `SU-LEG-${suffix}`],
    ]) {
      const suRes = await fetch(`${baseUrl}/api/service-users`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          referenceCode: ref,
          firstName: idx === 0 ? 'Assigned' : 'Legacy',
          lastName: 'Client',
          dateOfBirth: '1955-03-20',
          addressLine1: '10 Care Road',
          city: 'London',
          postcode: 'SW1A 1AA',
          emergencyContactName: 'Emergency Contact',
          emergencyContactPhone: '07700900222',
          emergencyContactRel: 'Sibling',
        }),
      });
      assert.equal(suRes.status, 201);
      const suId = (await suRes.json()).data.serviceUser.id;
      if (idx === 0) serviceUserId = suId;
      else legacyServiceUserId = suId;
    }
  });

  after(async () => {
    if (prisma) {
      if (createdCarePlanIds.length > 0) {
        await prisma.carePlan.deleteMany({ where: { id: { in: createdCarePlanIds } } });
      }
      if (createdAssignmentIds.length > 0) {
        await prisma.serviceUserAssignment.deleteMany({
          where: { id: { in: createdAssignmentIds } },
        });
      }
      // Also remove any backfill-created assignments for our test ServiceUsers
      const testSuIds = [serviceUserId, legacyServiceUserId].filter(Boolean);
      if (testSuIds.length > 0) {
        await prisma.serviceUserAssignment.deleteMany({
          where: { serviceUserId: { in: testSuIds } },
        });
        await prisma.serviceUser.deleteMany({ where: { id: { in: testSuIds } } });
      }
      if (secondWorkerId) {
        await prisma.user.deleteMany({ where: { id: secondWorkerId } });
      }
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('enforces RBAC and Demo read-only on /api/assignments', async () => {
    const nurseRes = await fetch(`${baseUrl}/api/assignments`, {
      headers: { Authorization: `Bearer ${nurseToken}` },
    });
    assert.equal(nurseRes.status, 403);

    const workerRes = await fetch(`${baseUrl}/api/assignments`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerRes.status, 403);

    const demoPost = await fetch(`${baseUrl}/api/assignments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${demoManagerToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ serviceUserId, userId: workerUserId }),
    });
    assert.equal(demoPost.status, 403);
    assert.equal((await demoPost.json()).error.code, 'DEMO_READ_ONLY');
  });

  it('rejects ineligible roles and duplicate active pairs, allows multiple workers, and enforces authoritative revocation', async () => {
    // 1. Reject assigning a NURSE as support worker
    const badRoleRes = await fetch(`${baseUrl}/api/assignments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ serviceUserId, userId: nurseUserId }),
    });
    assert.equal(badRoleRes.status, 400);
    assert.equal((await badRoleRes.json()).error.code, 'INELIGIBLE_ASSIGNMENT_USER');

    // 2. Assign worker 1 and worker 2 to same ServiceUser (Option A)
    const a1Res = await fetch(`${baseUrl}/api/assignments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ serviceUserId, userId: workerUserId }),
    });
    assert.equal(a1Res.status, 201);
    const a1 = (await a1Res.json()).data.assignment;
    createdAssignmentIds.push(a1.id);
    assert.equal(a1.isActive, true);
    assert.equal(a1.assignmentSource, 'MANUAL');

    const a2Res = await fetch(`${baseUrl}/api/assignments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ serviceUserId, userId: secondWorkerId }),
    });
    assert.equal(a2Res.status, 201);
    createdAssignmentIds.push((await a2Res.json()).data.assignment.id);

    // 3. Duplicate active assignment for (serviceUserId, workerUserId) -> 409
    const dupRes = await fetch(`${baseUrl}/api/assignments`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ serviceUserId, userId: workerUserId }),
    });
    assert.equal(dupRes.status, 409);
    assert.equal((await dupRes.json()).error.code, 'DUPLICATE_ACTIVE_ASSIGNMENT');

    // 4. Create DRAFT and ACTIVE Care Plans for serviceUserId (with leadOwnerId = workerUserId)
    const createDraftRes = await fetch(`${baseUrl}/api/care-plans`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planReference: `CP-DRAFT-${suffix}`,
        serviceUserId,
        title: 'Draft Plan',
        domain: 'Mobility',
        summary: 'Draft summary text',
        goals: 'Draft goals text',
        supportNeeds: 'Draft support needs',
        startDate: '2026-12-01',
        nextReviewDate: '2030-06-01',
        leadOwnerId: workerUserId,
      }),
    });
    assert.equal(createDraftRes.status, 201);
    const draftPlanId = (await createDraftRes.json()).data.carePlan.id;
    createdCarePlanIds.push(draftPlanId);

    const createActiveRes = await fetch(`${baseUrl}/api/care-plans`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planReference: `CP-ACT-${suffix}`,
        serviceUserId,
        title: 'Active Plan',
        domain: 'Personal Care',
        summary: 'Active summary text',
        goals: 'Active goals text',
        supportNeeds: 'Active support needs',
        startDate: '2026-12-01',
        nextReviewDate: '2030-06-01',
        leadOwnerId: workerUserId,
      }),
    });
    assert.equal(createActiveRes.status, 201);
    const activePlanId = (await createActiveRes.json()).data.carePlan.id;
    createdCarePlanIds.push(activePlanId);

    await fetch(`${baseUrl}/api/care-plans/${activePlanId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'ACTIVE' }),
    });

    // 5. With active assignment: CARE_WORKER CAN view ACTIVE plan, CANNOT view DRAFT plan
    const workerActiveGet = await fetch(`${baseUrl}/api/care-plans/${activePlanId}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerActiveGet.status, 200);

    const workerDraftGet = await fetch(`${baseUrl}/api/care-plans/${draftPlanId}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerDraftGet.status, 403);

    // 6. Revoke assignment -> CARE_WORKER is DENIED (403) even though leadOwnerId === workerUserId!
    const revokeRes = await fetch(`${baseUrl}/api/assignments/${a1.id}/revoke`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(revokeRes.status, 200);
    const revoked = (await revokeRes.json()).data.assignment;
    assert.equal(revoked.isActive, false);
    assert.ok(revoked.endsAt);

    const afterRevokeGet = await fetch(`${baseUrl}/api/care-plans/${activePlanId}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(afterRevokeGet.status, 403);

    const afterRevokeList = await fetch(
      `${baseUrl}/api/care-plans?serviceUserId=${serviceUserId}`,
      { headers: { Authorization: `Bearer ${workerToken}` } }
    );
    assert.equal(afterRevokeList.status, 200);
    assert.equal((await afterRevokeList.json()).data.items.length, 0);
  });

  it('legacy leadOwnerId fallback works only when no assignment exists, and backfill is idempotent', async () => {
    const legacyPlanRes = await fetch(`${baseUrl}/api/care-plans`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        planReference: `CP-LEG-${suffix}`,
        serviceUserId: legacyServiceUserId,
        title: 'Legacy Fallback Plan',
        domain: 'Nutrition',
        summary: 'Legacy summary text',
        goals: 'Legacy goals text',
        supportNeeds: 'Legacy support needs',
        startDate: '2026-12-01',
        nextReviewDate: '2030-06-01',
        leadOwnerId: workerUserId,
      }),
    });
    assert.equal(legacyPlanRes.status, 201);
    const legacyPlanId = (await legacyPlanRes.json()).data.carePlan.id;
    createdCarePlanIds.push(legacyPlanId);

    await fetch(`${baseUrl}/api/care-plans/${legacyPlanId}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'ACTIVE' }),
    });

    // Zero assignments exist for legacyServiceUserId -> legacy fallback grants access
    const legacyGet = await fetch(`${baseUrl}/api/care-plans/${legacyPlanId}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(legacyGet.status, 200);

    // Run backfill: inserts MIGRATION_BACKFILL for legacyServiceUserId, skips revoked serviceUserId
    const bf1 = await runAssignmentBackfill(prisma);
    assert.equal(bf1.isComplete, true);
    assert.equal(bf1.insertedCount, 1);
    assert.equal(bf1.duplicateActivePairCount, 0);

    // Re-run backfill: idempotent (0 inserted, alreadyExisting >= 2)
    const bf2 = await runAssignmentBackfill(prisma);
    assert.equal(bf2.isComplete, true);
    assert.equal(bf2.insertedCount, 0);
    assert.ok(bf2.alreadyExistingCount >= 2);
  });
});

