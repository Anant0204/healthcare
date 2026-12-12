import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import bcrypt from 'bcryptjs';
import app from '../src/app.js';
import { getPrismaClient, disconnectPrisma } from '../src/config/prisma.js';

describe('Stage 2.1 Privacy Fix & Targeted Edge-Case Hardening (Live PostgreSQL)', () => {
  let server;
  let baseUrl;
  let prisma;
  let adminToken;
  let adminUserId;
  let workerUser;
  let workerToken;
  let managerUser;
  let managerToken;
  let serviceUser1Id;
  let serviceUser2Id;
  const suffix = Date.now().toString().slice(-6);

  const cleanup = {
    actionPlanIds: [],
    riskActionIds: [],
    riskAssessmentIds: [],
    auditFindingIds: [],
    auditIds: [],
    complianceIds: [],
    policyAckIds: [],
    policyVersionIds: [],
    policyIds: [],
    trainingCourseIds: [],
    applicantIds: [],
    vacancyIds: [],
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

    const [workerRole, managerRole] = await Promise.all([
      prisma.role.findUnique({ where: { name: 'CARE_WORKER' } }),
      prisma.role.findUnique({ where: { name: 'CARE_MANAGER' } }),
    ]);
    const passwordHash = await bcrypt.hash('TestPass123!', 10);

    workerUser = await prisma.user.create({
      data: {
        email: `qa.h.worker.${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Hardening',
        lastName: 'Worker',
        roleId: workerRole.id,
        isActive: true,
      },
    });
    cleanup.userIds.push(workerUser.id);

    managerUser = await prisma.user.create({
      data: {
        email: `qa.h.manager.${suffix}@beaumontridge.local`,
        passwordHash,
        firstName: 'Hardening',
        lastName: 'Manager',
        roleId: managerRole.id,
        isActive: true,
      },
    });
    cleanup.userIds.push(managerUser.id);

    workerToken = (
      await api('/api/auth/login', {
        method: 'POST',
        body: { email: workerUser.email, password: 'TestPass123!' },
      })
    ).json.data.accessToken;

    managerToken = (
      await api('/api/auth/login', {
        method: 'POST',
        body: { email: managerUser.email, password: 'TestPass123!' },
      })
    ).json.data.accessToken;

    const su1 = await api('/api/service-users', {
      method: 'POST',
      token: adminToken,
      body: {
        referenceCode: `SU-H1-${suffix}`,
        firstName: 'Clara',
        lastName: 'Oswald',
        dateOfBirth: '1982-05-10',
        addressLine1: '12 High St',
        city: 'Leeds',
        postcode: 'LS1 1UR',
        emergencyContactName: 'Dan Oswald',
        emergencyContactPhone: '07700900222',
        emergencyContactRel: 'Spouse',
      },
    });
    serviceUser1Id = su1.json.data.serviceUser.id;
    cleanup.serviceUserIds.push(serviceUser1Id);

    const su2 = await api('/api/service-users', {
      method: 'POST',
      token: adminToken,
      body: {
        referenceCode: `SU-H2-${suffix}`,
        firstName: 'Arthur',
        lastName: 'Pendelton',
        dateOfBirth: '1970-09-20',
        addressLine1: '44 Oak Rd',
        city: 'Leeds',
        postcode: 'LS2 2AB',
        emergencyContactName: 'Jane Pendelton',
        emergencyContactPhone: '07700900333',
        emergencyContactRel: 'Daughter',
      },
    });
    serviceUser2Id = su2.json.data.serviceUser.id;
    cleanup.serviceUserIds.push(serviceUser2Id);
  });

  after(async () => {
    if (prisma) {
      await prisma.actionPlan.deleteMany({ where: { id: { in: cleanup.actionPlanIds } } });
      await prisma.riskControlAction.deleteMany({ where: { id: { in: cleanup.riskActionIds } } });
      await prisma.riskAssessmentVersion.deleteMany({ where: { riskAssessmentId: { in: cleanup.riskAssessmentIds } } });
      await prisma.riskAssessment.deleteMany({ where: { id: { in: cleanup.riskAssessmentIds } } });
      await prisma.auditFinding.deleteMany({ where: { id: { in: cleanup.auditFindingIds } } });
      await prisma.auditRecord.deleteMany({ where: { id: { in: cleanup.auditIds } } });
      await prisma.complianceRecord.deleteMany({ where: { id: { in: cleanup.complianceIds } } });
      await prisma.policyAcknowledgement.deleteMany({ where: { id: { in: cleanup.policyAckIds } } });
      await prisma.policyAcknowledgement.deleteMany({ where: { policyVersionId: { in: cleanup.policyVersionIds } } });
      await prisma.policyVersion.deleteMany({ where: { id: { in: cleanup.policyVersionIds } } });
      await prisma.policyDocument.deleteMany({ where: { id: { in: cleanup.policyIds } } });
      await prisma.trainingCourse.deleteMany({ where: { id: { in: cleanup.trainingCourseIds } } });
      await prisma.recruitmentApplicant.deleteMany({ where: { id: { in: cleanup.applicantIds } } });
      await prisma.recruitmentVacancy.deleteMany({ where: { id: { in: cleanup.vacancyIds } } });
      await prisma.staffProfile.deleteMany({ where: { id: { in: cleanup.staffIds } } });
      await prisma.serviceUser.deleteMany({ where: { id: { in: cleanup.serviceUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: cleanup.userIds } } });
    }
    if (server) await new Promise((resolve) => server.close(resolve));
    await disconnectPrisma();
  });

  it('filters GET /api/policies/:id acknowledgements to caller only for policies:acknowledge-only users', async () => {
    const otherStaff = await api('/api/staff', {
      method: 'POST',
      token: adminToken,
      body: {
        employeeCode: `EMP-PRV-${suffix}`,
        firstName: 'Private',
        lastName: 'Employee',
        email: `private.emp.${suffix}@example.com`,
        jobTitle: 'Carer',
        startDate: '2026-01-01',
      },
    });
    assert.equal(otherStaff.status, 201);
    const otherStaffId = otherStaff.json.data.staff.id;
    cleanup.staffIds.push(otherStaffId);

    const polRes = await api('/api/policies', {
      method: 'POST',
      token: adminToken,
      body: {
        policyCode: `POL-PRV-${suffix}`,
        title: 'Privacy Test Policy',
        category: 'Governance',
        status: 'ACTIVE',
        reviewDate: '2027-06-01',
        ownerId: adminUserId,
        contentText: 'Active policy content for privacy verification.',
      },
    });
    assert.equal(polRes.status, 201);
    const policyId = polRes.json.data.policy.id;
    cleanup.policyIds.push(policyId);
    cleanup.policyVersionIds.push(polRes.json.data.policy.versions[0].id);

    // Admin records ack for otherStaff AND worker self-acknowledges
    const adminAck = await api(`/api/policies/${policyId}/acknowledgements`, {
      method: 'POST',
      token: adminToken,
      body: { acknowledgementMethod: 'ADMIN_RECORDED', staffId: otherStaffId },
    });
    assert.equal(adminAck.status, 201);
    cleanup.policyAckIds.push(adminAck.json.data.acknowledgement.id);

    const workerAck = await api(`/api/policies/${policyId}/acknowledgements`, {
      method: 'POST',
      token: workerToken,
      body: { acknowledgementMethod: 'SELF_SERVICE' },
    });
    assert.equal(workerAck.status, 201);
    cleanup.policyAckIds.push(workerAck.json.data.acknowledgement.id);

    // Worker (policies:acknowledge only) must see ONLY their own acknowledgement
    const workerView = await api(`/api/policies/${policyId}`, { token: workerToken });
    assert.equal(workerView.status, 200);
    const workerAcks = workerView.json.data.policy.versions[0].acknowledgements;
    assert.equal(workerAcks.length, 1);
    assert.equal(workerAcks[0].userId, workerUser.id);
    assert.equal(workerAcks.some((a) => a.staffId === otherStaffId), false);

    // Admin (policies:manage) retains full visibility of all acknowledgements
    const adminView = await api(`/api/policies/${policyId}`, { token: adminToken });
    assert.equal(adminView.status, 200);
    assert.equal(adminView.json.data.policy.versions[0].acknowledgements.length, 2);
  });

  it('rejects SELF_SERVICE on behalf of another user/staff (403) and acks on DRAFT/ARCHIVED policies (400)', async () => {
    const otherStaffId = cleanup.staffIds[0];

    const draftPol = await api('/api/policies', {
      method: 'POST',
      token: adminToken,
      body: {
        policyCode: `POL-DRF-${suffix}`,
        title: 'Draft Policy',
        category: 'Governance',
        status: 'DRAFT',
        reviewDate: '2027-06-01',
        ownerId: adminUserId,
        contentText: 'Draft policy content.',
      },
    });
    assert.equal(draftPol.status, 201);
    const draftPolicyId = draftPol.json.data.policy.id;
    cleanup.policyIds.push(draftPolicyId);
    cleanup.policyVersionIds.push(draftPol.json.data.policy.versions[0].id);

    const ackDraft = await api(`/api/policies/${draftPolicyId}/acknowledgements`, {
      method: 'POST',
      token: workerToken,
      body: { acknowledgementMethod: 'SELF_SERVICE' },
    });
    assert.equal(ackDraft.status, 400);
    assert.equal(ackDraft.json.error.code, 'POLICY_NOT_ACTIVE');

    const archiveRes = await api(`/api/policies/${draftPolicyId}/status`, {
      method: 'PATCH',
      token: adminToken,
      body: { status: 'ARCHIVED' },
    });
    assert.equal(archiveRes.status, 200);

    const ackArchived = await api(`/api/policies/${draftPolicyId}/acknowledgements`, {
      method: 'POST',
      token: workerToken,
      body: { acknowledgementMethod: 'SELF_SERVICE' },
    });
    assert.equal(ackArchived.status, 400);
    assert.equal(ackArchived.json.error.code, 'POLICY_NOT_ACTIVE');

    // SELF_SERVICE on behalf of another userId or staffId must return 403
    const activePolicyId = cleanup.policyIds[0];
    const onBehalfUser = await api(`/api/policies/${activePolicyId}/acknowledgements`, {
      method: 'POST',
      token: workerToken,
      body: { acknowledgementMethod: 'SELF_SERVICE', userId: adminUserId },
    });
    assert.equal(onBehalfUser.status, 403);

    const onBehalfStaff = await api(`/api/policies/${activePolicyId}/acknowledgements`, {
      method: 'POST',
      token: workerToken,
      body: { acknowledgementMethod: 'SELF_SERVICE', staffId: otherStaffId },
    });
    assert.equal(onBehalfStaff.status, 403);
  });

  it('handles concurrent audit findings sequentially, enforces AUDIT/RISK ActionPlan consistency, and returns 409 on Audit conflict', async () => {
    const auditRes = await api('/api/audits', {
      method: 'POST',
      token: adminToken,
      body: {
        auditRef: `AUD-CON-${suffix}`,
        title: 'Concurrent Findings Audit',
        auditType: 'Quality',
        auditDate: '2026-12-11',
        status: 'IN_PROGRESS',
        auditorId: adminUserId,
        serviceUserId: serviceUser1Id,
      },
    });
    assert.equal(auditRes.status, 201);
    const auditId = auditRes.json.data.audit.id;
    cleanup.auditIds.push(auditId);

    // Concurrent finding creation
    const findingResponses = await Promise.all([
      api(`/api/audits/${auditId}/findings`, {
        method: 'POST',
        token: adminToken,
        body: { severity: 'LOW', description: 'Concurrent finding A' },
      }),
      api(`/api/audits/${auditId}/findings`, {
        method: 'POST',
        token: adminToken,
        body: { severity: 'MEDIUM', description: 'Concurrent finding B' },
      }),
      api(`/api/audits/${auditId}/findings`, {
        method: 'POST',
        token: adminToken,
        body: { severity: 'HIGH', description: 'Concurrent finding C' },
      }),
    ]);

    for (const r of findingResponses) {
      assert.equal(r.status, 201);
      cleanup.auditFindingIds.push(r.json.data.finding.id);
    }
    const numbers = findingResponses.map((r) => r.json.data.finding.findingNumber).sort((a, b) => a - b);
    assert.deepEqual(numbers, [1, 2, 3]);

    const findingId = findingResponses[0].json.data.finding.id;

    // AUDIT ActionPlan: mismatch rejected (400), auto-populated accepted (201)
    const auditMismatch = await api('/api/action-plans', {
      method: 'POST',
      token: adminToken,
      body: {
        actionRef: `ACT-AM-${suffix}`,
        title: 'Mismatched Audit Action',
        description: 'Should fail due to serviceUserId mismatch.',
        sourceModule: 'AUDIT',
        dueDate: '2026-12-30',
        ownerId: adminUserId,
        auditFindingId: findingId,
        serviceUserId: serviceUser2Id,
      },
    });
    assert.equal(auditMismatch.status, 400);
    assert.equal(auditMismatch.json.error.code, 'SERVICE_USER_MISMATCH');

    const auditPlan = await api('/api/action-plans', {
      method: 'POST',
      token: adminToken,
      body: {
        actionRef: `ACT-AU-${suffix}`,
        title: 'Audit Action Plan',
        description: 'Auto-populates serviceUserId from AuditRecord.',
        sourceModule: 'AUDIT',
        dueDate: '2026-12-30',
        ownerId: adminUserId,
        auditFindingId: findingId,
      },
    });
    assert.equal(auditPlan.status, 201);
    assert.equal(auditPlan.json.data.actionPlan.serviceUserId, serviceUser1Id);
    cleanup.actionPlanIds.push(auditPlan.json.data.actionPlan.id);

    // Audit serviceUserId conflict returns 409
    const auditConflict = await api(`/api/audits/${auditId}`, {
      method: 'PATCH',
      token: adminToken,
      body: { serviceUserId: serviceUser2Id },
    });
    assert.equal(auditConflict.status, 409);
    assert.equal(auditConflict.json.error.code, 'AUDIT_ACTION_PLAN_CONFLICT');

    // RISK ActionPlan: create RiskAssessment + RiskControlAction, test mismatch (400) & auto-populate (201)
    const raRes = await api('/api/risk-assessments', {
      method: 'POST',
      token: adminToken,
      body: {
        assessmentRef: `RA-H-${suffix}`,
        serviceUserId: serviceUser1Id,
        title: 'Mobility Risk',
        category: 'MOBILITY',
        hazardDescription: 'Slip hazard in hallway.',
        riskLevel: 'MEDIUM',
        existingControls: 'Non-slip mat installed.',
        responsibleUserId: adminUserId,
        assessedDate: '2026-12-11',
        nextReviewDate: '2027-03-01',
      },
    });
    assert.equal(raRes.status, 201);
    const raId = raRes.json.data.riskAssessment.id;
    cleanup.riskAssessmentIds.push(raId);

    const rcaRes = await api(`/api/risk-assessments/${raId}/actions`, {
      method: 'POST',
      token: adminToken,
      body: { description: 'Install grab rail', ownerUserId: adminUserId, dueDate: '2026-12-28' },
    });
    assert.equal(rcaRes.status, 201);
    const rcaRow =
      (rcaRes.json.data.riskAssessment.actions || rcaRes.json.data.riskAssessment.controlActions)?.[0] ||
      (await prisma.riskControlAction.findFirst({ where: { riskAssessmentId: raId } }));
    const rcaId = rcaRow.id;
    cleanup.riskActionIds.push(rcaId);

    const riskMismatch = await api('/api/action-plans', {
      method: 'POST',
      token: adminToken,
      body: {
        actionRef: `ACT-RM-${suffix}`,
        title: 'Mismatched Risk Action',
        description: 'Should fail due to serviceUserId mismatch.',
        sourceModule: 'RISK',
        dueDate: '2026-12-30',
        ownerId: adminUserId,
        riskControlActionId: rcaId,
        serviceUserId: serviceUser2Id,
      },
    });
    assert.equal(riskMismatch.status, 400);
    assert.equal(riskMismatch.json.error.code, 'SERVICE_USER_MISMATCH');

    const riskPlan = await api('/api/action-plans', {
      method: 'POST',
      token: adminToken,
      body: {
        actionRef: `ACT-RK-${suffix}`,
        title: 'Risk Action Plan',
        description: 'Auto-populates serviceUserId from RiskAssessment.',
        sourceModule: 'RISK',
        dueDate: '2026-12-30',
        ownerId: adminUserId,
        riskControlActionId: rcaId,
      },
    });
    assert.equal(riskPlan.status, 201);
    assert.equal(riskPlan.json.data.actionPlan.serviceUserId, serviceUser1Id);
    cleanup.actionPlanIds.push(riskPlan.json.data.actionPlan.id);
  });

  it('rejects HIRED via recruitment stage update (400) and verifies CARE_MANAGER positive access across Phase 4–6', async () => {
    const vacRes = await api('/api/recruitment/vacancies', {
      method: 'POST',
      token: managerToken,
      body: {
        vacancyCode: `VAC-CM-${suffix}`,
        title: 'Night Carer',
        description: 'Care Manager created vacancy.',
        status: 'OPEN',
        hiringManagerId: managerUser.id,
      },
    });
    assert.equal(vacRes.status, 201);
    const vacancyId = vacRes.json.data.vacancy.id;
    cleanup.vacancyIds.push(vacancyId);

    const appRes = await api(`/api/recruitment/vacancies/${vacancyId}/applicants`, {
      method: 'POST',
      token: managerToken,
      body: { firstName: 'Sam', lastName: 'Hill', email: `sam.hill.${suffix}@example.com` },
    });
    assert.equal(appRes.status, 201);
    const applicantId = appRes.json.data.applicant.id;
    cleanup.applicantIds.push(applicantId);

    const badStage = await api(`/api/recruitment/applicants/${applicantId}/stage`, {
      method: 'PATCH',
      token: managerToken,
      body: { stage: 'HIRED' },
    });
    assert.equal(badStage.status, 400);

    // CARE_MANAGER positive access on Staff, Training, Policies, Compliance, Audits, ActionPlans
    const cmStaff = await api('/api/staff', {
      method: 'POST',
      token: managerToken,
      body: {
        employeeCode: `EMP-CM-${suffix}`,
        firstName: 'Manager',
        lastName: 'Created',
        email: `cm.staff.${suffix}@example.com`,
        jobTitle: 'Support Worker',
        startDate: '2026-01-01',
      },
    });
    assert.equal(cmStaff.status, 201);
    cleanup.staffIds.push(cmStaff.json.data.staff.id);

    const cmCourse = await api('/api/training/courses', {
      method: 'POST',
      token: managerToken,
      body: { code: `TRN-CM-${suffix}`, title: 'Fire Safety' },
    });
    assert.equal(cmCourse.status, 201);
    cleanup.trainingCourseIds.push(cmCourse.json.data.course.id);

    const cmPolicy = await api('/api/policies', {
      method: 'POST',
      token: managerToken,
      body: {
        policyCode: `POL-CM-${suffix}`,
        title: 'CM Policy',
        category: 'Operations',
        status: 'ACTIVE',
        reviewDate: '2027-06-01',
        ownerId: managerUser.id,
        contentText: 'Care Manager created policy content.',
      },
    });
    assert.equal(cmPolicy.status, 201);
    cleanup.policyIds.push(cmPolicy.json.data.policy.id);
    cleanup.policyVersionIds.push(cmPolicy.json.data.policy.versions[0].id);

    const cmCompliance = await api('/api/compliance', {
      method: 'POST',
      token: managerToken,
      body: {
        complianceRef: `CMP-CM-${suffix}`,
        scope: 'ORGANIZATION',
        category: 'CQC',
        title: 'CM Compliance Check',
        dueDate: '2027-01-15',
        ownerUserId: managerUser.id,
      },
    });
    assert.equal(cmCompliance.status, 201);
    cleanup.complianceIds.push(cmCompliance.json.data.complianceRecord.id);

    const cmAudit = await api('/api/audits', {
      method: 'POST',
      token: managerToken,
      body: {
        auditRef: `AUD-CM-${suffix}`,
        title: 'CM Audit',
        auditType: 'Internal',
        auditDate: '2026-12-11',
        auditorId: managerUser.id,
      },
    });
    assert.equal(cmAudit.status, 201);
    cleanup.auditIds.push(cmAudit.json.data.audit.id);

    const cmAction = await api('/api/action-plans', {
      method: 'POST',
      token: managerToken,
      body: {
        actionRef: `ACT-CM-${suffix}`,
        title: 'CM General Action',
        description: 'Created by Care Manager.',
        sourceModule: 'GENERAL',
        dueDate: '2027-01-10',
        ownerId: managerUser.id,
      },
    });
    assert.equal(cmAction.status, 201);
    cleanup.actionPlanIds.push(cmAction.json.data.actionPlan.id);
  });
});
