import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function addDays(base, days) {
  const d = new Date(base);
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function getActorIds() {
  const users = await prisma.user.findMany({
    where: { isActive: true },
    include: { role: true },
    orderBy: { createdAt: 'asc' },
  });

  const byRole = (roleName) => users.find((u) => u.role?.name === roleName)?.id;
  const fallback = users[0]?.id;

  if (!fallback) {
    throw new Error('No active users found. Run `npm run prisma:seed` first.');
  }

  return {
    adminId: byRole('ADMIN') || fallback,
    managerId: byRole('CARE_MANAGER') || byRole('ADMIN') || fallback,
    nurseId: byRole('NURSE') || byRole('CARE_MANAGER') || fallback,
    workerId: byRole('CARE_WORKER') || fallback,
  };
}

async function main() {
  const now = new Date();
  const { adminId, managerId, nurseId, workerId } = await getActorIds();

  // 1. Staff Profiles & Documents
  const staffSeeds = [
    {
      employeeCode: 'EMP-SAMPLE-001',
      firstName: 'Eleanor',
      lastName: 'Vance',
      email: 'eleanor.vance.sample@beaumontridge.local',
      phone: '07700900101',
      jobTitle: 'Registered Care Manager',
      department: 'Management',
      employmentStatus: 'ACTIVE',
      startDate: addDays(now, -420),
    },
    {
      employeeCode: 'EMP-SAMPLE-002',
      firstName: 'Marcus',
      lastName: 'Sterling',
      email: 'marcus.sterling.sample@beaumontridge.local',
      phone: '07700900102',
      jobTitle: 'Clinical Lead Nurse',
      department: 'Nursing',
      employmentStatus: 'ACTIVE',
      startDate: addDays(now, -300),
    },
    {
      employeeCode: 'EMP-SAMPLE-003',
      firstName: 'Priya',
      lastName: 'Patel',
      email: 'priya.patel.sample@beaumontridge.local',
      phone: '07700900103',
      jobTitle: 'Senior Support Worker',
      department: 'Care Delivery',
      employmentStatus: 'ACTIVE',
      startDate: addDays(now, -210),
    },
    {
      employeeCode: 'EMP-SAMPLE-004',
      firstName: 'Liam',
      lastName: 'OConnor',
      email: 'liam.oconnor.sample@beaumontridge.local',
      phone: '07700900104',
      jobTitle: 'Support Worker',
      department: 'Care Delivery',
      employmentStatus: 'ON_LEAVE',
      startDate: addDays(now, -120),
    },
  ];

  const staffMap = {};
  for (const s of staffSeeds) {
    let staff = await prisma.staffProfile.findUnique({ where: { employeeCode: s.employeeCode } });
    if (!staff) {
      staff = await prisma.staffProfile.create({
        data: { ...s, createdById: adminId, updatedById: adminId },
      });
    }
    staffMap[s.employeeCode] = staff;
  }

  const docCount = await prisma.staffDocument.count({
    where: { staffId: staffMap['EMP-SAMPLE-002'].id },
  });
  if (docCount === 0) {
    await prisma.staffDocument.createMany({
      data: [
        {
          staffId: staffMap['EMP-SAMPLE-001'].id,
          documentType: 'DBS_CHECK',
          title: 'Enhanced DBS Certificate',
          referenceNumber: 'DBS-SAMPLE-001',
          issuedDate: addDays(now, -365),
          expiryDate: addDays(now, 730),
          status: 'VALID',
          createdById: adminId,
          updatedById: adminId,
        },
        {
          staffId: staffMap['EMP-SAMPLE-002'].id,
          documentType: 'NMC_PIN',
          title: 'NMC Registration Renewal',
          referenceNumber: 'NMC-SAMPLE-002',
          issuedDate: addDays(now, -350),
          expiryDate: addDays(now, 14),
          status: 'EXPIRING_SOON',
          createdById: adminId,
          updatedById: adminId,
        },
        {
          staffId: staffMap['EMP-SAMPLE-003'].id,
          documentType: 'RIGHT_TO_WORK',
          title: 'Right to Work Verification',
          referenceNumber: 'RTW-SAMPLE-003',
          issuedDate: addDays(now, -400),
          expiryDate: addDays(now, -5),
          status: 'EXPIRED',
          createdById: adminId,
          updatedById: adminId,
        },
      ],
    });
  }

  // 2. Recruitment Vacancies & Applicants
  const vacancySeeds = [
    {
      vacancyCode: 'VAC-SAMPLE-001',
      title: 'Complex Care Support Worker (Night Shift)',
      department: 'Care Delivery',
      description: 'Supporting residents with complex physical and neurological care needs overnight.',
      status: 'OPEN',
      closingDate: addDays(now, 30),
      hiringManagerId: managerId,
      createdById: adminId,
      updatedById: adminId,
    },
    {
      vacancyCode: 'VAC-SAMPLE-002',
      title: 'Registered Mental Health Nurse (RMN)',
      department: 'Nursing',
      description: 'Clinical lead supporting care plan reviews and medication governance.',
      status: 'CLOSED',
      closingDate: addDays(now, -15),
      hiringManagerId: managerId,
      createdById: adminId,
      updatedById: adminId,
    },
  ];

  const vacancyMap = {};
  for (const v of vacancySeeds) {
    let vac = await prisma.recruitmentVacancy.findUnique({ where: { vacancyCode: v.vacancyCode } });
    if (!vac) {
      vac = await prisma.recruitmentVacancy.create({ data: v });
    }
    vacancyMap[v.vacancyCode] = vac;
  }

  const applicantCount = await prisma.recruitmentApplicant.count({
    where: { vacancyId: vacancyMap['VAC-SAMPLE-001'].id },
  });
  if (applicantCount === 0) {
    await prisma.recruitmentApplicant.createMany({
      data: [
        {
          vacancyId: vacancyMap['VAC-SAMPLE-001'].id,
          firstName: 'Hannah',
          lastName: 'Brooks',
          email: 'hannah.brooks.sample@example.test',
          phone: '07700900201',
          stage: 'INTERVIEW',
          notes: 'Strong complex care background; interview scheduled.',
          createdById: managerId,
          updatedById: managerId,
        },
        {
          vacancyId: vacancyMap['VAC-SAMPLE-001'].id,
          firstName: 'David',
          lastName: 'Kerr',
          email: 'david.kerr.sample@example.test',
          phone: '07700900202',
          stage: 'SCREENING',
          notes: 'NVQ Level 3 Health & Social Care verified.',
          createdById: managerId,
          updatedById: managerId,
        },
        {
          vacancyId: vacancyMap['VAC-SAMPLE-001'].id,
          firstName: 'Sofia',
          lastName: 'Alvarez',
          email: 'sofia.alvarez.sample@example.test',
          phone: '07700900203',
          stage: 'OFFER',
          notes: 'Conditional offer issued pending DBS.',
          createdById: managerId,
          updatedById: managerId,
        },
      ],
    });
  }

  // 3. Training Courses & Records
  const courseSeeds = [
    {
      code: 'CRS-SAMPLE-001',
      title: 'Safeguarding Adults Level 2',
      category: 'Statutory',
      isMandatory: true,
      validityMonths: 12,
      createdById: adminId,
    },
    {
      code: 'CRS-SAMPLE-002',
      title: 'Medication Administration & MAR Competency',
      category: 'Clinical',
      isMandatory: true,
      validityMonths: 12,
      createdById: adminId,
    },
    {
      code: 'CRS-SAMPLE-003',
      title: 'Fire Safety & Evacuation',
      category: 'Health & Safety',
      isMandatory: true,
      validityMonths: 12,
      createdById: adminId,
    },
  ];

  const courseMap = {};
  for (const c of courseSeeds) {
    let course = await prisma.trainingCourse.findUnique({ where: { code: c.code } });
    if (!course) {
      course = await prisma.trainingCourse.create({ data: c });
    }
    courseMap[c.code] = course;
  }

  const trCount = await prisma.trainingRecord.count({
    where: { staffId: staffMap['EMP-SAMPLE-001'].id },
  });
  if (trCount === 0) {
    await prisma.trainingRecord.createMany({
      data: [
        {
          staffId: staffMap['EMP-SAMPLE-001'].id,
          courseId: courseMap['CRS-SAMPLE-001'].id,
          status: 'COMPLETED',
          completedDate: addDays(now, -90),
          expiryDate: addDays(now, 275),
          certificateRef: 'CERT-SAMPLE-001',
          recordedById: adminId,
          updatedById: adminId,
        },
        {
          staffId: staffMap['EMP-SAMPLE-002'].id,
          courseId: courseMap['CRS-SAMPLE-002'].id,
          status: 'COMPLETED',
          completedDate: addDays(now, -345),
          expiryDate: addDays(now, 20),
          certificateRef: 'CERT-SAMPLE-002',
          recordedById: adminId,
          updatedById: adminId,
        },
        {
          staffId: staffMap['EMP-SAMPLE-003'].id,
          courseId: courseMap['CRS-SAMPLE-003'].id,
          status: 'SCHEDULED',
          scheduledDate: addDays(now, 10),
          notes: 'Booked for morning cohort.',
          recordedById: managerId,
          updatedById: managerId,
        },
      ],
    });
  }

  // 4. Service Users & Assignments
  const suSeeds = [
    {
      referenceCode: 'SU-SAMPLE-001',
      firstName: 'Arthur',
      lastName: 'Pendelton',
      preferredName: 'Artie',
      dateOfBirth: new Date('1952-04-18T00:00:00.000Z'),
      gender: 'Male',
      phone: '02079460101',
      email: 'arthur.pendelton.sample@example.test',
      addressLine1: '14 Beaumont Ridge Close',
      city: 'London',
      postcode: 'SW1A 1AA',
      emergencyContactName: 'Clara Pendelton',
      emergencyContactPhone: '07700900301',
      emergencyContactRel: 'Daughter',
      status: 'ACTIVE',
      createdById: managerId,
      updatedById: managerId,
    },
    {
      referenceCode: 'SU-SAMPLE-002',
      firstName: 'Beatrice',
      lastName: 'Holloway',
      preferredName: 'Bea',
      dateOfBirth: new Date('1960-09-22T00:00:00.000Z'),
      gender: 'Female',
      phone: '02079460102',
      email: 'beatrice.holloway.sample@example.test',
      addressLine1: '22 Oakwood Terrace',
      city: 'Manchester',
      postcode: 'M1 1AE',
      emergencyContactName: 'Thomas Holloway',
      emergencyContactPhone: '07700900302',
      emergencyContactRel: 'Son',
      status: 'ACTIVE',
      createdById: managerId,
      updatedById: managerId,
    },
    {
      referenceCode: 'SU-SAMPLE-003',
      firstName: 'George',
      lastName: 'Whitaker',
      preferredName: null,
      dateOfBirth: new Date('1948-11-05T00:00:00.000Z'),
      gender: 'Male',
      phone: '02079460103',
      email: 'george.whitaker.sample@example.test',
      addressLine1: '7 Meadow View',
      city: 'Leeds',
      postcode: 'LS1 4AP',
      emergencyContactName: 'Helen Whitaker',
      emergencyContactPhone: '07700900303',
      emergencyContactRel: 'Spouse',
      status: 'INACTIVE',
      createdById: managerId,
      updatedById: managerId,
    },
  ];

  const suMap = {};
  for (const su of suSeeds) {
    let record = await prisma.serviceUser.findUnique({ where: { referenceCode: su.referenceCode } });
    if (!record) {
      record = await prisma.serviceUser.create({ data: su });
    }
    suMap[su.referenceCode] = record;
  }

  for (const ref of ['SU-SAMPLE-001', 'SU-SAMPLE-002']) {
    const existingAssign = await prisma.serviceUserAssignment.findFirst({
      where: { serviceUserId: suMap[ref].id, userId: workerId, isActive: true },
    });
    if (!existingAssign) {
      await prisma.serviceUserAssignment.create({
        data: {
          serviceUserId: suMap[ref].id,
          userId: workerId,
          assignedById: managerId,
          assignmentSource: 'MANUAL',
          isActive: true,
        },
      });
    }
  }

  // 5. Care Plans, Versions & Reviews
  const cpSeeds = [
    {
      planReference: 'CP-SAMPLE-001',
      serviceUserId: suMap['SU-SAMPLE-001'].id,
      title: 'Mobility & Personal Care Support Plan',
      domain: 'Personal Care & Mobility',
      summary: 'Two-carer transfer support and morning personal hygiene routine.',
      goals: 'Maintain safe mobility and skin integrity with dignified morning support.',
      supportNeeds: 'Requires hoist transfer and pressure area monitoring.',
      status: 'ACTIVE',
      startDate: addDays(now, -60),
      nextReviewDate: addDays(now, 30),
      leadOwnerId: nurseId,
      createdById: nurseId,
      updatedById: nurseId,
    },
    {
      planReference: 'CP-SAMPLE-002',
      serviceUserId: suMap['SU-SAMPLE-002'].id,
      title: 'Nutrition, Hydration & Diabetes Support',
      domain: 'Nutrition & Clinical',
      summary: 'Balanced meal prompting, fluid chart monitoring, and blood glucose checks.',
      goals: 'Maintain target hydration of 1.5L/day and stable blood glucose.',
      supportNeeds: 'Verbal prompting at mealtimes and diabetic snack availability.',
      status: 'UNDER_REVIEW',
      startDate: addDays(now, -90),
      nextReviewDate: addDays(now, 7),
      leadOwnerId: workerId,
      createdById: managerId,
      updatedById: managerId,
    },
    {
      planReference: 'CP-SAMPLE-003',
      serviceUserId: suMap['SU-SAMPLE-001'].id,
      title: 'Community Engagement & Social Wellbeing',
      domain: 'Social & Wellbeing',
      summary: 'Weekly supported community outings and family video calls.',
      goals: 'Reduce social isolation with 2 structured activities per week.',
      supportNeeds: '1:1 escort for local park walks.',
      status: 'DRAFT',
      startDate: addDays(now, 3),
      nextReviewDate: addDays(now, 90),
      leadOwnerId: managerId,
      createdById: managerId,
      updatedById: managerId,
    },
  ];

  const cpMap = {};
  for (const cp of cpSeeds) {
    let plan = await prisma.carePlan.findUnique({ where: { planReference: cp.planReference } });
    if (!plan) {
      plan = await prisma.carePlan.create({
        data: {
          ...cp,
          versions: {
            create: {
              versionNumber: 1,
              snapshot: { title: cp.title, domain: cp.domain, summary: cp.summary, status: cp.status },
              changeReason: 'Initial sample care plan creation',
              createdById: cp.createdById,
            },
          },
        },
      });
    }
    cpMap[cp.planReference] = plan;
  }

  const reviewCount = await prisma.carePlanReview.count({
    where: { carePlanId: cpMap['CP-SAMPLE-001'].id },
  });
  if (reviewCount === 0) {
    await prisma.carePlanReview.create({
      data: {
        carePlanId: cpMap['CP-SAMPLE-001'].id,
        reviewedById: nurseId,
        outcome: 'NO_CHANGES_REQUIRED',
        notes: 'Routine monthly review completed; current controls remain effective.',
        nextReviewDate: addDays(now, 30),
        resultingVersion: 1,
      },
    });
  }

  // 6. Risk Assessments & Control Actions
  let ra1 = await prisma.riskAssessment.findUnique({ where: { assessmentRef: 'RA-SAMPLE-001' } });
  if (!ra1) {
    ra1 = await prisma.riskAssessment.create({
      data: {
        assessmentRef: 'RA-SAMPLE-001',
        serviceUserId: suMap['SU-SAMPLE-001'].id,
        carePlanId: cpMap['CP-SAMPLE-001'].id,
        category: 'Falls & Mobility',
        title: 'Bedroom & Bathroom Transfer Falls Risk',
        hazardDescription: 'Risk of fall during morning transfers from bed to wheelchair.',
        existingControls: 'Non-slip flooring, bed rails assessment, and two-staff hoist procedure.',
        likelihoodScore: 3,
        severityScore: 4,
        riskLevel: 'HIGH',
        status: 'ACTIVE',
        responsibleUserId: nurseId,
        assessedDate: addDays(now, -30),
        nextReviewDate: addDays(now, 30),
        createdById: nurseId,
        updatedById: nurseId,
        versions: {
          create: {
            versionNumber: 1,
            snapshot: { title: 'Bedroom & Bathroom Transfer Falls Risk', riskLevel: 'HIGH' },
            changeReason: 'Initial sample risk assessment',
            createdById: nurseId,
          },
        },
      },
    });
  }

  let riskAction1 = await prisma.riskControlAction.findFirst({
    where: { riskAssessmentId: ra1.id },
  });
  if (!riskAction1) {
    riskAction1 = await prisma.riskControlAction.create({
      data: {
        riskAssessmentId: ra1.id,
        description: 'Complete quarterly sling inspection and log serial number.',
        ownerUserId: nurseId,
        dueDate: addDays(now, 14),
        status: 'OPEN',
        createdById: nurseId,
      },
    });
  }

  // 7. Daily Care Notes & Amendments
  const notesCount = await prisma.dailyCareNote.count({
    where: { serviceUserId: suMap['SU-SAMPLE-001'].id },
  });
  if (notesCount === 0) {
    const note1 = await prisma.dailyCareNote.create({
      data: {
        serviceUserId: suMap['SU-SAMPLE-001'].id,
        carePlanId: cpMap['CP-SAMPLE-001'].id,
        recordedById: workerId,
        activityAt: addDays(now, -1),
        shiftType: 'MORNING',
        category: 'Personal Care & Mobility',
        noteText: 'Assisted with morning wash and hoist transfer. Good appetite at breakfast.',
        escalationRequired: false,
      },
    });

    await prisma.dailyCareNoteAmendment.create({
      data: {
        dailyCareNoteId: note1.id,
        amendmentNumber: 1,
        amendmentText: 'Addendum: Fluid intake recorded as 450ml by 11:00.',
        reason: 'Added morning fluid total after chart check',
        amendedById: workerId,
      },
    });

    await prisma.dailyCareNote.create({
      data: {
        serviceUserId: suMap['SU-SAMPLE-002'].id,
        carePlanId: cpMap['CP-SAMPLE-002'].id,
        recordedById: nurseId,
        activityAt: addDays(now, 0),
        shiftType: 'AFTERNOON',
        category: 'Nutrition & Hydration',
        noteText: 'Afternoon hydration prompted; resident appeared slightly fatigued, monitoring.',
        escalationRequired: true,
        escalationNotes: 'Clinical nurse notified to check evening observations.',
      },
    });
  }

  // 8. Medication Records (MAR) & Administrations
  let med1 = await prisma.medicationRecord.findFirst({
    where: { serviceUserId: suMap['SU-SAMPLE-001'].id, medicationName: 'Amlodipine (Sample)' },
  });
  if (!med1) {
    med1 = await prisma.medicationRecord.create({
      data: {
        serviceUserId: suMap['SU-SAMPLE-001'].id,
        medicationName: 'Amlodipine (Sample)',
        dose: '5mg',
        route: 'Oral',
        frequency: 'Once daily (Morning)',
        instructions: 'Administer with water after breakfast.',
        status: 'ACTIVE',
        startDate: addDays(now, -45),
        createdById: nurseId,
        updatedById: nurseId,
      },
    });
  }

  let med2 = await prisma.medicationRecord.findFirst({
    where: { serviceUserId: suMap['SU-SAMPLE-002'].id, medicationName: 'Metformin (Sample)' },
  });
  if (!med2) {
    med2 = await prisma.medicationRecord.create({
      data: {
        serviceUserId: suMap['SU-SAMPLE-002'].id,
        medicationName: 'Metformin (Sample)',
        dose: '500mg',
        route: 'Oral',
        frequency: 'Twice daily with meals',
        instructions: 'Check blood glucose prior to administration.',
        status: 'ACTIVE',
        startDate: addDays(now, -30),
        createdById: nurseId,
        updatedById: nurseId,
      },
    });
  }

  const marCount = await prisma.medicationAdministration.count({
    where: { medicationRecordId: med1.id },
  });
  if (marCount === 0) {
    await prisma.medicationAdministration.createMany({
      data: [
        {
          medicationRecordId: med1.id,
          serviceUserId: suMap['SU-SAMPLE-001'].id,
          medicationNameSnapshot: med1.medicationName,
          doseSnapshot: med1.dose,
          routeSnapshot: med1.route,
          frequencySnapshot: med1.frequency,
          isPrnSnapshot: false,
          administeredAt: addDays(now, -1),
          outcome: 'ADMINISTERED',
          outcomeReason: 'Taken without difficulty.',
          administeredById: nurseId,
        },
        {
          medicationRecordId: med2.id,
          serviceUserId: suMap['SU-SAMPLE-002'].id,
          medicationNameSnapshot: med2.medicationName,
          doseSnapshot: med2.dose,
          routeSnapshot: med2.route,
          frequencySnapshot: med2.frequency,
          isPrnSnapshot: false,
          administeredAt: now,
          outcome: 'REFUSED',
          outcomeReason: 'Resident declined morning dose due to nausea; GP review requested.',
          administeredById: nurseId,
        },
      ],
    });
  }

  // 9. Policies, Versions & Acknowledgements
  let pol1 = await prisma.policyDocument.findUnique({ where: { policyCode: 'POL-SAMPLE-001' } });
  if (!pol1) {
    pol1 = await prisma.policyDocument.create({
      data: {
        policyCode: 'POL-SAMPLE-001',
        title: 'Medication Administration & MAR Governance Policy',
        category: 'Clinical Governance',
        status: 'ACTIVE',
        currentVersion: 1,
        reviewDate: addDays(now, 180),
        ownerId: managerId,
        createdById: adminId,
        updatedById: adminId,
      },
    });
    const pv1 = await prisma.policyVersion.create({
      data: {
        policyId: pol1.id,
        versionNumber: 1,
        contentText:
          'All staff administering medication must complete competency training, verify the 6 rights of administration, and record outcomes contemporaneously on the MAR chart.',
        changeReason: 'Initial approved sample policy version',
        createdById: adminId,
      },
    });
    await prisma.policyAcknowledgement.create({
      data: {
        policyVersionId: pv1.id,
        staffId: staffMap['EMP-SAMPLE-002'].id,
        acknowledgementMethod: 'ADMIN_RECORDED',
        recordedById: adminId,
      },
    });
  }

  let pol2 = await prisma.policyDocument.findUnique({ where: { policyCode: 'POL-SAMPLE-002' } });
  if (!pol2) {
    pol2 = await prisma.policyDocument.create({
      data: {
        policyCode: 'POL-SAMPLE-002',
        title: 'Safeguarding & Whistleblowing Procedure',
        category: 'Safeguarding',
        status: 'UNDER_REVIEW',
        currentVersion: 1,
        reviewDate: addDays(now, 15),
        ownerId: managerId,
        createdById: adminId,
        updatedById: adminId,
      },
    });
    await prisma.policyVersion.create({
      data: {
        policyId: pol2.id,
        versionNumber: 1,
        contentText:
          'Any suspected abuse or neglect must be reported immediately to the Registered Care Manager and local safeguarding authority.',
        changeReason: 'Initial sample safeguarding policy',
        createdById: adminId,
      },
    });
  }

  // 10. Compliance Records
  let cmp1 = await prisma.complianceRecord.findUnique({ where: { complianceRef: 'CMP-SAMPLE-001' } });
  if (!cmp1) {
    cmp1 = await prisma.complianceRecord.create({
      data: {
        complianceRef: 'CMP-SAMPLE-001',
        scope: 'ORGANIZATION',
        category: 'Fire & Health Safety',
        title: 'Annual Fire Risk Assessment Inspection',
        description: 'Statutory building fire risk assessment and alarm certification.',
        status: 'COMPLIANT',
        dueDate: addDays(now, 120),
        lastCheckedAt: addDays(now, -30),
        ownerUserId: managerId,
        createdById: adminId,
        updatedById: adminId,
      },
    });
  }

  let cmp2 = await prisma.complianceRecord.findUnique({ where: { complianceRef: 'CMP-SAMPLE-002' } });
  if (!cmp2) {
    cmp2 = await prisma.complianceRecord.create({
      data: {
        complianceRef: 'CMP-SAMPLE-002',
        scope: 'STAFF',
        staffId: staffMap['EMP-SAMPLE-003'].id,
        category: 'Right to Work',
        title: 'Staff Right-to-Work Re-verification',
        description: 'Follow-up verification required for expiring visa document.',
        status: 'OVERDUE',
        dueDate: addDays(now, -5),
        ownerUserId: managerId,
        createdById: adminId,
        updatedById: adminId,
      },
    });
  }

  // 11. Audits & Findings
  let aud1 = await prisma.auditRecord.findUnique({ where: { auditRef: 'AUD-SAMPLE-001' } });
  if (!aud1) {
    aud1 = await prisma.auditRecord.create({
      data: {
        auditRef: 'AUD-SAMPLE-001',
        title: 'Monthly Medication & MAR Chart Audit',
        auditType: 'Medication Safety',
        scopeSummary: 'All active Service Users',
        status: 'IN_PROGRESS',
        auditDate: addDays(now, -2),
        auditorId: managerId,
        createdById: managerId,
        updatedById: managerId,
      },
    });
  }

  let finding1 = await prisma.auditFinding.findFirst({
    where: { auditId: aud1.id, findingNumber: 1 },
  });
  if (!finding1) {
    finding1 = await prisma.auditFinding.create({
      data: {
        auditId: aud1.id,
        findingNumber: 1,
        description: 'Ensure GP follow-up outcome is documented within 24 hours of a refused dose.',
        severity: 'HIGH',
        status: 'OPEN',
        recommendation: 'Log GP follow-up within 24 hours on clinical handover.',
        createdById: managerId,
      },
    });
  }

  // 12. Action Plans (across AUDIT, COMPLIANCE, RISK, GENERAL)
  const actionSeeds = [
    {
      actionRef: 'ACT-SAMPLE-001',
      title: 'Document GP Follow-up for Refused MAR Dose',
      description: 'Update clinical handover log and confirm GP advice for Beatrice Holloway.',
      sourceModule: 'AUDIT',
      auditFindingId: finding1.id,
      serviceUserId: suMap['SU-SAMPLE-002'].id,
      priority: 'HIGH',
      status: 'OPEN',
      dueDate: addDays(now, 5),
      ownerId: nurseId,
      createdById: managerId,
      updatedById: managerId,
    },
    {
      actionRef: 'ACT-SAMPLE-002',
      title: 'Complete Right-to-Work Document Renewal',
      description: 'Collect updated share code and upload verified document to Staff Records.',
      sourceModule: 'COMPLIANCE',
      complianceRecordId: cmp2.id,
      priority: 'HIGH',
      status: 'IN_PROGRESS',
      dueDate: addDays(now, 3),
      ownerId: managerId,
      createdById: adminId,
      updatedById: adminId,
    },
    {
      actionRef: 'ACT-SAMPLE-003',
      title: 'Inspect Hoist Sling Serial & LOLER Tag',
      description: 'Verify sling integrity and update risk control action log.',
      sourceModule: 'RISK',
      riskControlActionId: riskAction1.id,
      serviceUserId: suMap['SU-SAMPLE-001'].id,
      priority: 'MEDIUM',
      status: 'OPEN',
      dueDate: addDays(now, 14),
      ownerId: nurseId,
      createdById: nurseId,
      updatedById: nurseId,
    },
    {
      actionRef: 'ACT-SAMPLE-004',
      title: 'Quarterly Care Quality Folder Review',
      description: 'Review archived resident files and confirm index completeness.',
      sourceModule: 'GENERAL',
      priority: 'LOW',
      status: 'COMPLETED',
      dueDate: addDays(now, -10),
      completedAt: addDays(now, -12),
      ownerId: managerId,
      createdById: adminId,
      updatedById: adminId,
    },
  ];

  for (const act of actionSeeds) {
    const existing = await prisma.actionPlan.findUnique({ where: { actionRef: act.actionRef } });
    if (!existing) {
      await prisma.actionPlan.create({ data: act });
    }
  }

  console.log('Seeded synthetic sample data across all 14 modules successfully.');
}

main()
  .catch((error) => {
    console.error('Failed to seed sample data:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
