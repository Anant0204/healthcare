import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { disconnectPrisma, getPrismaClient } from '../src/config/prisma.js';
import { getRiskResult } from '../../frontend/src/utils/riskMatrix.js';
import { applyRiskMatrix } from '../src/utils/riskMatrix.js';

describe('Client updates (Live PostgreSQL)', () => {
  const suffix = Date.now().toString().slice(-7);
  const compliance = [];
  let server;
  let baseUrl;
  let prisma;
  let token;
  let adminId;
  let su;

  async function api(path, method = 'GET', body) {
    const res = await fetch(`${baseUrl}/api${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  }

  before(async () => {
    prisma = getPrismaClient();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
    const login = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: process.env.ADMIN_SEED_EMAIL, password: process.env.ADMIN_SEED_PASSWORD }),
    });
    const { data } = await login.json();
    token = data.accessToken;
    adminId = data.user.id;
    const created = await api('/service-users', 'POST', {
      referenceCode: `SU-CU-${suffix}`,
      firstName: 'Client',
      lastName: `Update${suffix}`,
      dateOfBirth: '1960-01-01',
      addressLine1: '1 Test Street',
      city: 'London',
      postcode: 'SW1A 1AA',
      emergencyContactName: 'Next Kin',
      emergencyContactPhone: '07123456789',
      emergencyContactRel: 'Sister',
      nhsNumber: '943 476 5919',
      doctorName: 'Dr Shah',
      doctorPhone: '02079460000',
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    su = created.body.data.serviceUser;
  });

  after(async () => {
    if (su) {
      const where = { serviceUserId: su.id };
      await prisma.foodNutritionRecord.deleteMany({ where });
      await prisma.incidentReport.deleteMany({ where });
      await prisma.riskAssessmentVersion.deleteMany({ where: { riskAssessment: where } });
      await prisma.riskAssessment.deleteMany({ where });
      await prisma.complianceRecord.deleteMany({ where: { id: { in: compliance } } });
      await prisma.serviceUser.delete({ where: { id: su.id } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('stores NHS details and care contacts', async () => {
    assert.equal(su.nhsNumber, '9434765919');
    assert.equal(su.doctorName, 'Dr Shah');
    assert.equal(su.dentistName, null);

    const bad = await api(`/service-users/${su.id}`, 'PATCH', { nhsNumber: '123' });
    assert.equal(bad.status, 400);

    // Updating one field must not clear the others.
    const ok = await api(`/service-users/${su.id}`, 'PATCH', { opticianName: 'City Opticians' });
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.serviceUser.opticianName, 'City Opticians');
    assert.equal(ok.body.data.serviceUser.nhsNumber, '9434765919');
  });

  it('uses the same risk matrix as the form', () => {
    for (let l = 1; l <= 5; l += 1) {
      for (let e = 1; e <= 5; e += 1) {
        const saved = applyRiskMatrix({ likelihoodScore: l, severityScore: e });
        assert.deepEqual({ score: saved.riskScore, level: saved.riskLevel }, getRiskResult(l, e));
      }
    }
  });

  it('works out the risk score and level when saving', async () => {
    const created = await api('/risk-assessments', 'POST', {
      assessmentRef: `RA-CU-${suffix}`,
      serviceUserId: su.id,
      category: 'Falls',
      title: 'Stairs',
      hazardDescription: 'Unsteady on stairs.',
      likelihoodScore: 4,
      severityScore: 1,
      riskLevel: 'HIGH', // ignored: the matrix decides
      existingControls: 'Handrails.',
      responsibleUserId: adminId,
      assessedDate: '2026-12-01',
      nextReviewDate: '2030-06-01',
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const ra = created.body.data.riskAssessment;
    assert.equal(ra.riskScore, 4);
    assert.equal(ra.riskLevel, 'LOW_MEDIUM');

    const updated = await api(`/risk-assessments/${ra.id}`, 'PATCH', {
      expectedVersion: 1,
      changeReason: 'Condition changed',
      severityScore: 5,
    });
    assert.equal(updated.status, 200, JSON.stringify(updated.body));
    assert.equal(updated.body.data.riskAssessment.riskScore, 20);
    assert.equal(updated.body.data.riskAssessment.riskLevel, 'HIGH');

    const report = await api(`/reports/run/risk-assessments?serviceUserId=${su.id}`);
    assert.equal(report.body.data.items[0].riskScore, 20);
  });

  it('keeps food, fluid and weight in separate logs', async () => {
    const add = async (body) => {
      const res = await api('/care/food-nutrition', 'POST', { serviceUserId: su.id, ...body });
      assert.equal(res.status, 201, JSON.stringify(res.body));
    };
    await add({ recordType: 'MEAL_RECORD', mealType: 'LUNCH', foodItems: 'Soup' });
    await add({ recordType: 'FOOD_FLUID_CHART', mealType: 'FLUID', foodItems: 'Tea', fluidMl: 250 });
    await add({ recordType: 'WEIGHT_MONITORING', weightKg: 68.5 });

    for (const [log, check] of [
      ['FOOD', (r) => r.foodItems === 'Soup'],
      ['FLUID', (r) => r.fluidMl === 250],
      ['WEIGHT', (r) => r.weightKg === 68.5],
    ]) {
      const res = await api(`/care/food-nutrition?serviceUserId=${su.id}&log=${log}`);
      assert.equal(res.body.data.length, 1, log);
      assert.ok(check(res.body.data[0]), log);
    }

    const food = await api(`/reports/run/food?serviceUserId=${su.id}`);
    assert.deepEqual(food.body.data.items.map((i) => i.foodItems), ['Soup']);
    const weight = await api(`/reports/run/weight?serviceUserId=${su.id}`);
    assert.deepEqual(weight.body.data.items.map((i) => i.weightKg), [68.5]);
  });

  it('reports incidents and safeguarding', async () => {
    for (const category of ['ACCIDENT', 'SAFEGUARDING_CONCERN']) {
      const res = await api('/care/incidents', 'POST', {
        serviceUserId: su.id,
        category,
        incidentTypes: ['PHYSICAL'],
        severity: 'HIGH',
        title: `Test ${category}`,
        description: 'Something happened.',
      });
      assert.equal(res.status, 201, JSON.stringify(res.body));
    }
    const incidents = await api(`/reports/run/incidents?serviceUserId=${su.id}`);
    assert.equal(incidents.body.data.items.length, 2);
    const safeguarding = await api(`/reports/run/safeguarding?serviceUserId=${su.id}`);
    assert.deepEqual(safeguarding.body.data.items.map((i) => i.title), ['Test SAFEGUARDING_CONCERN']);
  });

  it('splits meeting minutes into staff and service user meetings', async () => {
    for (const meetingGroup of ['STAFF', 'SERVICE_USER']) {
      const res = await api('/compliance', 'POST', {
        complianceRef: `MM-${meetingGroup === 'STAFF' ? 'S' : 'U'}-${suffix}`,
        scope: 'ORGANIZATION',
        category: 'Meeting Minutes',
        meetingGroup,
        title: `Meeting ${suffix}`,
        dueDate: '2030-01-01',
        ownerUserId: adminId,
      });
      assert.equal(res.status, 201, JSON.stringify(res.body));
      compliance.push(res.body.data.complianceRecord.id);
    }
    const staff = await api(`/compliance?category=Meeting%20Minutes&meetingGroup=STAFF&search=${suffix}`);
    assert.deepEqual(staff.body.data.items.map((i) => i.meetingGroup), ['STAFF']);
    const all = await api(`/compliance?category=Meeting%20Minutes&search=${suffix}`);
    assert.equal(all.body.data.items.length, 2);
  });
});
