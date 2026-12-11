import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Phase 3.3 Risk Assessments (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let nurseToken;
  let workerToken;
  let demoAdminToken;
  let serviceUserId;
  const createdIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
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

    nurseToken = (
      await (
        await fetch(`${baseUrl}/api/auth/demo-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'NURSE' }),
        })
      ).json()
    ).data.accessToken;

    workerToken = (
      await (
        await fetch(`${baseUrl}/api/auth/demo-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'CARE_WORKER' }),
        })
      ).json()
    ).data.accessToken;

    demoAdminToken = (
      await (
        await fetch(`${baseUrl}/api/auth/demo-login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ role: 'ADMIN' }),
        })
      ).json()
    ).data.accessToken;

    const suRes = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referenceCode: `SU-RA-${suffix}`,
        firstName: 'Risk',
        lastName: 'Client',
        dateOfBirth: '1952-07-12',
        addressLine1: '1 Risk Lane',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Kin',
        emergencyContactPhone: '07700900333',
        emergencyContactRel: 'Child',
      }),
    });
    serviceUserId = (await suRes.json()).data.serviceUser.id;
  });

  after(async () => {
    if (prisma) {
      if (createdIds.length > 0) {
        await prisma.riskAssessment.deleteMany({ where: { id: { in: createdIds } } });
      }
      if (serviceUserId) {
        await prisma.serviceUser.deleteMany({ where: { id: serviceUserId } });
      }
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('creates, edits with 409 concurrency, adds control actions, transitions status, enforces archive lock, CARE_WORKER & Demo RBAC', async () => {
    const createRes = await fetch(`${baseUrl}/api/risk-assessments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        assessmentRef: `RA-TEST-${suffix}`,
        serviceUserId,
        category: 'Falls & Mobility',
        title: 'Staircase Falls Risk',
        hazardDescription: 'Unsteady gait when ascending stairs.',
        riskLevel: 'HIGH',
        existingControls: 'Handrails installed on both sides.',
        responsibleUserId: adminUserId,
        assessedDate: '2026-12-01',
        nextReviewDate: '2030-06-01',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data.riskAssessment;
    createdIds.push(created.id);

    assert.equal(created.currentVersion, 1);
    assert.equal(created.likelihoodScore, null);
    assert.equal(created.severityScore, null);
    assert.equal(created.riskScore, null);
    assert.equal(created.versions.length, 1);

    // CARE_WORKER denied (403)
    const workerGet = await fetch(`${baseUrl}/api/risk-assessments/${created.id}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerGet.status, 403);

    // NURSE can fetch owners without email/passwordHash
    const ownersRes = await fetch(`${baseUrl}/api/risk-assessments/owners`, {
      headers: { Authorization: `Bearer ${nurseToken}` },
    });
    assert.equal(ownersRes.status, 200);
    const owners = (await ownersRes.json()).data.owners;
    assert.equal('email' in owners[0], false);

    // Edit v1 -> v2
    const editRes = await fetch(`${baseUrl}/api/risk-assessments/${created.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expectedVersion: 1,
        changeReason: 'Added supervision control',
        existingControls: 'Handrails installed + 1:1 supervision on stairs.',
      }),
    });
    assert.equal(editRes.status, 200);
    const edited = (await editRes.json()).data.riskAssessment;
    assert.equal(edited.currentVersion, 2);
    assert.equal(edited.versions.length, 2);

    // Stale expectedVersion -> 409 VERSION_CONFLICT
    const conflictRes = await fetch(`${baseUrl}/api/risk-assessments/${created.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        expectedVersion: 1,
        changeReason: 'Stale edit',
        title: 'Conflict',
      }),
    });
    assert.equal(conflictRes.status, 409);
    assert.equal((await conflictRes.json()).error.code, 'VERSION_CONFLICT');

    // Control action add & complete
    const actRes = await fetch(`${baseUrl}/api/risk-assessments/${created.id}/actions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        description: 'Fit non-slip stair treads',
        ownerUserId: adminUserId,
        dueDate: '2030-01-15',
      }),
    });
    assert.equal(actRes.status, 201);
    const actionId = (await actRes.json()).data.riskAssessment.actions[0].id;

    const compRes = await fetch(
      `${baseUrl}/api/risk-assessments/${created.id}/actions/${actionId}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'COMPLETED' }),
      }
    );
    assert.equal(compRes.status, 200);
    assert.equal((await compRes.json()).data.riskAssessment.actions[0].status, 'COMPLETED');

    // Demo write blocked (403 DEMO_READ_ONLY)
    const demoEdit = await fetch(`${baseUrl}/api/risk-assessments/${created.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${demoAdminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedVersion: 2, changeReason: 'Demo block', title: 'X' }),
    });
    assert.equal(demoEdit.status, 403);
    assert.equal((await demoEdit.json()).error.code, 'DEMO_READ_ONLY');

    // Archive & block edit
    const archRes = await fetch(`${baseUrl}/api/risk-assessments/${created.id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ARCHIVED' }),
    });
    assert.equal(archRes.status, 200);

    const editArch = await fetch(`${baseUrl}/api/risk-assessments/${created.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expectedVersion: 2, changeReason: 'Edit archived', title: 'Attempt Edit' }),
    });
    assert.equal(editArch.status, 400);
    assert.equal((await editArch.json()).error.code, 'CANNOT_EDIT_ARCHIVED_ASSESSMENT');
  });
});
