import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Deletes: care plan, risk assessment, audit, medication, forum topic (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let nurseToken;
  let adminId;
  let suId;
  const suffix = Date.now().toString().slice(-6);
  const leftovers = [];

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
    adminId = (await prisma.user.findUnique({ where: { email: process.env.ADMIN_SEED_EMAIL } })).id;
    const su = await prisma.serviceUser.findFirst({ where: { status: { not: 'ARCHIVED' } }, select: { id: true } });
    assert.ok(su, 'needs at least one service user');
    suId = su.id;
  });

  after(async () => {
    for (const fn of leftovers.reverse()) await fn().catch(() => {});
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  const day = new Date('2026-12-01');

  function carePlan(status) {
    return prisma.carePlan.create({
      data: {
        planReference: `CP-DEL-${status}-${suffix}`,
        serviceUserId: suId,
        title: 'Temp plan',
        domain: 'GENERAL',
        summary: 's',
        goals: 'g',
        supportNeeds: 'n',
        status,
        startDate: day,
        nextReviewDate: day,
        leadOwnerId: adminId,
        createdById: adminId,
      },
    });
  }

  it('deletes a DRAFT care plan and refuses an ACTIVE one', async () => {
    const draft = await carePlan('DRAFT');
    assert.equal((await api(`/api/care-plans/${draft.id}`, { method: 'DELETE', token: nurseToken })).status, 403);
    const del = await api(`/api/care-plans/${draft.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    assert.equal(await prisma.carePlan.count({ where: { id: draft.id } }), 0);

    const active = await carePlan('ACTIVE');
    leftovers.push(() => prisma.carePlan.delete({ where: { id: active.id } }));
    const locked = await api(`/api/care-plans/${active.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(locked.status, 409);
  });

  function risk(status) {
    return prisma.riskAssessment.create({
      data: {
        assessmentRef: `RA-DEL-${status}-${suffix}`,
        serviceUserId: suId,
        category: 'FALLS',
        title: 'Temp risk',
        hazardDescription: 'h',
        riskLevel: 'LOW',
        existingControls: 'c',
        responsibleUserId: adminId,
        status,
        assessedDate: day,
        nextReviewDate: day,
        createdById: adminId,
      },
    });
  }

  it('deletes a DRAFT risk assessment and refuses an ACTIVE one', async () => {
    const draft = await risk('DRAFT');
    const del = await api(`/api/risk-assessments/${draft.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    assert.equal(await prisma.riskAssessment.count({ where: { id: draft.id } }), 0);

    const active = await risk('ACTIVE');
    leftovers.push(() => prisma.riskAssessment.delete({ where: { id: active.id } }));
    const locked = await api(`/api/risk-assessments/${active.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(locked.status, 409);
  });

  function audit(status) {
    return prisma.auditRecord.create({
      data: {
        auditRef: `AU-DEL-${status}-${suffix}`,
        title: 'Temp audit',
        auditType: 'GENERAL',
        auditDate: day,
        status,
        auditorId: adminId,
        createdById: adminId,
      },
    });
  }

  it('deletes a PLANNED audit and refuses an IN_PROGRESS one', async () => {
    const planned = await audit('PLANNED');
    assert.equal((await api(`/api/audits/${planned.id}`, { method: 'DELETE', token: nurseToken })).status, 403);
    const del = await api(`/api/audits/${planned.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    assert.equal(await prisma.auditRecord.count({ where: { id: planned.id } }), 0);

    const started = await audit('IN_PROGRESS');
    leftovers.push(() => prisma.auditRecord.delete({ where: { id: started.id } }));
    const locked = await api(`/api/audits/${started.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(locked.status, 409);
  });

  it('deletes a medication with no records and refuses one with a review', async () => {
    const make = () =>
      prisma.medicationRecord.create({
        data: {
          serviceUserId: suId,
          medicationName: `Temp med ${suffix}`,
          dose: '1 tab',
          route: 'ORAL',
          frequency: 'Daily',
          startDate: day,
          createdById: adminId,
        },
      });
    const empty = await make();
    const del = await api(`/api/medications/${empty.id}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    assert.equal(await prisma.medicationRecord.count({ where: { id: empty.id } }), 0);

    const used = await make();
    const review = await api(`/api/medications/${used.id}/reviews`, {
      method: 'POST',
      token: adminToken,
      body: { outcome: 'CONTINUE', notes: 'Review ok' },
    });
    leftovers.push(async () => {
      await prisma.medicationReview.deleteMany({ where: { medicationRecordId: used.id } });
      await prisma.medicationRecord.delete({ where: { id: used.id } });
    });
    if (review.status === 201) {
      const locked = await api(`/api/medications/${used.id}`, { method: 'DELETE', token: adminToken });
      assert.equal(locked.status, 409);
      assert.equal(locked.data.error.code, 'MEDICATION_HAS_RECORDS');
    } else {
      assert.fail(`review create failed: ${review.status} ${JSON.stringify(review.data)}`);
    }
  });

  it('lets a moderator delete a forum topic and hides it from the list', async () => {
    const created = await api('/api/forum/topics', {
      method: 'POST',
      token: adminToken,
      body: { title: `Temp topic ${suffix}`, body: 'Posted by mistake' },
    });
    assert.equal(created.status, 201);
    const topicId = created.data.data.topic.id;
    leftovers.push(async () => {
      await prisma.forumMessage.deleteMany({ where: { topicId } });
      await prisma.forumTopic.delete({ where: { id: topicId } });
    });

    assert.equal((await api(`/api/forum/topics/${topicId}`, { method: 'DELETE', token: nurseToken })).status, 403);
    const del = await api(`/api/forum/topics/${topicId}`, { method: 'DELETE', token: adminToken });
    assert.equal(del.status, 200);
    const msgs = await api(`/api/forum/topics/${topicId}/messages`, { token: adminToken });
    assert.equal(msgs.status, 404);
  });
});
