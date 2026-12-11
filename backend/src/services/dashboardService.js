import { AppError } from '../utils/AppError.js';

/**
 * Returns real database counts for implemented foundation entities (Users, Roles)
 * and honest unimplemented states for Phase 3+ clinical/HR/compliance modules.
 */
export async function getDashboardSummary(prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const [totalUsers, activeUsers, totalRoles, activeServiceUsers, recentLogins] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isActive: true } }),
    prisma.role.count(),
    prisma.serviceUser.count({ where: { status: 'ACTIVE' } }),
    prisma.user.findMany({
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
  ]);

  return {
    foundation: {
      totalUsers,
      activeUsers,
      totalRoles,
    },
    widgets: {
      totalStaff: {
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
        status: 'module_pending',
        value: null,
        message: 'Data will appear when Action Plans module is available.',
      },
      complianceOverview: {
        status: 'module_pending',
        value: null,
        message: 'Data will appear when Compliance Management module is available.',
      },
      upcomingTraining: {
        status: 'module_pending',
        items: [],
        message: 'Data will appear when Training & Development module is available.',
      },
      expiringDocuments: {
        status: 'module_pending',
        items: [],
        message: 'Data will appear when Staff Records & Policies modules are available.',
      },
      recentActivities: {
        status: 'partial_foundation',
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
            : 'Showing recent authentication activity. Care & HR activity will appear in future phases.',
      },
      auditStatus: {
        status: 'module_pending',
        value: null,
        message: 'Data will appear when Audits & Inspections module is available.',
      },
      medicationAlerts: {
        status: 'module_pending',
        items: [],
        message: 'Data will appear when Medication Records (MAR) module is available.',
      },
    },
  };
}

