import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Section 1 Safe Delete Endpoints (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminId;
  let nurseToken;
  let demoAdminToken;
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

    const [adminRes, nurseRes, demoRes] = await Promise.all([
      api('/api/auth/login', {
        method: 'POST',
        body: {
          email: process.env.ADMIN_SEED_EMAIL,
          password: process.env.ADMIN_SEED_PASSWORD,
        },
      }),
      api('/api/auth/demo-login', { method: 'POST', body: { role: 'NURSE' } }),
      api('/api/auth/demo-login', { method: 'POST', body: { role: 'ADMIN' } }),
    ]);

    adminToken = adminRes.data.data.accessToken;
    adminId = adminRes.data.data.user.id;
    nurseToken = nurseRes.data.data.accessToken;
    demoAdminToken = demoRes.data.data.accessToken;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectPrisma();
  });

  it('deletes unlinked staff document & staff profile and blocks Demo/RBAC', async () => {
    const staffRes = await api('/api/staff', {
      method: 'POST',
      token: adminToken,
      body: {
        employeeCode: `EMP-DEL-${suffix}`,
        firstName: 'Delete',
        lastName: 'Target',
        email: `delete.staff.${suffix}@example.test`,
        jobTitle: 'Support Worker',
        employmentStatus: 'ACTIVE',
        startDate: '2026-12-01',
      },
    });
    assert.equal(staffRes.status, 201);
    const staffId = staffRes.data.data.staff.id;

    const docRes = await api(`/api/staff/${staffId}/documents`, {
      method: 'POST',
      token: adminToken,
      body: { documentType: 'DBS_CHECK', title: 'Temp Doc' },
    });
    assert.equal(docRes.status, 201);
    const docId = docRes.data.data.document.id;

    const demoBlocked = await api(`/api/staff/${staffId}`, {
      method: 'DELETE',
      token: demoAdminToken,
    });
    assert.equal(demoBlocked.status, 403);

    const nurseBlocked = await api(`/api/staff/${staffId}`, {
      method: 'DELETE',
      token: nurseToken,
    });
    assert.equal(nurseBlocked.status, 403);

    const delDoc = await api(`/api/staff/${staffId}/documents/${docId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delDoc.status, 200);

    const delStaff = await api(`/api/staff/${staffId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(delStaff.status, 200);
  });

  it('deletes unlinked vacancy/applicant, training course/record, compliance, action plan, and DRAFT policy', async () => {
    // Vacancy + Applicant
    const vacRes = await api('/api/recruitment/vacancies', {
      method: 'POST',
      token: adminToken,
      body: {
        vacancyCode: `VAC-DEL-${suffix}`,
        title: 'Temp Vacancy',
        description: 'Temp vacancy for delete test',
        hiringManagerId: adminId,
      },
    });
    assert.equal(vacRes.status, 201);
    const vacId = vacRes.data.data.vacancy.id;

    const appRes = await api(`/api/recruitment/vacancies/${vacId}/applicants`, {
      method: 'POST',
      token: adminToken,
      body: {
        firstName: 'Temp',
        lastName: 'Applicant',
        email: `temp.app.${suffix}@example.test`,
      },
    });
    assert.equal(appRes.status, 201);
    const appId = appRes.data.data.applicant.id;

    const vacWithApps = await api(`/api/recruitment/vacancies/${vacId}`, {
      method: 'DELETE',
      token: adminToken,
    });
    assert.equal(vacWithApps.status, 409);

    assert.equal(
      (await api(`/api/recruitment/applicants/${appId}`, { method: 'DELETE', token: adminToken })).status,
      200
    );
    assert.equal(
      (await api(`/api/recruitment/vacancies/${vacId}`, { method: 'DELETE', token: adminToken })).status,
      200
    );

    // Training Course
    const crsRes = await api('/api/training/courses', {
      method: 'POST',
      token: adminToken,
      body: { code: `CRS-DEL-${suffix}`, title: 'Temp Course' },
    });
    assert.equal(crsRes.status, 201);
    assert.equal(
      (await api(`/api/training/courses/${crsRes.data.data.course.id}`, { method: 'DELETE', token: adminToken })).status,
      200
    );

    // Compliance
    const cmpRes = await api('/api/compliance', {
      method: 'POST',
      token: adminToken,
      body: {
        complianceRef: `CMP-DEL-${suffix}`,
        scope: 'ORGANIZATION',
        category: 'Safety',
        title: 'Temp Compliance',
        dueDate: '2026-12-30',
        ownerUserId: adminId,
      },
    });
    assert.equal(cmpRes.status, 201);
    assert.equal(
      (await api(`/api/compliance/${cmpRes.data.data.complianceRecord.id}`, { method: 'DELETE', token: adminToken })).status,
      200
    );

    // Action Plan
    const actRes = await api('/api/action-plans', {
      method: 'POST',
      token: adminToken,
      body: {
        actionRef: `ACT-DEL-${suffix}`,
        title: 'Temp Action Plan',
        description: 'Temp description for delete test',
        sourceModule: 'GENERAL',
        dueDate: '2026-12-30',
        ownerId: adminId,
      },
    });
    assert.equal(actRes.status, 201);
    assert.equal(
      (await api(`/api/action-plans/${actRes.data.data.actionPlan.id}`, { method: 'DELETE', token: adminToken })).status,
      200
    );

    // Draft Policy
    const polRes = await api('/api/policies', {
      method: 'POST',
      token: adminToken,
      body: {
        policyCode: `POL-DEL-${suffix}`,
        title: 'Temp Draft Policy',
        category: 'Governance',
        reviewDate: '2027-01-30',
        ownerId: adminId,
        contentText: 'Draft policy content for safe delete test verification.',
      },
    });
    assert.equal(polRes.status, 201);
    assert.equal(
      (await api(`/api/policies/${polRes.data.data.policy.id}`, { method: 'DELETE', token: adminToken })).status,
      200
    );
  });
});

