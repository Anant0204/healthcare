import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Phase 3.5 Medication Records & MAR (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let workerToken;
  let demoAdminToken;
  let serviceUserId;
  const createdMedIds = [];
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
        referenceCode: `SU-MAR-${suffix}`,
        firstName: 'Med',
        lastName: 'Client',
        dateOfBirth: '1949-11-22',
        addressLine1: '8 Pharmacy Way',
        city: 'London',
        postcode: 'SW1A 1AA',
        emergencyContactName: 'Kin',
        emergencyContactPhone: '07700900555',
        emergencyContactRel: 'Daughter',
      }),
    });
    serviceUserId = (await suRes.json()).data.serviceUser.id;
  });

  after(async () => {
    if (prisma) {
      if (createdMedIds.length > 0) {
        await prisma.medicationAdministrationCorrection.deleteMany({
          where: { administration: { medicationRecordId: { in: createdMedIds } } },
        });
        await prisma.medicationAdministration.deleteMany({
          where: { medicationRecordId: { in: createdMedIds } },
        });
        await prisma.medicationRecord.deleteMany({
          where: { id: { in: createdMedIds } },
        });
      }
      if (serviceUserId) {
        await prisma.serviceUser.deleteMany({ where: { id: serviceUserId } });
      }
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('creates medication, enforces MAR snapshots, PRN/refusal rules, duplicate slot 409, correction chain, and RBAC', async () => {
    // 1. CARE_WORKER cannot view or administer MAR (403)
    const workerMedGet = await fetch(`${baseUrl}/api/medications`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerMedGet.status, 403);

    // 2. Create PRN medication
    const medRes = await fetch(`${baseUrl}/api/medications`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        serviceUserId,
        medicationName: 'Paracetamol',
        dose: '500mg',
        route: 'Oral',
        frequency: 'PRN up to 4 times daily',
        instructions: 'Take with water',
        isPrn: true,
        prnIndication: 'Mild pain or fever',
        startDate: '2026-12-01',
      }),
    });
    assert.equal(medRes.status, 201);
    const med = (await medRes.json()).data.medication;
    createdMedIds.push(med.id);

    // 3. Refusal without reason -> 400 VALIDATION_ERROR
    const badRefusal = await fetch(`${baseUrl}/api/medications/${med.id}/administrations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        administeredAt: '2026-12-11T08:00:00.000Z',
        outcome: 'REFUSED',
        prnReason: 'Headache',
      }),
    });
    assert.equal(badRefusal.status, 400);

    // 4. PRN without prnReason -> 400 PRN_REASON_REQUIRED
    const badPrn = await fetch(`${baseUrl}/api/medications/${med.id}/administrations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        administeredAt: '2026-12-11T08:00:00.000Z',
        outcome: 'ADMINISTERED',
      }),
    });
    assert.equal(badPrn.status, 400);
    assert.equal((await badPrn.json()).error.code, 'PRN_REASON_REQUIRED');

    // 5. Valid administration with scheduledFor slot -> captures immutable snapshot
    const admRes = await fetch(`${baseUrl}/api/medications/${med.id}/administrations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scheduledFor: '2026-12-11T08:00:00.000Z',
        administeredAt: '2026-12-11T08:05:00.000Z',
        outcome: 'ADMINISTERED',
        prnReason: 'Reported mild headache',
      }),
    });
    assert.equal(admRes.status, 201);
    const adm = (await admRes.json()).data.administration;
    assert.equal(adm.medicationNameSnapshot, 'Paracetamol');
    assert.equal(adm.doseSnapshot, '500mg');
    assert.equal(adm.routeSnapshot, 'Oral');
    assert.equal(adm.isPrnSnapshot, true);

    // 6. Duplicate scheduledFor slot -> 409 DUPLICATE_MAR_SLOT
    const dupSlot = await fetch(`${baseUrl}/api/medications/${med.id}/administrations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scheduledFor: '2026-12-11T08:00:00.000Z',
        administeredAt: '2026-12-11T08:10:00.000Z',
        outcome: 'ADMINISTERED',
        prnReason: 'Duplicate check',
      }),
    });
    assert.equal(dupSlot.status, 409);
    assert.equal((await dupSlot.json()).error.code, 'DUPLICATE_MAR_SLOT');

    // 7. Append-only correction chain (correction 1 & 2) preserves original row
    const corr1Res = await fetch(
      `${baseUrl}/api/medications/administrations/${adm.id}/corrections`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcome: 'REFUSED',
          outcomeReason: 'Service user declined after initially agreeing',
          correctionReason: 'Entry recorded prematurely before intake',
        }),
      }
    );
    assert.equal(corr1Res.status, 201);
    const corr1 = (await corr1Res.json()).data.administration;
    assert.equal(corr1.outcome, 'ADMINISTERED'); // Original row untouched!
    assert.equal(corr1.isCorrected, true);
    assert.equal(corr1.corrections.length, 1);
    assert.equal(corr1.corrections[0].correctionNumber, 1);
    assert.equal(corr1.corrections[0].previousValues.outcome, 'ADMINISTERED');
    assert.equal(corr1.corrections[0].correctedValues.outcome, 'REFUSED');

    const corr2Res = await fetch(
      `${baseUrl}/api/medications/administrations/${adm.id}/corrections`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          outcome: 'OMITTED',
          outcomeReason: 'Medication omitted due to nausea',
          correctionReason: 'Updated clinical classification',
        }),
      }
    );
    assert.equal(corr2Res.status, 201);
    const corr2 = (await corr2Res.json()).data.administration;
    assert.equal(corr2.corrections.length, 2);
    assert.equal(corr2.corrections[1].correctionNumber, 2);
    assert.equal(corr2.corrections[1].previousValues.outcome, 'REFUSED');
    assert.equal(corr2.corrections[1].correctedValues.outcome, 'OMITTED');
    assert.equal(corr2.effectiveValues.outcome, 'OMITTED');

    // 8. Demo Admin blocked from MAR writes (403 DEMO_READ_ONLY)
    const demoPost = await fetch(`${baseUrl}/api/medications/${med.id}/administrations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${demoAdminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        administeredAt: '2026-12-11T12:00:00.000Z',
        outcome: 'ADMINISTERED',
        prnReason: 'Demo block',
      }),
    });
    assert.equal(demoPost.status, 403);
    assert.equal((await demoPost.json()).error.code, 'DEMO_READ_ONLY');

    // 9. Discontinued medication cannot accept new MAR entries
    const discRes = await fetch(`${baseUrl}/api/medications/${med.id}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'DISCONTINUED' }),
    });
    assert.equal(discRes.status, 200);

    const discAdm = await fetch(`${baseUrl}/api/medications/${med.id}/administrations`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        administeredAt: '2026-12-11T14:00:00.000Z',
        outcome: 'ADMINISTERED',
        prnReason: 'Should fail',
      }),
    });
    assert.equal(discAdm.status, 400);
    assert.equal((await discAdm.json()).error.code, 'MEDICATION_NOT_ACTIVE');
  });
});

