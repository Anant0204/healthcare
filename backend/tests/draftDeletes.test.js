import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Draft deletes: supervision, key worker report, maintenance (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let nurseToken;
  let staffId;
  const suffix = Date.now().toString().slice(-6);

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
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
    const [adminRes, nurseRes] = await Promise.all([
      api('/api/auth/login', {
        method: 'POST',
        body: { email: process.env.ADMIN_SEED_EMAIL, password: process.env.ADMIN_SEED_PASSWORD },
      }),
      api('/api/auth/demo-login', { method: 'POST', body: { role: 'NURSE' } }),
    ]);
    adminToken = adminRes.data.data.accessToken;
    nurseToken = nurseRes.data.data.accessToken;

    const staffRes = await api('/api/staff', {
      method: 'POST',
      token: adminToken,
      body: {
        employeeCode: `EMP-DD-${suffix}`,
        firstName: 'Draft',
        lastName: 'Delete',
        email: `draft.delete.${suffix}@example.test`,
        jobTitle: 'Support Worker',
        employmentStatus: 'ACTIVE',
        startDate: '2026-12-01',
      },
    });
    assert.equal(staffRes.status, 201);
    staffId = staffRes.data.data.staff.id;
  });

  after(async () => {
    if (staffId) {
      await prisma.staffSupervision.deleteMany({ where: { staffProfileId: staffId } });
      await prisma.staffProfile.deleteMany({ where: { id: staffId } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('deletes a DRAFT supervision and refuses a submitted one', async () => {
    const make = () =>
      api('/api/supervisions', {
        method: 'POST',
        token: adminToken,
        body: {
          staffProfileId: staffId,
          sessionType: 'SUPERVISION',
          sessionDate: '2026-12-01',
          discussionNotes: 'Draft created by mistake',
        },
      });
    const draft = await make();
    assert.equal(draft.status, 201);
    const draftId = draft.data.data.supervision.id;

    const nurseBlocked = await api(`/api/supervisions/${draftId}`, { method: 'DELETE', token: nurseToken });
    assert.equal(nurseBlocked.status, 403);

    const del = await api(`/api/supervisions/${draftId}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    assert.equal(await prisma.staffSupervision.count({ where: { id: draftId } }), 0);

    const submitted = await make();
    const submittedId = submitted.data.data.supervision.id;
    const sub = await api(`/api/supervisions/${submittedId}/submit`, { method: 'POST', token: adminToken });
    assert.equal(sub.status, 200);
    const locked = await api(`/api/supervisions/${submittedId}`, { method: 'DELETE', token: adminToken });
    assert.equal(locked.status, 409);
    assert.equal(locked.data.error.code, 'RECORD_LOCKED');
  });

  it('deletes a DRAFT key worker report and refuses a submitted one', async () => {
    const su = await prisma.serviceUser.findFirst({ where: { status: { not: 'ARCHIVED' } }, select: { id: true } });
    assert.ok(su, 'needs at least one service user');
    const make = () =>
      api('/api/key-worker-reports', {
        method: 'POST',
        token: adminToken,
        body: {
          serviceUserId: su.id,
          periodStart: '2026-11-01',
          periodEnd: '2026-11-30',
          healthAndWellbeing: 'Draft created by mistake',
        },
      });
    const draft = await make();
    assert.equal(draft.status, 201);
    const draftId = draft.data.data.report.id;

    const del = await api(`/api/key-worker-reports/${draftId}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    assert.equal(await prisma.keyWorkerReport.count({ where: { id: draftId } }), 0);

    const submitted = await make();
    const submittedId = submitted.data.data.report.id;
    const sub = await api(`/api/key-worker-reports/${submittedId}/submit`, { method: 'POST', token: adminToken });
    assert.equal(sub.status, 200);
    const locked = await api(`/api/key-worker-reports/${submittedId}`, { method: 'DELETE', token: adminToken });
    assert.equal(locked.status, 409);
    await prisma.keyWorkerReport.delete({ where: { id: submittedId } });
  });

  it('deletes an OPEN maintenance request and refuses an in-progress one', async () => {
    const make = () =>
      api('/api/maintenance', {
        method: 'POST',
        token: adminToken,
        body: { title: `Temp request ${suffix}`, description: 'Raised by mistake', priority: 'LOW' },
      });
    const open = await make();
    assert.equal(open.status, 201);
    const openId = open.data.data.item.id;
    const del = await api(`/api/maintenance/${openId}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    assert.equal(await prisma.maintenanceRequest.count({ where: { id: openId } }), 0);

    const busy = await make();
    const busyId = busy.data.data.item.id;
    const upd = await api(`/api/maintenance/${busyId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'IN_PROGRESS' },
    });
    assert.equal(upd.status, 200);
    const locked = await api(`/api/maintenance/${busyId}`, { method: 'DELETE', token: adminToken });
    assert.equal(locked.status, 409);
    await prisma.maintenanceRequest.delete({ where: { id: busyId } });
  });
});
