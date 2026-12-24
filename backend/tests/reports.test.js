import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';
import { REPORT_DEFINITIONS } from '../src/services/reportService.js';

describe('Reports Module End-to-End (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let managerToken;
  let nurseToken;
  let workerToken;
  let demoAdminToken;
  let workerUserId;
  let nurseUserId;

  const suffix = Date.now().toString().slice(-6);
  let assignedSuId;
  let unassignedSuId;
  let assignedCarePlanId;
  let unassignedCarePlanId;
  let medId;
  let marAdminId;

  async function api(path, { method = 'GET', token, body } = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const text = await res.text();
    let data = null;
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
    return { status: res.status, headers: res.headers, data };
  }

  before(async () => {
    prisma = getPrismaClient();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });

    const [adminRes, mgrRes, nurseRes, workerRes, demoRes] = await Promise.all([
      api('/api/auth/login', {
        method: 'POST',
        body: {
          email: process.env.ADMIN_SEED_EMAIL,
          password: process.env.ADMIN_SEED_PASSWORD,
        },
      }),
      api('/api/auth/demo-login', { method: 'POST', body: { role: 'CARE_MANAGER' } }),
      api('/api/auth/demo-login', { method: 'POST', body: { role: 'NURSE' } }),
      api('/api/auth/demo-login', { method: 'POST', body: { role: 'CARE_WORKER' } }),
      api('/api/auth/demo-login', { method: 'POST', body: { role: 'ADMIN' } }),
    ]);

    adminToken = adminRes.data.data.accessToken;
    managerToken = mgrRes.data.data.accessToken;
    nurseToken = nurseRes.data.data.accessToken;
    nurseUserId = nurseRes.data.data.user.id;
    workerToken = workerRes.data.data.accessToken;
    workerUserId = workerRes.data.data.user.id;
    demoAdminToken = demoRes.data.data.accessToken;

    // Create two isolated service users: one assigned to CARE_WORKER, one unassigned
    const su1 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-REP1-${suffix}`,
        firstName: 'ReportAssigned',
        lastName: 'Client',
        dateOfBirth: new Date('1955-01-01T00:00:00.000Z'),
        addressLine1: '1 Test Road',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Kin One',
        emergencyContactPhone: '07700900001',
        emergencyContactRel: 'Sibling',
        status: 'ACTIVE',
        createdById: nurseUserId,
        updatedById: nurseUserId,
      },
    });
    assignedSuId = su1.id;

    const su2 = await prisma.serviceUser.create({
      data: {
        referenceCode: `SU-REP2-${suffix}`,
        firstName: 'ReportUnassigned',
        lastName: 'Client',
        dateOfBirth: new Date('1958-01-01T00:00:00.000Z'),
        addressLine1: '2 Test Road',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Kin Two',
        emergencyContactPhone: '07700900002',
        emergencyContactRel: 'Sibling',
        status: 'ACTIVE',
        createdById: nurseUserId,
        updatedById: nurseUserId,
      },
    });
    unassignedSuId = su2.id;

    await prisma.serviceUserAssignment.create({
      data: {
        serviceUserId: assignedSuId,
        userId: workerUserId,
        assignedById: nurseUserId,
        assignmentSource: 'MANUAL',
        isActive: true,
      },
    });

    const cp1 = await prisma.carePlan.create({
      data: {
        planReference: `CP-REP1-${suffix}`,
        serviceUserId: assignedSuId,
        title: `=FormulaTest Plan ${suffix}`,
        domain: 'Mobility',
        summary: 'Assigned care plan for report testing.',
        goals: 'Safe support',
        supportNeeds: 'Prompting',
        status: 'ACTIVE',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        nextReviewDate: new Date('2027-01-01T00:00:00.000Z'),
        leadOwnerId: nurseUserId,
        createdById: nurseUserId,
        updatedById: nurseUserId,
      },
    });
    assignedCarePlanId = cp1.id;

    const cp2 = await prisma.carePlan.create({
      data: {
        planReference: `CP-REP2-${suffix}`,
        serviceUserId: unassignedSuId,
        title: `Unassigned Secret Plan ${suffix}`,
        domain: 'Clinical',
        summary: 'Unassigned care plan.',
        goals: 'Clinical stability',
        supportNeeds: 'Nurse review',
        status: 'ACTIVE',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        nextReviewDate: new Date('2027-01-01T00:00:00.000Z'),
        leadOwnerId: nurseUserId,
        createdById: nurseUserId,
        updatedById: nurseUserId,
      },
    });
    unassignedCarePlanId = cp2.id;

    const med = await prisma.medicationRecord.create({
      data: {
        serviceUserId: assignedSuId,
        medicationName: `RepMed-${suffix}`,
        dose: '10mg',
        route: 'Oral',
        frequency: 'Once daily',
        isPrn: false,
        status: 'ACTIVE',
        startDate: new Date('2026-12-01T00:00:00.000Z'),
        createdById: nurseUserId,
        updatedById: nurseUserId,
      },
    });
    medId = med.id;

    const mar = await prisma.medicationAdministration.create({
      data: {
        medicationRecordId: medId,
        serviceUserId: assignedSuId,
        medicationNameSnapshot: med.medicationName,
        doseSnapshot: med.dose,
        routeSnapshot: med.route,
        frequencySnapshot: med.frequency,
        isPrnSnapshot: false,
        administeredAt: new Date('2026-12-10T09:00:00.000Z'),
        outcome: 'OMITTED',
        outcomeReason: 'Fasting prior to blood test',
        administeredById: nurseUserId,
      },
    });
    marAdminId = mar.id;
  });

  after(async () => {
    if (marAdminId) {
      await prisma.medicationAdministration.deleteMany({ where: { id: marAdminId } });
    }
    if (medId) {
      await prisma.medicationRecord.deleteMany({ where: { id: medId } });
    }
    if (assignedCarePlanId || unassignedCarePlanId) {
      await prisma.carePlan.deleteMany({
        where: { id: { in: [assignedCarePlanId, unassignedCarePlanId].filter(Boolean) } },
      });
    }
    if (assignedSuId || unassignedSuId) {
      await prisma.serviceUserAssignment.deleteMany({
        where: { serviceUserId: { in: [assignedSuId, unassignedSuId].filter(Boolean) } },
      });
      await prisma.serviceUser.deleteMany({
        where: { id: { in: [assignedSuId, unassignedSuId].filter(Boolean) } },
      });
    }
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectPrisma();
  });

  it('rejects unauthenticated requests with 401 and filters catalog by role permissions', async () => {
    const unauth = await api('/api/reports');
    assert.equal(unauth.status, 401);

    const adminCat = await api('/api/reports', { token: adminToken });
    assert.equal(adminCat.status, 200);
    assert.equal(adminCat.data.data.reports.length, 29);

    const managerCat = await api('/api/reports', { token: managerToken });
    assert.equal(managerCat.status, 200);
    assert.equal(managerCat.data.data.reports.length, 29);

    const nurseCat = await api('/api/reports', { token: nurseToken });
    assert.equal(nurseCat.status, 200);
    assert.ok(nurseCat.data.data.reports.some((r) => r.key === 'medication-administration'));
    assert.ok(!nurseCat.data.data.reports.some((r) => r.key === 'staff-directory'));

    const workerCat = await api('/api/reports', { token: workerToken });
    assert.equal(workerCat.status, 200);
    assert.deepEqual(
      workerCat.data.data.reports.map((r) => r.key),
      ['care-plan-status', 'care-plan-reviews', 'daily-care-notes', 'food', 'weight', 'incidents', 'safeguarding']
    );
  });

  it('enforces backend RBAC (403) and CARE_WORKER assignment scoping', async () => {
    const workerStaff = await api('/api/reports/staff', { token: workerToken });
    assert.equal(workerStaff.status, 403);

    const workerMed = await api('/api/reports/medication', { token: workerToken });
    assert.equal(workerMed.status, 403);

    const nurseAudit = await api('/api/reports/audits', { token: nurseToken });
    assert.equal(nurseAudit.status, 403);

    const workerCp = await api(`/api/reports/care-plans?search=${suffix}`, { token: workerToken });
    assert.equal(workerCp.status, 200);
    const refs = workerCp.data.data.items.map((i) => i.planReference);
    assert.ok(refs.includes(`CP-REP1-${suffix}`));
    assert.ok(!refs.includes(`CP-REP2-${suffix}`));
  });

  it('runs all 25 reports cleanly for ADMIN and supports filters, pagination, and Demo read-only access', async () => {
    for (const def of REPORT_DEFINITIONS) {
      const res = await api(`/api/reports/run/${def.key}?page=1&limit=5`, { token: adminToken });
      assert.equal(res.status, 200, `Expected 200 for ${def.key}`);
      assert.equal(res.data.data.report.key, def.key);
      assert.ok(Array.isArray(res.data.data.summaryCards));
      assert.ok(Array.isArray(res.data.data.columns));
      assert.ok(Array.isArray(res.data.data.items));
      assert.equal(res.data.data.pagination.limit, 5);
    }

    // Demo read-only user can run and export authorized reports
    const demoRun = await api('/api/reports/run/staff-directory?page=1&limit=5', {
      token: demoAdminToken,
    });
    assert.equal(demoRun.status, 200);

    const demoExport = await api('/api/reports/export/staff-directory', {
      token: demoAdminToken,
    });
    assert.equal(demoExport.status, 200);
  });

  it('validates invalid date filters (400) and unknown report keys (404)', async () => {
    const badDate = await api('/api/reports/care-notes?dateFrom=not-a-date', { token: adminToken });
    assert.equal(badDate.status, 400);

    const badRange = await api('/api/reports/care-notes?dateFrom=2026-12-10&dateTo=2026-12-01', {
      token: adminToken,
    });
    assert.equal(badRange.status, 400);

    const unknown = await api('/api/reports/run/non-existent-report', { token: adminToken });
    assert.equal(unknown.status, 404);
  });

  it('filters MAR missed-administration accurately and exports safe CSV matching displayed data', async () => {
    const missedRes = await api(
      `/api/reports/medication?reportKey=missed-administration&serviceUserId=${assignedSuId}&isPrn=false`,
      { token: nurseToken }
    );
    assert.equal(missedRes.status, 200);
    assert.equal(missedRes.data.data.items.length, 1);
    assert.equal(missedRes.data.data.items[0].outcome, 'OMITTED');
    assert.equal(missedRes.data.data.items[0].regimenType, 'Scheduled');

    const csvRes = await api(`/api/reports/export/care-plan-status?search=${suffix}`, {
      token: adminToken,
    });
    assert.equal(csvRes.status, 200);
    assert.match(csvRes.headers.get('content-type'), /text\/csv/);
    assert.match(csvRes.data, /Care Plan Status Report/);
    assert.match(csvRes.data, new RegExp(`CP-REP1-${suffix}`));
    // Formula injection protection: '=FormulaTest Plan' must be prefixed with single quote
    assert.match(csvRes.data, /'=FormulaTest Plan/);
  });
});

