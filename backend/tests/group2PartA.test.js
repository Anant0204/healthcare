import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Group 2 Part A (Staff Health, Vacancy Pay, Forum Dept, Policy Read-By)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let nurseToken;
  let viewerToken;
  let viewerRoleId;
  let nurseUserId;
  let workerToken;
  let workerUserId;
  const createdStaffIds = [];
  const createdVacancyIds = [];
  const createdTopicIds = [];
  const createdPolicyIds = [];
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
    const nurseRole = await prisma.role.findUnique({ where: { name: 'NURSE' } });
    const workerRole = await prisma.role.findUnique({ where: { name: 'CARE_WORKER' } });
    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    const adminUser = await prisma.user.create({
      data: {
        email: `g2a-admin-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'G2A',
        lastName: 'Admin',
        roleId: adminRole.id,
      },
    });
    const nurseUser = await prisma.user.create({
      data: {
        email: `g2a-nurse-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'G2A',
        lastName: 'Nurse',
        roleId: nurseRole.id,
      },
    });
    const workerUser = await prisma.user.create({
      data: {
        email: `g2a-worker-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'G2A',
        lastName: 'Worker',
        roleId: workerRole.id,
      },
    });
    createdUserIds.push(adminUser.id, nurseUser.id, workerUser.id);
    adminUserId = adminUser.id;
    nurseUserId = nurseUser.id;
    workerUserId = workerUser.id;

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

    // No seeded role can view staff without also managing them, so make a
    // view-only role to prove the health fields are redacted for it.
    const viewPerm = await prisma.permission.findUnique({ where: { key: 'staff_records:view' } });
    const viewerRole = await prisma.role.create({
      data: {
        name: `G2A_STAFF_VIEWER_${suffix}`,
        description: 'Test role: staff_records:view only',
        permissions: { create: [{ permissionId: viewPerm.id }] },
      },
    });
    viewerRoleId = viewerRole.id;
    const viewerUser = await prisma.user.create({
      data: {
        email: `g2a-viewer-${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'G2A',
        lastName: 'Viewer',
        roleId: viewerRole.id,
      },
    });
    createdUserIds.push(viewerUser.id);

    adminToken = await login(adminUser.email);
    viewerToken = await login(viewerUser.email);
    nurseToken = await login(nurseUser.email);
    workerToken = await login(workerUser.email);
  });

  after(async () => {
    if (createdTopicIds.length) {
      await prisma.forumMessage.deleteMany({ where: { topicId: { in: createdTopicIds } } });
      await prisma.forumTopic.deleteMany({ where: { id: { in: createdTopicIds } } });
    }
    if (createdPolicyIds.length) {
      await prisma.policyAcknowledgement.deleteMany({
        where: { policyVersion: { policyId: { in: createdPolicyIds } } },
      });
      await prisma.policyVersion.deleteMany({ where: { policyId: { in: createdPolicyIds } } });
      await prisma.policyDocument.deleteMany({ where: { id: { in: createdPolicyIds } } });
    }
    if (createdVacancyIds.length) {
      await prisma.recruitmentVacancy.deleteMany({ where: { id: { in: createdVacancyIds } } });
    }
    if (createdStaffIds.length) {
      await prisma.staffProfile.deleteMany({ where: { id: { in: createdStaffIds } } });
    }
    if (createdUserIds.length) {
      await prisma.refreshToken.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (viewerRoleId) {
      await prisma.rolePermission.deleteMany({ where: { roleId: viewerRoleId } });
      await prisma.role.delete({ where: { id: viewerRoleId } });
    }
    await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('hides staff health fields from users without staff_records:manage', async () => {
    const createRes = await fetch(`${baseUrl}/api/staff`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        employeeCode: `EMP-G2A-${suffix}`,
        userId: nurseUserId,
        firstName: 'Health',
        lastName: 'Test',
        email: `g2a-nurse-${suffix}@beaumontridge.local`,
        jobTitle: 'Nurse',
        department: 'Nursing',
        startDate: '2025-01-01',
        nextOfKinName: 'Jane Doe',
        nextOfKinRelationship: 'Spouse',
        disabilityNotes: 'Mild hearing loss',
        allergies: 'Penicillin',
        reasonableAdjustments: 'Quiet desk',
      }),
    });
    assert.equal(createRes.status, 201);
    const staff = (await createRes.json()).data.staff;
    createdStaffIds.push(staff.id);

    const adminGet = await fetch(`${baseUrl}/api/staff/${staff.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(adminGet.status, 200);
    const adminStaff = (await adminGet.json()).data.staff;
    assert.equal(adminStaff.allergies, 'Penicillin');
    assert.equal(adminStaff.nextOfKinName, 'Jane Doe');

    const nurseGet = await fetch(`${baseUrl}/api/staff/${staff.id}`, {
      headers: { Authorization: `Bearer ${viewerToken}` },
    });
    assert.equal(nurseGet.status, 200);
    const nurseStaff = (await nurseGet.json()).data.staff;
    assert.equal(nurseStaff.healthRestricted, true);
    assert.equal(nurseStaff.allergies, undefined);
    assert.equal(nurseStaff.disabilityNotes, undefined);
    assert.equal(nurseStaff.reasonableAdjustments, undefined);
    assert.equal(nurseStaff.nextOfKinName, 'Jane Doe');
  });

  it('validates vacancy payMax >= payMin (400) and saves valid pay & requirements', async () => {
    const badRes = await fetch(`${baseUrl}/api/recruitment/vacancies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        vacancyCode: `VAC-BAD-${suffix}`,
        title: 'Bad Pay Vacancy',
        description: 'Testing pay validation.',
        payType: 'SALARY',
        payMin: 30000,
        payMax: 25000,
        hiringManagerId: adminUserId,
      }),
    });
    assert.equal(badRes.status, 400);

    const okRes = await fetch(`${baseUrl}/api/recruitment/vacancies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        vacancyCode: `VAC-OK-${suffix}`,
        title: 'Good Pay Vacancy',
        department: 'Nursing',
        description: 'Registered nurse role.',
        payType: 'HOURLY',
        payMin: 12.5,
        payMax: 15.0,
        requirements: 'Active NMC PIN required.',
        hiringManagerId: adminUserId,
      }),
    });
    assert.equal(okRes.status, 201);
    const vacancy = (await okRes.json()).data.vacancy;
    createdVacancyIds.push(vacancy.id);
    assert.equal(vacancy.payType, 'HOURLY');
    assert.equal(Number(vacancy.payMin), 12.5);
    assert.equal(vacancy.requirements, 'Active NMC PIN required.');
  });

  it('restricts forum topic to allowedDepartments; creator and moderator still have access', async () => {
    const workerStaff = await prisma.staffProfile.create({
      data: {
        employeeCode: `EMP-WRK-${suffix}`,
        userId: workerUserId,
        firstName: 'Care',
        lastName: 'Worker',
        email: `g2a-worker-${suffix}@beaumontridge.local`,
        jobTitle: 'Care Worker',
        department: 'Care',
        startDate: new Date('2025-01-01T00:00:00.000Z'),
        createdById: adminUserId,
      },
    });
    createdStaffIds.push(workerStaff.id);

    const topicRes = await fetch(`${baseUrl}/api/forum/topics`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nurseToken}`,
      },
      body: JSON.stringify({
        title: 'Nursing Only Rota',
        body: 'Nursing handover discussion.',
        allowedDepartments: ['Nursing'],
      }),
    });
    assert.equal(topicRes.status, 201);
    const topic = (await topicRes.json()).data.topic;
    createdTopicIds.push(topic.id);

    const workerList = await fetch(`${baseUrl}/api/forum/topics`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerList.status, 200);
    const workerTopics = (await workerList.json()).data.items;
    assert.equal(workerTopics.some((t) => t.id === topic.id), false);

    const workerRead = await fetch(`${baseUrl}/api/forum/topics/${topic.id}/messages`, {
      headers: { Authorization: `Bearer ${workerToken}` },
    });
    assert.equal(workerRead.status, 403);

    const workerPost = await fetch(`${baseUrl}/api/forum/topics/${topic.id}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${workerToken}`,
      },
      body: JSON.stringify({ body: 'Should be blocked' }),
    });
    assert.equal(workerPost.status, 403);

    const nurseRead = await fetch(`${baseUrl}/api/forum/topics/${topic.id}/messages`, {
      headers: { Authorization: `Bearer ${nurseToken}` },
    });
    assert.equal(nurseRead.status, 200);

    const adminPost = await fetch(`${baseUrl}/api/forum/topics/${topic.id}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ body: 'Moderator check-in' }),
    });
    assert.equal(adminPost.status, 201);
  });

  it('policy read-status returns acknowledged and not-yet-acknowledged active staff', async () => {
    const polRes = await fetch(`${baseUrl}/api/policies`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({
        policyCode: `POL-G2A-${suffix}`,
        title: 'Group 2A Policy',
        category: 'Clinical',
        status: 'ACTIVE',
        reviewDate: '2027-01-01',
        ownerId: adminUserId,
        contentText: 'Policy summary for read-by test.',
      }),
    });
    assert.equal(polRes.status, 201);
    const policy = (await polRes.json()).data.policy;
    createdPolicyIds.push(policy.id);

    const ackRes = await fetch(`${baseUrl}/api/policies/${policy.id}/acknowledgements`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${nurseToken}`,
      },
      body: JSON.stringify({ acknowledgementMethod: 'SELF_SERVICE' }),
    });
    assert.equal(ackRes.status, 201);

    const statusRes = await fetch(`${baseUrl}/api/policies/${policy.id}/read-status`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    assert.equal(statusRes.status, 200);
    const data = (await statusRes.json()).data;
    assert.ok(data.acknowledged.some((a) => a.userId === nurseUserId));
    assert.ok(data.notYet.some((s) => s.userId === workerUserId));
  });
});
