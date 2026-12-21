import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Round 2A: Maintenance Requests', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let workerToken;
  const createdIds = [];
  const createdUserIds = [];
  const suffix = Date.now().toString().slice(-6);

  before(async () => {
    prisma = getPrismaClient();
    assert.ok(prisma, 'DATABASE_URL must be configured');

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
        email: `m-admin-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Maint',
        lastName: 'Admin',
        roleId: adminRole.id,
      },
    });
    const worker = await prisma.user.create({
      data: {
        email: `m-worker-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Maint',
        lastName: 'Worker',
        roleId: workerRole.id,
      },
    });
    createdUserIds.push(admin.id, worker.id);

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
    workerToken = await login(worker.email);
  });

  after(async () => {
    if (createdIds.length) {
      await prisma.maintenanceRequest.deleteMany({ where: { id: { in: createdIds } } });
    }
    if (createdUserIds.length) {
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('creates, lists, rejects completion without notes (400), completes with notes, and blocks users without compliance:manage (403)', async () => {
    // Worker without compliance:manage -> 403
    const forbidden = await fetch(`${baseUrl}/api/maintenance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${workerToken}`,
      },
      body: JSON.stringify({
        title: 'Broken window',
        description: 'Latch is loose',
      }),
    });
    assert.equal(forbidden.status, 403);

    // Admin creates
    const createRes = await fetch(`${baseUrl}/api/maintenance`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        title: 'Leaking tap',
        location: 'Room 4',
        description: 'Hot water tap dripping',
        priority: 'HIGH',
      }),
    });
    assert.equal(createRes.status, 201);
    const created = (await createRes.json()).data.item;
    createdIds.push(created.id);
    assert.equal(created.status, 'OPEN');

    // List
    const listRes = await fetch(`${baseUrl}/api/maintenance`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(listRes.status, 200);
    const listItems = (await listRes.json()).data.items;
    assert.ok(listItems.some((i) => i.id === created.id));

    // Complete without notes -> 400
    const badComplete = await fetch(`${baseUrl}/api/maintenance/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ status: 'COMPLETED' }),
    });
    assert.equal(badComplete.status, 400);

    // Complete with notes -> completedAt set
    const okComplete = await fetch(`${baseUrl}/api/maintenance/${created.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        status: 'COMPLETED',
        completionNotes: 'Replaced washer and tested tap.',
      }),
    });
    assert.equal(okComplete.status, 200);
    const completed = (await okComplete.json()).data.item;
    assert.equal(completed.status, 'COMPLETED');
    assert.ok(completed.completedAt);
  });
});
