import { AppError } from '../utils/AppError.js';
import { getAssignedServiceUserFilter } from '../utils/assignmentAccess.js';

/**
 * Returns real PostgreSQL aggregations for Management Dashboard widgets
 * scoped by the authenticated actor's role, permissions, and service-user assignments.
 */
export async function getDashboardSummary(actor, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const perms = new Set(actor?.permissions || []);
  const canViewAdmin = perms.has('users:manage') || perms.has('roles:manage');
  const canViewStaff = perms.has('hr:view') || perms.has('staff_records:view');
  const canViewRecruitment = perms.has('recruitment:view');
  const canViewTraining = perms.has('training:view');
  const canViewCompliance = perms.has('compliance:view');
  const canViewAudits = perms.has('audits:view');
  const canViewActionPlans = perms.has('action_plans:view');
  const canViewRisk =
    perms.has('risk_assessments:view') || perms.has('care_plans:view') || canViewActionPlans;
  const canViewPolicies =
    perms.has('policies:view') || perms.has('policies:acknowledge') || perms.has('policies:manage');
  const canViewMeds =
    perms.has('medication_records:view') ||
    perms.has('medication_records:administer') ||
    perms.has('service_users:view');

  const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
  const serviceUserScope = assignedIds !== null ? { id: { in: assignedIds } } : {};
  const marScope = assignedIds !== null ? { serviceUserId: { in: assignedIds } } : {};
  const riskActionScope =
    assignedIds !== null ? { riskAssessment: { serviceUserId: { in: assignedIds } } } : {};

  const now = new Date();
  const thirtyDaysOut = new Date(now);
  thirtyDaysOut.setUTCDate(thirtyDaysOut.getUTCDate() + 30);

  const safeCount = (delegate, args) =>
    delegate?.count
      ? delegate.count(args).catch((err) => {
          console.warn('[dashboard] count fallback:', err?.message || err);
          return 0;
        })
      : Promise.resolve(0);
  const safeFindMany = (delegate, args) =>
    delegate?.findMany
      ? delegate.findMany(args).catch((err) => {
          console.warn('[dashboard] findMany fallback:', err?.message || err);
          return [];
        })
      : Promise.resolve([]);
  const safeGroupBy = (delegate, args) =>
    delegate?.groupBy
      ? delegate.groupBy(args).catch((err) => {
          console.warn('[dashboard] groupBy fallback:', err?.message || err);
          return [];
        })
      : Promise.resolve([]);

  // Run queries in small batches so remote DB connection pools are not saturated at once.
  const [totalUsers, activeUsers, totalRoles, activeServiceUsers, activeStaffCount] =
    await Promise.all([
      canViewAdmin ? safeCount(prisma.user) : Promise.resolve(null),
      canViewAdmin ? safeCount(prisma.user, { where: { isActive: true } }) : Promise.resolve(null),
      canViewAdmin ? safeCount(prisma.role) : Promise.resolve(null),
      safeCount(prisma.serviceUser, { where: { status: 'ACTIVE', ...serviceUserScope } }),
      canViewStaff ? safeCount(prisma.staffProfile, { where: { employmentStatus: 'ACTIVE' } }) : Promise.resolve(null),
    ]);

  const [openActionPlans, openRiskActions, complianceGrouped, auditGrouped, openFindingsCount] =
    await Promise.all([
      canViewActionPlans
        ? safeCount(prisma.actionPlan, { where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } })
        : Promise.resolve(0),
      canViewRisk
        ? safeCount(prisma.riskControlAction, {
            where: { status: { in: ['OPEN', 'IN_PROGRESS'] }, ...riskActionScope },
          })
        : Promise.resolve(0),
      canViewCompliance
        ? safeGroupBy(prisma.complianceRecord, { by: ['status'], _count: { _all: true } })
        : Promise.resolve([]),
      canViewAudits
        ? safeGroupBy(prisma.auditRecord, { by: ['status'], _count: { _all: true } })
        : Promise.resolve([]),
      canViewAudits ? safeCount(prisma.auditFinding, { where: { status: 'OPEN' } }) : Promise.resolve(0),
    ]);

  const [upcomingTrainingRows, expiringDocumentRows, expiringDocumentsCount, recentLogins] =
    await Promise.all([
      canViewTraining
        ? safeFindMany(prisma.trainingRecord, {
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
          })
        : Promise.resolve([]),
      canViewStaff
        ? safeFindMany(prisma.staffDocument, {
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
          })
        : Promise.resolve([]),
      canViewStaff
        ? safeCount(prisma.staffDocument, {
            where: {
              status: { not: 'ARCHIVED' },
              OR: [
                { status: { in: ['EXPIRING_SOON', 'EXPIRED'] } },
                { expiryDate: { lte: thirtyDaysOut } },
              ],
            },
          })
        : Promise.resolve(0),
      canViewAdmin
        ? safeFindMany(prisma.user, {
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
          })
        : Promise.resolve([]),
    ]);

  const [medicationAlertRows, openVacanciesCount, activePoliciesCount] = await Promise.all([
    canViewMeds
      ? safeFindMany(prisma.medicationAdministration, {
          where: {
            ...marScope,
            OR: [{ escalationRequired: true }, { outcome: { in: ['REFUSED', 'OMITTED'] } }],
          },
          include: {
            serviceUser: { select: { id: true, referenceCode: true, firstName: true, lastName: true } },
          },
          orderBy: { administeredAt: 'desc' },
          take: 5,
        })
      : Promise.resolve([]),
    canViewRecruitment ? safeCount(prisma.recruitmentVacancy, { where: { status: 'OPEN' } }) : Promise.resolve(null),
    canViewPolicies ? safeCount(prisma.policyDocument, { where: { status: 'ACTIVE' } }) : Promise.resolve(null),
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

  const overview =
    canViewRecruitment || canViewPolicies
      ? {
          ...(canViewRecruitment ? { openVacancies: openVacanciesCount } : {}),
          ...(canViewPolicies ? { activePolicies: activePoliciesCount } : {}),
        }
      : null;

  return {
    foundation: canViewAdmin
      ? {
          totalUsers,
          activeUsers,
          totalRoles,
        }
      : null,
    overview,
    widgets: {
      totalStaff: canViewStaff
        ? prisma.staffProfile
          ? {
              status: 'active',
              value: activeStaffCount,
              message: 'Active staff profiles in PostgreSQL',
            }
          : {
              status: 'module_pending',
              value: null,
              message: 'Data will appear when Staff Records & HR Management modules are available.',
            }
        : null,
      activeClients: {
        status: 'active',
        value: activeServiceUsers,
        message:
          assignedIds !== null
            ? 'Assigned active service users'
            : 'Active service users in PostgreSQL',
      },
      pendingTasks:
        canViewActionPlans || canViewRisk
          ? {
              status: 'active',
              value: openActionPlans + openRiskActions,
              breakdown: {
                actionPlans: openActionPlans,
                riskControlActions: openRiskActions,
              },
              message: 'Open and in-progress action plans and risk control actions',
            }
          : null,
      complianceOverview: canViewCompliance
        ? {
            status: 'active',
            value: totalCompliance,
            breakdown: complianceBreakdown,
            message: 'Compliance records by status',
          }
        : null,
      upcomingTraining: canViewTraining
        ? {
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
          }
        : null,
      expiringDocuments: canViewStaff
        ? {
            status: 'active',
            value: expiringDocumentsCount,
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
          }
        : null,
      recentActivities: canViewAdmin
        ? {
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
          }
        : null,
      auditStatus: canViewAudits
        ? {
            status: 'active',
            value: openFindingsCount,
            breakdown: auditBreakdown,
            message: 'Open audit findings and audit status breakdown',
          }
        : null,
      medicationAlerts: canViewMeds
        ? {
            status: 'active',
            items: medicationAlertRows.map((m) => ({
              id: m.id,
              serviceUser: `${m.serviceUser.firstName} ${m.serviceUser.lastName}`,
              medicationName: m.medicationNameSnapshot,
              outcome: m.outcome,
              escalationRequired: m.escalationRequired,
              administeredAt: m.administeredAt,
            })),
            message:
              assignedIds !== null
                ? 'Recent MAR escalations, refusals, or omissions for assigned service users'
                : 'Recent MAR escalations, refusals, or omissions',
          }
        : null,
    },
  };
}
