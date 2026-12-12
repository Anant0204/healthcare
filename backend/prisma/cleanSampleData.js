import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  const sampleStaff = await prisma.staffProfile.findMany({
    where: { employeeCode: { startsWith: 'EMP-SAMPLE-' } },
    select: { id: true },
  });
  const staffIds = sampleStaff.map((s) => s.id);

  const sampleServiceUsers = await prisma.serviceUser.findMany({
    where: { referenceCode: { startsWith: 'SU-SAMPLE-' } },
    select: { id: true },
  });
  const suIds = sampleServiceUsers.map((s) => s.id);

  const samplePolicies = await prisma.policyDocument.findMany({
    where: { policyCode: { startsWith: 'POL-SAMPLE-' } },
    select: { id: true },
  });
  const policyIds = samplePolicies.map((p) => p.id);

  const sampleAudits = await prisma.auditRecord.findMany({
    where: { auditRef: { startsWith: 'AUD-SAMPLE-' } },
    select: { id: true },
  });
  const auditIds = sampleAudits.map((a) => a.id);

  const sampleVacancies = await prisma.recruitmentVacancy.findMany({
    where: { vacancyCode: { startsWith: 'VAC-SAMPLE-' } },
    select: { id: true },
  });
  const vacancyIds = sampleVacancies.map((v) => v.id);

  const sampleCourses = await prisma.trainingCourse.findMany({
    where: { code: { startsWith: 'CRS-SAMPLE-' } },
    select: { id: true },
  });
  const courseIds = sampleCourses.map((c) => c.id);

  const sampleRiskAssessments = await prisma.riskAssessment.findMany({
    where: { assessmentRef: { startsWith: 'RA-SAMPLE-' } },
    select: { id: true },
  });
  const raIds = sampleRiskAssessments.map((r) => r.id);

  const sampleCarePlans = await prisma.carePlan.findMany({
    where: { planReference: { startsWith: 'CP-SAMPLE-' } },
    select: { id: true },
  });
  const cpIds = sampleCarePlans.map((c) => c.id);

  // Delete in child-to-parent order
  await prisma.actionPlan.deleteMany({
    where: { actionRef: { startsWith: 'ACT-SAMPLE-' } },
  });

  if (auditIds.length) {
    await prisma.auditFinding.deleteMany({ where: { auditId: { in: auditIds } } });
    await prisma.auditRecord.deleteMany({ where: { id: { in: auditIds } } });
  }

  await prisma.complianceRecord.deleteMany({
    where: { complianceRef: { startsWith: 'CMP-SAMPLE-' } },
  });

  if (policyIds.length) {
    const pvs = await prisma.policyVersion.findMany({
      where: { policyId: { in: policyIds } },
      select: { id: true },
    });
    const pvIds = pvs.map((v) => v.id);
    if (pvIds.length) {
      await prisma.policyAcknowledgement.deleteMany({ where: { policyVersionId: { in: pvIds } } });
      await prisma.policyVersion.deleteMany({ where: { id: { in: pvIds } } });
    }
    await prisma.policyDocument.deleteMany({ where: { id: { in: policyIds } } });
  }

  if (suIds.length) {
    const meds = await prisma.medicationRecord.findMany({
      where: { serviceUserId: { in: suIds } },
      select: { id: true },
    });
    const medIds = meds.map((m) => m.id);
    if (medIds.length) {
      const admins = await prisma.medicationAdministration.findMany({
        where: { medicationRecordId: { in: medIds } },
        select: { id: true },
      });
      const adminIds = admins.map((a) => a.id);
      if (adminIds.length) {
        await prisma.medicationAdministrationCorrection.deleteMany({
          where: { administrationId: { in: adminIds } },
        });
      }
      await prisma.medicationAdministration.deleteMany({
        where: { medicationRecordId: { in: medIds } },
      });
      await prisma.medicationRecord.deleteMany({ where: { id: { in: medIds } } });
    }

    const notes = await prisma.dailyCareNote.findMany({
      where: { serviceUserId: { in: suIds } },
      select: { id: true },
    });
    const noteIds = notes.map((n) => n.id);
    if (noteIds.length) {
      await prisma.dailyCareNoteAmendment.deleteMany({
        where: { dailyCareNoteId: { in: noteIds } },
      });
      await prisma.dailyCareNote.deleteMany({ where: { id: { in: noteIds } } });
    }
  }

  if (raIds.length) {
    await prisma.riskControlAction.deleteMany({ where: { riskAssessmentId: { in: raIds } } });
    await prisma.riskAssessmentVersion.deleteMany({ where: { riskAssessmentId: { in: raIds } } });
    await prisma.riskAssessment.deleteMany({ where: { id: { in: raIds } } });
  }

  if (cpIds.length) {
    await prisma.carePlanReview.deleteMany({ where: { carePlanId: { in: cpIds } } });
    await prisma.carePlanVersion.deleteMany({ where: { carePlanId: { in: cpIds } } });
    await prisma.carePlan.deleteMany({ where: { id: { in: cpIds } } });
  }

  if (suIds.length) {
    await prisma.serviceUserAssignment.deleteMany({ where: { serviceUserId: { in: suIds } } });
    await prisma.serviceUser.deleteMany({ where: { id: { in: suIds } } });
  }

  if (courseIds.length || staffIds.length) {
    await prisma.trainingRecord.deleteMany({
      where: {
        OR: [
          ...(courseIds.length ? [{ courseId: { in: courseIds } }] : []),
          ...(staffIds.length ? [{ staffId: { in: staffIds } }] : []),
        ],
      },
    });
  }
  if (courseIds.length) {
    await prisma.trainingCourse.deleteMany({ where: { id: { in: courseIds } } });
  }

  if (vacancyIds.length) {
    await prisma.recruitmentApplicant.deleteMany({ where: { vacancyId: { in: vacancyIds } } });
    await prisma.recruitmentVacancy.deleteMany({ where: { id: { in: vacancyIds } } });
  }

  if (staffIds.length) {
    await prisma.staffDocument.deleteMany({ where: { staffId: { in: staffIds } } });
    await prisma.staffProfile.deleteMany({ where: { id: { in: staffIds } } });
  }

  console.log('Cleaned all synthetic *-SAMPLE-* records safely.');
}

main()
  .catch((error) => {
    console.error('Failed to clean sample data:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

