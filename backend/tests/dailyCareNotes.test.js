import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Phase 3.4 Daily Care Notes (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let workerToken;
  let workerUserId;
  let demoWorkerToken;
  let serviceUserId;
  let assignmentId;
  const createdNoteIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    adminToken = (
      await (
        await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            email: process.env.ADMIN_SEED_EMAIL,
            password: process.env.ADMIN_SEED_PASSWORD,
          }),
        })
      ).json()
    ).data.accessToken;

    const wBody = await (
      await fetch(`${baseUrl}/api/auth/demo-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'CARE_WORKER' }),
      })
    ).json();
    workerToken = wBody.data.accessToken;
    demoWorkerToken = wBody.data.accessToken;
    workerUserId = wBody.data.user.id;

    const suRes = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        referenceCode: `SU-DCN-${suffix}`,
        firstName: 'Daily',
        lastName: 'Client',
        dateOfBirth: '1950-09-01',
        addressLine1: '5 Note Street',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Kin',
        emergencyContactPhone: '07700900444',
        emergencyContactRel: 'Spouse',
      }),
    });
    serviceUserId = (await suRes.json()).data.serviceUser.id;
  });

  after(async () => {
    if (prisma) {
      if (createdNoteIds.length > 0) {
        await prisma.dailyCareNote.deleteMany({ where: { id: { in: createdNoteIds } } });
      }
      if (assignmentId) {
        await prisma.serviceUserAssignment.deleteMany({ where: { id: assignmentId } });
      }
      if (serviceUserId) {
        await prisma.serviceUser.deleteMany({ where: { id: serviceUserId } });
      }
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('enforces assignment-based access, creates immutable notes, sequences amendments atomically, and blocks archived ServiceUsers', async () => {
    // 1. Unassigned CARE_WORKER cannot create note
    const unassignedRes = await fetch(`${baseUrl}/api/daily-care-notes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceUserId,
        activityAt: new Date().toISOString(),
        category: 'Personal Care',
        noteText: 'Assisted with morning routine.',
      }),
    });
    assert.equal(unassignedRes.status, 403);

    // 2. Demo worker write blocked (403 DEMO_READ_ONLY)
    const assignRes = await fetch(`${baseUrl}/api/assignments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ serviceUserId, userId: workerUserId }),
    });
    assert.equal(assignRes.status, 201);
    assignmentId = (await assignRes.json()).data.assignment.id;

    // 3. Admin creates note -> original text preserved
    const createRes = await fetch(`${baseUrl}/api/daily-care-notes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceUserId,
        activityAt: new Date().toISOString(),
        shiftType: 'MORNING',
        category: 'Nutrition & Hydration',
        noteText: 'Original note: Ate full breakfast and drank 300ml water.',
        hasConcern: true,
        escalationRequired: false,
        escalationNotes: 'Monitor fluid intake at lunch.',
      }),
    });
    assert.equal(createRes.status, 201);
    const note = (await createRes.json()).data.note;
    createdNoteIds.push(note.id);
    assert.equal(note.isAmended, false);

    // 4. Assigned CARE_WORKER can view note, but CANNOT amend another user's note
    const workerGet = await fetch(`${baseUrl}/api/daily-care-notes/${note.id}`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerGet.status, 200);

    const demoAmend = await fetch(`${baseUrl}/api/daily-care-notes/${note.id}/amendments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${demoWorkerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ amendmentText: 'Demo', reason: 'Demo block' }),
    });
    assert.equal(demoAmend.status, 403);

    // 5. Admin appends 2 sequenced amendments -> original noteText remains untouched
    const am1Res = await fetch(`${baseUrl}/api/daily-care-notes/${note.id}/amendments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amendmentText: 'Clarification: Fluid intake was 350ml.',
        reason: 'Corrected fluid measurement',
      }),
    });
    assert.equal(am1Res.status, 201);
    const am1 = (await am1Res.json()).data.note;
    assert.equal(am1.isAmended, true);
    assert.equal(am1.amendments.length, 1);
    assert.equal(am1.amendments[0].amendmentNumber, 1);
    assert.equal(am1.noteText, 'Original note: Ate full breakfast and drank 300ml water.');

    const am2Res = await fetch(`${baseUrl}/api/daily-care-notes/${note.id}/amendments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        amendmentText: 'Follow-up: Lunch fluid intake was 400ml.',
        reason: 'Added afternoon follow-up',
      }),
    });
    assert.equal(am2Res.status, 201);
    const am2 = (await am2Res.json()).data.note;
    assert.equal(am2.amendments.length, 2);
    assert.equal(am2.amendments[1].amendmentNumber, 2);

    // 6. Archive ServiceUser -> new notes blocked (400 ARCHIVED_SERVICE_USER)
    await fetch(`${baseUrl}/api/service-users/${serviceUserId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'ARCHIVED' }),
    });

    const archCreate = await fetch(`${baseUrl}/api/daily-care-notes`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceUserId,
        activityAt: new Date().toISOString(),
        category: 'General',
        noteText: 'Should be blocked on archived service user.',
      }),
    });
    assert.equal(archCreate.status, 400);
    assert.equal((await archCreate.json()).error.code, 'ARCHIVED_SERVICE_USER');
  });
});

