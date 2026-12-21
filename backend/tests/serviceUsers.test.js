import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Phase 3.1 Service User Management (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let nurseToken;
  let workerToken;
  let demoAdminToken;
  const createdIds = [];
  const testRef = `SU-TEST-${Date.now().toString().slice(-6)}`;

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

    // Authenticate real seeded accounts against PostgreSQL
    const adminRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: process.env.ADMIN_SEED_EMAIL,
        password: process.env.ADMIN_SEED_PASSWORD,
      }),
    });
    assert.equal(adminRes.status, 200);
    adminToken = (await adminRes.json()).data.accessToken;

    const nurseRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'NURSE' }),
    });
    assert.equal(nurseRes.status, 200);
    nurseToken = (await nurseRes.json()).data.accessToken;

    const workerRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'CARE_WORKER' }),
    });
    assert.equal(workerRes.status, 200);
    workerToken = (await workerRes.json()).data.accessToken;

    const demoAdminRes = await fetch(`${baseUrl}/api/auth/demo-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'ADMIN' }),
    });
    assert.equal(demoAdminRes.status, 200);
    demoAdminToken = (await demoAdminRes.json()).data.accessToken;
  });

  after(async () => {
    if (prisma && createdIds.length > 0) {
      await prisma.serviceUser.deleteMany({
        where: { id: { in: createdIds } },
      });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('rejects unauthenticated access (401); CARE_WORKER can view but not create service users', async () => {
    const unauth = await fetch(`${baseUrl}/api/service-users`);
    assert.equal(unauth.status, 401);

    const workerList = await fetch(`${baseUrl}/api/service-users`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerList.status, 200);

    const workerCreate = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${workerToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(workerCreate.status, 403);
  });

  it('validates invalid DOB and UK postcode with 400 VALIDATION_ERROR', async () => {
    const res = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        referenceCode: testRef,
        firstName: 'Test',
        lastName: 'Person',
        dateOfBirth: '2999-01-01',
        addressLine1: '10 Downing Street',
        city: 'London',
        postcode: 'INVALID',
        emergencyContactName: 'Jane Doe',
        emergencyContactPhone: '07700900123',
        emergencyContactRel: 'Sister',
      }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.error.code, 'VALIDATION_ERROR');
  });

  it('creates, lists, views, updates, archives/restores ServiceUser and prevents duplicates', async () => {
    // 1. Create
    const createRes = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        referenceCode: testRef.toLowerCase(),
        firstName: 'Eleanor',
        lastName: 'Vance',
        dateOfBirth: '1954-06-15',
        phone: '+44 20 7946 0100',
        addressLine1: '14 Beaumont Way',
        city: 'London',
        postcode: 'sw1a1aa',
        emergencyContactName: 'Arthur Vance',
        emergencyContactPhone: '+44 20 7946 0101',
        emergencyContactRel: 'Son',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data.serviceUser;
    createdIds.push(created.id);

    assert.equal(created.referenceCode, testRef);
    assert.equal(created.postcode, 'SW1A 1AA');
    assert.equal(created.status, 'ACTIVE');
    assert.equal(created.archivedAt, null);

    // 2. Duplicate referenceCode -> 409
    const dupRes = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        referenceCode: testRef,
        firstName: 'Another',
        lastName: 'Person',
        dateOfBirth: '1960-01-01',
        addressLine1: '1 High St',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Contact',
        emergencyContactPhone: '07700900000',
        emergencyContactRel: 'Friend',
      }),
    });
    assert.equal(dupRes.status, 409);
    assert.equal((await dupRes.json()).error.code, 'DUPLICATE_REFERENCE_CODE');

    // 3. List with search & pagination (ADMIN & NURSE can view; NURSE cannot create)
    const listRes = await fetch(
      `${baseUrl}/api/service-users?search=${encodeURIComponent(testRef)}&status=ACTIVE&page=1&limit=10`,
      { headers: { Authorization: `Bearer ${nurseToken}` } }
    );
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.data.items.length, 1);
    assert.equal(listBody.data.pagination.total, 1);

    const nurseCreate = await fetch(`${baseUrl}/api/service-users`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${nurseToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({}),
    });
    assert.equal(nurseCreate.status, 403);

    // 4. Demo Admin can view but cannot write (403 DEMO_READ_ONLY)
    const demoGet = await fetch(`${baseUrl}/api/service-users/${created.id}`, {
      headers: { Authorization: `Bearer ${demoAdminToken}` },
    });
    assert.equal(demoGet.status, 200);

    const demoPatch = await fetch(`${baseUrl}/api/service-users/${created.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${demoAdminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ city: 'Manchester' }),
    });
    assert.equal(demoPatch.status, 403);
    assert.equal((await demoPatch.json()).error.code, 'DEMO_READ_ONLY');

    // 5. Update details
    const updateRes = await fetch(`${baseUrl}/api/service-users/${created.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ city: 'Bristol' }),
    });
    assert.equal(updateRes.status, 200);
    const updated = (await updateRes.json()).data.serviceUser;
    assert.equal(updated.city, 'Bristol');
    assert.ok(updated.updatedBy);

    // 6. Dashboard activeClients reflects live DB count >= 1
    const dashRes = await fetch(`${baseUrl}/api/dashboard/summary`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(dashRes.status, 200);
    const dashBody = await dashRes.json();
    assert.equal(dashBody.data.widgets.activeClients.status, 'active');
    assert.ok(dashBody.data.widgets.activeClients.value >= 1);

    // 7. Archive & Restore
    const archiveRes = await fetch(`${baseUrl}/api/service-users/${created.id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'ARCHIVED' }),
    });
    assert.equal(archiveRes.status, 200);
    const archived = (await archiveRes.json()).data.serviceUser;
    assert.equal(archived.status, 'ARCHIVED');
    assert.ok(archived.archivedAt);

    const restoreRes = await fetch(`${baseUrl}/api/service-users/${created.id}/status`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ status: 'ACTIVE' }),
    });
    assert.equal(restoreRes.status, 200);
    const restored = (await restoreRes.json()).data.serviceUser;
    assert.equal(restored.status, 'ACTIVE');
    assert.equal(restored.archivedAt, null);
  });
});

