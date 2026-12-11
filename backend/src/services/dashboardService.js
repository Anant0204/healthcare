import { AppError } from '../utils/AppError.js';

/**
 * Returns real PostgreSQL aggregations for Management Dashboard widgets
 * across foundation, clinical, HR, training, policy, compliance, and audit modules.
 */
export async function getDashboardSummary(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const now = new Date();
  const thirtyDaysOut = new Date(now);
  thirtyDaysOut.setUTCDate(thirtyDaysOut.getUTCDate() + 30);

  const safeCount = (delegate, args) => (delegate?.count ? delegate.count(args) : Promise.resolve(0));
  const safeFindMany = (delegate, args) => (delegate?.findMany ? delegate.findMany(args) : Promise.resolve([]));
  const safeGroupBy = (delegate, args) => (delegate?.groupBy ? delegate.groupBy(args) : Promise.resolve([]));

  const [
    totalUsers,
    activeUsers,
    totalRoles,
    activeServiceUsers,
    activeStaffCount,
    openActionPlans,
    openRiskActions,
    complianceGrouped,
    upcomingTrainingRows,
    expiringDocumentRows,
    recentLogins,
    auditGrouped,
    openFindingsCount,
    medicationAlertRows,
    openVacanciesCount,
    activePoliciesCount,
  ] = await Promise.all([
    safeCount(prisma.user),
    safeCount(prisma.user, { where: { isActive: true } }),
    safeCount(prisma.role),
    safeCount(prisma.serviceUser, { where: { status: 'ACTIVE' } }),
    safeCount(prisma.staffProfile, { where: { employmentStatus: 'ACTIVE' } }),
    safeCount(prisma.actionPlan, { where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    safeCount(prisma.riskControlAction, { where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    safeGroupBy(prisma.complianceRecord, { by: ['status'], _count: { _all: true } }),
    safeFindMany(prisma.trainingRecord, {
      where: {
        OR: [
          { status: 'SCHEDULED' },
          { status: 'COMPLETED', expiryDate: { lte: thirtyDaysOut } },
          { status: 'EXPIRED' },
        ],
      },
      include: {
        staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
        course: { select: { id: true, code: true, title: true } },
      },
      orderBy: [{ expiryDate: 'asc' }, { scheduledDate: 'asc' }],
      take: 5,
    }),
    safeFindMany(prisma.staffDocument, {
      where: {
        status: { not: 'ARCHIVED' },
        OR: [
          { status: { in: ['EXPIRING_SOON', 'EXPIRED'] } },
          { expiryDate: { lte: thirtyDaysOut } },
        ],
      },
      include: {
        staff: { select: { id: true, employeeCode: true, firstName: true, lastName: true } },
      },
      orderBy: [{ expiryDate: 'asc' }],
      take: 5,
    }),
    safeFindMany(prisma.user, {
      where: { lastLoginAt: { not: null } },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        lastLoginAt: true,
        role: { select: { name: true } },
      },
      orderBy: { lastLoginAt: 'desc' },
      take: 5,
    }),
    safeGroupBy(prisma.auditRecord, { by: ['status'], _count: { _all: true } }),
    safeCount(prisma.auditFinding, { where: { status: 'OPEN' } }),
    safeFindMany(prisma.medicationAdministration, {
      where: {
        OR: [{ escalationRequired: true }, { outcome: { in: ['REFUSED', 'OMITTED'] } }],
      },
      include: {
        serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
      },
      orderBy: { administeredAt: 'desc' },
      take: 5,
    }),
    safeCount(prisma.recruitmentVacancy, { where: { status: 'OPEN' } }),
    safeCount(prisma.policyDocument, { where: { status: 'ACTIVE' } }),
  ]);

  const complianceBreakdown = { COMPLIANT: 0, DUE_SOON: 0, OVERDUE: 0, NON_COMPLIANT: 0, ARCHIVED: 0 };
  for (const row of complianceGrouped) {
    complianceBreakdown[row.status] = row._count._all;
  }
  const totalCompliance = Object.values(complianceBreakdown).reduce((a, b) => a + b, 0);

  const auditBreakdown = { PLANNED: 0, IN_PROGRESS: 0, COMPLETED: 0, ARCHIVED: 0 };
  for (const row of auditGrouped) {
    auditBreakdown[row.status] = row._count._all;
  }

  return {
    foundation: {
      totalUsers,
      activeUsers,
      totalRoles,
    },
    overview: {
      openVacancies: openVacanciesCount,
      activePolicies: activePoliciesCount,
    },
    widgets: {
      totalStaff: prisma.staffProfile
        ? {
            status: 'active',
            value: activeStaffCount,
            message: 'Active staff profiles in PostgreSQL',
          }
        : {
            status: 'module_pending',
            value: null,
            message: 'Data will appear when Staff Records & HR Management modules are available.',
          },
      activeClients: {
        status: 'active',
        value: activeServiceUsers,
        message: 'Active service users in PostgreSQL',
      },
      pendingTasks: {
        status: 'active',
        value: openActionPlans + openRiskActions,
        breakdown: {
          actionPlans: openActionPlans,
          riskControlActions: openRiskActions,
        },
        message: 'Open and in-progress action plans and risk control actions',
      },
      complianceOverview: {
        status: 'active',
        value: totalCompliance,
        breakdown: complianceBreakdown,
        message: 'Compliance records by status',
      },
      upcomingTraining: {
        status: 'active',
        items: upcomingTrainingRows.map((t) => ({
          id: t.id,
          staffName: `${t.staff.firstName} ${t.staff.lastName}`,
          employeeCode: t.staff.employeeCode,
          courseTitle: t.course.title,
          status: t.status,
          scheduledDate: t.scheduledDate,
          expiryDate: t.expiryDate,
        })),
        message: 'Scheduled and upcoming expiring training records',
      },
      expiringDocuments: {
        status: 'active',
        items: expiringDocumentRows.map((d) => ({
          id: d.id,
          staffName: `${d.staff.firstName} ${d.staff.lastName}`,
          employeeCode: d.staff.employeeCode,
          title: d.title,
          documentType: d.documentType,
          status: d.status,
          expiryDate: d.expiryDate,
        })),
        message: 'Expiring or expired staff compliance documents',
      },
      recentActivities: {
        status: 'active',
        items: recentLogins.map((u) => ({
          id: u.id,
          actor: `${u.firstName} ${u.lastName}`,
          role: u.role?.name || 'User',
          event: 'Authenticated session started',
          timestamp: u.lastLoginAt,
        })),
        message:
          recentLogins.length === 0
            ? 'No recent authentication activity recorded yet.'
            : 'Recent authentication activity',
      },
      auditStatus: {
        status: 'active',
        value: openFindingsCount,
        breakdown: auditBreakdown,
        message: 'Open audit findings and audit status breakdown',
      },
      medicationAlerts: {
        status: 'active',
        items: medicationAlertRows.map((m) => ({
          id: m.id,
          serviceUser: `${m.serviceUser.firstName} ${m.serviceUser.lastName}`,
          medicationName: m.medicationNameSnapshot,
          outcome: m.outcome,
          escalationRequired: m.escalationRequired,
          administeredAt: m.administeredAt,
        })),
        message: 'Recent MAR escalations, refusals, or omissions',
      },
    },
  };
}
