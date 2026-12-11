import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Phase 4–8 Backend Modules (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let nurseToken;
  let workerToken;
  let demoAdminToken;
  let tempUser;
  let serviceUserId;
  const suffix = Date.now().toString().slice(-6);

  const cleanup = {
    actionPlanIds: [],
    auditFindingIds: [],
    auditIds: [],
    complianceIds: [],
    policyAckIds: [],
    policyVersionIds: [],
    policyIds: [],
    trainingRecordIds: [],
    trainingCourseIds: [],
    applicantIds: [],
    vacancyIds: [],
    staffDocumentIds: [],
    staffIds: [],
    serviceUserIds: [],
    userIds: [],
  };

  async function api(path, { method = 'GET', token, body } = {}) {
    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const json = await res.json();
    return { status: res.status, json };
  }

  before(async () => {
    prisma = getPrismaClient();
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });

    const adminLogin = await api('/api/auth/login', {
      method: 'POST',
      body: {
        email: process.env.ADMIN_SEED_EMAIL,
        password: process.env.ADMIN_SEED_PASSWORD,
      },
    });
    adminToken = adminLogin.json.data.accessToken;
    adminUserId = adminLogin.json.data.user.id;

    nurseToken = (await api('/api/auth/demo-login', { method: 'POST', body: { role: 'NURSE' } })).json.data.accessToken;
    workerToken = (await api('/api/auth/demo-login', { method: 'POST', body: { role: 'CARE_WORKER' } })).json.data.accessToken;
    demoAdminToken = (await api('/api/auth/demo-login', { method: 'POST', body: { role: 'ADMIN' } })).json.data.accessToken;

    // Create a real non-demo CARE_WORKER user for SELF_SERVICE policy acknowledgement + linking tests
    const workerRole = await prisma.role.findUnique({ where: { name: 'CARE_WORKER' } });
    const passwordHash = await bcrypt.hash('TestPass123!', 10);
    tempUser = await prisma.user.create({
      data: {
        email: `qa.worker.${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'QA',
        lastName: 'Worker',
        roleId: workerRole.id,
        isActive: true,
      },
    });
    cleanup.userIds.push(tempUser.id);

    const suRes = await api('/api/service-users', {
      method: 'POST',
      token: adminToken,
      body: {
        referenceCode: `SU-P48-${suffix}`,
        firstName: 'Oliver',
        lastName: 'Grant',
        dateOfBirth: '1975-04-12',
        addressLine1: '10 Care Lane',
        city: 'Manchester',
        postcode: 'M1 1AE',
        emergencyContactName: 'Sarah Grant',
        emergencyContactPhone: '07700900111',
        emergencyContactRel: 'Sister',
      },
    });
    assert.equal(suRes.status, 201);
    serviceUserId = suRes.json.data.serviceUser.id;
    cleanup.serviceUserIds.push(serviceUserId);
  });

  after(async () => {
    if (prisma) {
      await prisma.actionPlan.deleteMany({ where: { id: { in: cleanup.actionPlanIds } } });
      await prisma.auditFinding.deleteMany({ where: { id: { in: cleanup.auditFindingIds } } });
      await prisma.auditRecord.deleteMany({ where: { id: { in: cleanup.auditIds } } });
      await prisma.complianceRecord.deleteMany({ where: { id: { in: cleanup.complianceIds } } });
      await prisma.policyAcknowledgement.deleteMany({ where: { id: { in: cleanup.policyAckIds } } });
      await prisma.policyAcknowledgement.deleteMany({ where: { policyVersionId: { in: cleanup.policyVersionIds } } });
      await prisma.policyVersion.deleteMany({ where: { id: { in: cleanup.policyVersionIds } } });
      await prisma.policyDocument.deleteMany({ where: { id: { in: cleanup.policyIds } } });
      await prisma.trainingRecord.deleteMany({ where: { id: { in: cleanup.trainingRecordIds } } });
      await prisma.trainingCourse.deleteMany({ where: { id: { in: cleanup.trainingCourseIds } } });
      await prisma.recruitmentApplicant.deleteMany({ where: { id: { in: cleanup.applicantIds } } });
      await prisma.recruitmentVacancy.deleteMany({ where: { id: { in: cleanup.vacancyIds } } });
      await prisma.staffDocument.deleteMany({ where: { id: { in: cleanup.staffDocumentIds } } });
      await prisma.staffProfile.deleteMany({ where: { id: { in: cleanup.staffIds } } });
      await prisma.serviceUser.deleteMany({ where: { id: { in: cleanup.serviceUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: cleanup.userIds } } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('enforces RBAC and Demo read-only across Phase 4–6 endpoints', async () => {
    const unauth = await api('/api/staff');
    assert.equal(unauth.status, 401);

    const nurseStaff = await api('/api/staff', { token: nurseToken });
    assert.equal(nurseStaff.status, 403);

    const workerCompliance = await api('/api/compliance', { token: workerToken });
    assert.equal(workerCompliance.status, 403);

    const demoWrite = await api('/api/staff', {
      method: 'POST',
      token: demoAdminToken,
      body: {
        employeeCode: `DEMO-${suffix}`,
        firstName: 'Demo',
        lastName: 'Blocked',
        email: `demo.blocked.${suffix}@example.com`,
        jobTitle: 'Carer',
        startDate: '2026-01-01',
      },
    });
    assert.equal(demoWrite.status, 403);
    assert.equal(demoWrite.json.error.code, 'DEMO_READ_ONLY');
  });

  it('manages Staff Profiles, cross-table email uniqueness, and Staff Documents', async () => {
    // Reject unlinked StaffProfile using an existing User email (case-insensitive)
    const dupEmail = await api('/api/staff', {
      method: 'POST',
      token: adminToken,
      body: {
        employeeCode: `EMP-DUP-${suffix}`,
        firstName: 'Dup',
        lastName: 'Email',
        email: tempUser.email.toUpperCase(),
        jobTitle: 'Care Worker',
        startDate: '2026-01-01',
      },
    });
    assert.equal(dupEmail.status, 409);

    const created = await api('/api/staff', {
      method: 'POST',
      token: adminToken,
      body: {
        employeeCode: `EMP-${suffix}`,
        firstName: 'Alice',
        lastName: 'Bennett',
        email: `alice.bennett.${suffix}@example.com`,
        jobTitle: 'Senior Carer',
        department: 'Residential Care',
        startDate: '2026-01-15',
      },
    });
    assert.equal(created.status, 201);
    const staffId = created.json.data.staff.id;
    cleanup.staffIds.push(staffId);

    const docRes = await api(`/api/staff/${staffId}/documents`, {
      method: 'POST',
      token: adminToken,
      body: {
        documentType: 'DBS_CHECK',
        title: 'Enhanced DBS Certificate',
        referenceNumber: `DBS-${suffix}`,
        issuedDate: '2026-01-10',
        expiryDate: '2026-12-20',
        status: 'EXPIRING_SOON',
      },
    });
    assert.equal(docRes.status, 201);
    cleanup.staffDocumentIds.push(docRes.json.data.document.id);

    const listRes = await api(`/api/staff?search=${suffix}`, { token: adminToken });
    assert.equal(listRes.status, 200);
    assert.ok(listRes.json.data.items.some((s) => s.id === staffId));
  });

  it('enforces Recruitment vacancy, applicant stage, and atomic HIRED -> StaffProfile linking', async () => {
    const vacRes = await api('/api/recruitment/vacancies', {
      method: 'POST',
      token: adminToken,
      body: {
        vacancyCode: `VAC-${suffix}`,
        title: 'Support Worker',
        department: 'Care Delivery',
        description: 'Full-time support worker role.',
        status: 'OPEN',
        hiringManagerId: adminUserId,
      },
    });
    assert.equal(vacRes.status, 201);
    const vacancyId = vacRes.json.data.vacancy.id;
    cleanup.vacancyIds.push(vacancyId);

    const appRes = await api(`/api/recruitment/vacancies/${vacancyId}/applicants`, {
      method: 'POST',
      token: adminToken,
      body: {
        firstName: 'Liam',
        lastName: 'Carter',
        email: `liam.carter.${suffix}@example.com`,
      },
    });
    assert.equal(appRes.status, 201);
    const applicantId = appRes.json.data.applicant.id;
    cleanup.applicantIds.push(applicantId);

    const stageRes = await api(`/api/recruitment/applicants/${applicantId}/stage`, {
      method: 'PATCH',
      token: adminToken,
      body: { stage: 'INTERVIEW', notes: 'Shortlisted' },
    });
    assert.equal(stageRes.status, 200);
    assert.equal(stageRes.json.data.applicant.stage, 'INTERVIEW');

    const hireRes = await api(`/api/recruitment/applicants/${applicantId}/hire`, {
      method: 'POST',
      token: adminToken,
      body: {
        employeeCode: `EMP-H-${suffix}`,
        startDate: '2026-02-01',
      },
    });
    assert.equal(hireRes.status, 201);
    assert.equal(hireRes.json.data.applicant.stage, 'HIRED');
    assert.equal(hireRes.json.data.applicant.hiredStaffId, hireRes.json.data.staff.id);
    cleanup.staffIds.push(hireRes.json.data.staff.id);

    const doubleHire = await api(`/api/recruitment/applicants/${applicantId}/hire`, {
      method: 'POST',
      token: adminToken,
      body: { employeeCode: `EMP-H2-${suffix}`, startDate: '2026-02-01' },
    });
    assert.equal(doubleHire.status, 409);
  });

  it('validates Training courses and status-date integrity', async () => {
    const courseRes = await api('/api/training/courses', {
      method: 'POST',
      token: adminToken,
      body: {
        code: `TRN-${suffix}`,
        title: 'Safeguarding Adults Level 2',
        category: 'Mandatory',
        isMandatory: true,
        validityMonths: 12,
      },
    });
    assert.equal(courseRes.status, 201);
    const courseId = courseRes.json.data.course.id;
    cleanup.trainingCourseIds.push(courseId);

    const staffId = cleanup.staffIds[0];
    const invalidSchedule = await api('/api/training/records', {
      method: 'POST',
      token: adminToken,
      body: { staffId, courseId, status: 'SCHEDULED' },
    });
    assert.equal(invalidSchedule.status, 400);

    const recRes = await api('/api/training/records', {
      method: 'POST',
      token: adminToken,
      body: { staffId, courseId, status: 'SCHEDULED', scheduledDate: '2026-12-20' },
    });
    assert.equal(recRes.status, 201);
    const recordId = recRes.json.data.record.id;
    cleanup.trainingRecordIds.push(recordId);

    const completeRes = await api(`/api/training/records/${recordId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'COMPLETED', completedDate: '2026-12-21', expiryDate: '2027-12-21' },
    });
    assert.equal(completeRes.status, 200);
    assert.equal(completeRes.json.data.record.status, 'COMPLETED');

    const upcomingRes = await api('/api/training/records', {
      method: 'POST',
      token: adminToken,
      body: { staffId, courseId, status: 'SCHEDULED', scheduledDate: '2026-12-25' },
    });
    assert.equal(upcomingRes.status, 201);
    cleanup.trainingRecordIds.push(upcomingRes.json.data.record.id);
  });

  it('enforces Policy versioning concurrency, acknowledgement rules, and lossless linking migration', async () => {
    const polRes = await api('/api/policies', {
      method: 'POST',
      token: adminToken,
      body: {
        policyCode: `POL-${suffix}`,
        title: 'Medication Administration Policy',
        category: 'Clinical Governance',
        status: 'ACTIVE',
        reviewDate: '2027-06-01',
        ownerId: adminUserId,
        contentText: 'Version 1 full policy text for Beaumont Ridge.',
      },
    });
    assert.equal(polRes.status, 201);
    const policyId = polRes.json.data.policy.id;
    cleanup.policyIds.push(policyId);
    cleanup.policyVersionIds.push(polRes.json.data.policy.versions[0].id);

    // Concurrent version update test
    const updateOk = await api(`/api/policies/${policyId}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        expectedVersion: 1,
        changeReason: 'Clarified PRN protocol',
        contentText: 'Version 2 updated policy text for Beaumont Ridge.',
      },
    });
    assert.equal(updateOk.status, 200);
    assert.equal(updateOk.json.data.policy.currentVersion, 2);
    const v2Id = updateOk.json.data.policy.versions[0].id;
    cleanup.policyVersionIds.push(v2Id);

    const staleUpdate = await api(`/api/policies/${policyId}`, {
      method: 'PATCH',
      token: adminToken,
      body: {
        expectedVersion: 1,
        changeReason: 'Stale overwrite attempt',
        contentText: 'Should fail with 409.',
      },
    });
    assert.equal(staleUpdate.status, 409);
    assert.equal(staleUpdate.json.error.code, 'VERSION_CONFLICT');

    // Login as tempUser (CARE_WORKER without StaffProfile yet) and self-acknowledge
    const tempLogin = await api('/api/auth/login', {
      method: 'POST',
      body: { email: tempUser.email, password: 'TestPass123!' },
    });
    const tempToken = tempLogin.json.data.accessToken;

    // CARE_WORKER cannot record ADMIN_RECORDED
    const forbiddenAdminAck = await api(`/api/policies/${policyId}/acknowledgements`, {
      method: 'POST',
      token: tempToken,
      body: { acknowledgementMethod: 'ADMIN_RECORDED', staffId: cleanup.staffIds[0] },
    });
    assert.equal(forbiddenAdminAck.status, 403);

    // SELF_SERVICE by tempUser (recorded under userId)
    const selfAck = await api(`/api/policies/${policyId}/acknowledgements`, {
      method: 'POST',
      token: tempToken,
      body: { acknowledgementMethod: 'SELF_SERVICE' },
    });
    assert.equal(selfAck.status, 201);
    assert.equal(selfAck.json.data.acknowledgement.userId, tempUser.id);
    cleanup.policyAckIds.push(selfAck.json.data.acknowledgement.id);

    // Duplicate SELF_SERVICE rejected
    const dupSelfAck = await api(`/api/policies/${policyId}/acknowledgements`, {
      method: 'POST',
      token: tempToken,
      body: { acknowledgementMethod: 'SELF_SERVICE' },
    });
    assert.equal(dupSelfAck.status, 409);

    // ADMIN_RECORDED on non-login StaffProfile for the same policyVersion
    const nonLoginStaffId = cleanup.staffIds[0];
    const adminAck = await api(`/api/policies/${policyId}/acknowledgements`, {
      method: 'POST',
      token: adminToken,
      body: { acknowledgementMethod: 'ADMIN_RECORDED', staffId: nonLoginStaffId },
    });
    assert.equal(adminAck.status, 201);
    cleanup.policyAckIds.push(adminAck.json.data.acknowledgement.id);

    // Now link tempUser to nonLoginStaffId -> deterministic deduplication preserves both rows (1 active, 1 superseded)
    const linkRes = await api(`/api/staff/${nonLoginStaffId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { userId: tempUser.id, email: tempUser.email },
    });
    assert.equal(linkRes.status, 200);

    const ackRows = await prisma.policyAcknowledgement.findMany({
      where: { policyVersionId: v2Id, staffId: nonLoginStaffId },
    });
    assert.equal(ackRows.length, 2);
    assert.equal(ackRows.filter((r) => r.supersededAt === null).length, 1);
    assert.equal(ackRows.filter((r) => r.supersededAt !== null).length, 1);
  });

  it('enforces Compliance scope, Audits, ActionPlan source consistency, and live Dashboard metrics', async () => {
    const badCompliance = await api('/api/compliance', {
      method: 'POST',
      token: adminToken,
      body: {
        complianceRef: `CMP-BAD-${suffix}`,
        scope: 'ORGANIZATION',
        category: 'CQC',
        title: 'Invalid Org Scope',
        dueDate: '2027-01-01',
        ownerUserId: adminUserId,
        staffId: cleanup.staffIds[0],
      },
    });
    assert.equal(badCompliance.status, 400);

    const compRes = await api('/api/compliance', {
      method: 'POST',
      token: adminToken,
      body: {
        complianceRef: `CMP-${suffix}`,
        scope: 'SERVICE_USER',
        category: 'Care Review',
        title: 'Annual Service User Review',
        status: 'DUE_SOON',
        dueDate: '2026-12-30',
        ownerUserId: adminUserId,
        serviceUserId,
      },
    });
    assert.equal(compRes.status, 201);
    const complianceId = compRes.json.data.complianceRecord.id;
    cleanup.complianceIds.push(complianceId);

    const auditRes = await api('/api/audits', {
      method: 'POST',
      token: adminToken,
      body: {
        auditRef: `AUD-${suffix}`,
        title: 'Medication & Care Audit',
        auditType: 'Internal',
        auditDate: '2026-12-10',
        status: 'IN_PROGRESS',
        auditorId: adminUserId,
        serviceUserId,
      },
    });
    assert.equal(auditRes.status, 201);
    const auditId = auditRes.json.data.audit.id;
    cleanup.auditIds.push(auditId);

    const findingRes = await api(`/api/audits/${auditId}/findings`, {
      method: 'POST',
      token: adminToken,
      body: { severity: 'HIGH', description: 'Missing signature on review form' },
    });
    assert.equal(findingRes.status, 201);
    assert.equal(findingRes.json.data.finding.findingNumber, 1);
    cleanup.auditFindingIds.push(findingRes.json.data.finding.id);

    // Create COMPLIANCE ActionPlan (auto-populates serviceUserId)
    const apRes = await api('/api/action-plans', {
      method: 'POST',
      token: adminToken,
      body: {
        actionRef: `ACT-${suffix}`,
        title: 'Complete annual review',
        description: 'Schedule and document annual care review.',
        sourceModule: 'COMPLIANCE',
        priority: 'HIGH',
        dueDate: '2026-12-28',
        ownerId: adminUserId,
        complianceRecordId: complianceId,
      },
    });
    assert.equal(apRes.status, 201);
    assert.equal(apRes.json.data.actionPlan.serviceUserId, serviceUserId);
    cleanup.actionPlanIds.push(apRes.json.data.actionPlan.id);

    // Parent ComplianceRecord cannot change scope while inconsistent ActionPlan exists
    const conflictPatch = await api(`/api/compliance/${complianceId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { scope: 'ORGANIZATION', serviceUserId: null },
    });
    assert.equal(conflictPatch.status, 409);

    // Verify live Dashboard aggregations
    const dashRes = await api('/api/dashboard/summary', { token: adminToken });
    assert.equal(dashRes.status, 200);
    const { widgets, overview } = dashRes.json.data;
    assert.equal(widgets.totalStaff.status, 'active');
    assert.ok(widgets.totalStaff.value >= 2);
    assert.ok(widgets.activeClients.value >= 1);
    assert.ok(widgets.pendingTasks.value >= 1);
    assert.ok(widgets.complianceOverview.value >= 1);
    assert.ok(widgets.auditStatus.value >= 1);
    assert.ok(widgets.upcomingTraining.items.length >= 1);
    assert.ok(widgets.expiringDocuments.items.length >= 1);
    assert.ok(overview.openVacancies >= 1);
    assert.ok(overview.activePolicies >= 1);
  });
});

