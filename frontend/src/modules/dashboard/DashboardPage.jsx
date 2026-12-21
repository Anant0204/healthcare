import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  HeartHandshake,
  ListChecks,
  ShieldCheck,
  GraduationCap,
  FileWarning,
  Activity,
  ClipboardCheck,
  Pill,
  RefreshCw,
  AlertCircle,
  UserPlus,
  FileText,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { fetchDashboardSummary } from '@/services/dashboardService';
import { getVisibleDashboardTiles, getVisibleManagerTiles } from '@/utils/dashboardTiles';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function EmptyWidgetState({ message }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs sm:text-sm text-slate-600">
      {message || 'No records available yet.'}
    </div>
  );
}

function StatusBreakdownBar({ breakdown, colorMap, labelMap }) {
  const entries = Object.entries(breakdown || {});
  const total = entries.reduce((sum, [, count]) => sum + count, 0);

  if (!entries.length) {
    return <EmptyWidgetState message="No status breakdown available." />;
  }

  return (
    <div className="space-y-3">
      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
        {total > 0 &&
          entries.map(([key, count]) => {
            if (!count) return null;
            const widthPct = (count / total) * 100;
            return (
              <div
                key={key}
                style={{ width: `${widthPct}%` }}
                className={colorMap[key] || 'bg-slate-400'}
                title={`${labelMap[key] || key}: ${count}`}
              />
            );
          })}
      </div>
      <div className="flex flex-wrap gap-2">
        {entries.map(([key, count]) => (
          <div
            key={key}
            className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50/60 px-2 py-1 text-xs"
          >
            <span className={`h-2 w-2 rounded-full ${colorMap[key] || 'bg-slate-400'}`} />
            <span className="text-slate-600">{labelMap[key] || key}:</span>
            <span className="font-semibold text-navy-900">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function getAdaptiveGridClass(count, maxCols = 4) {
  if (count <= 1) return 'grid-cols-1';
  if (count === 2) return 'grid-cols-1 sm:grid-cols-2';
  if (count === 3) return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
  if (maxCols >= 5 && count >= 5) return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-5';
  return 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-4';
}

function formatDate(value) {
  if (!value) return '--';
  return String(value).slice(0, 10);
}

export function DashboardPage() {
  const { user, hasPermission } = useAuth();
  const isAdmin = user?.role?.name === 'ADMIN';
  const visibleTiles = getVisibleDashboardTiles(hasPermission);
  const visibleManagerTiles = getVisibleManagerTiles(hasPermission, user?.role?.name);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchDashboardSummary();
      setSummary(data);
    } catch (err) {
      setError(err.message || 'Unable to load dashboard summary.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const widgets = summary?.widgets;
  const foundation = summary?.foundation;
  const overview = summary?.overview;

  const kpiCards = [
    {
      key: 'totalStaff',
      title: 'Total Active Staff',
      icon: Users,
      widget: widgets?.totalStaff,
    },
    {
      key: 'activeClients',
      title: 'Active Clients',
      icon: HeartHandshake,
      widget: widgets?.activeClients,
    },
    {
      key: 'pendingTasks',
      title: 'Pending Tasks',
      icon: ListChecks,
      widget: widgets?.pendingTasks,
    },
    {
      key: 'complianceOverview',
      title: 'Compliance Records',
      icon: ShieldCheck,
      widget: widgets?.complianceOverview,
    },
  ];
  const isInitialLoading = loading && !summary;
  const visibleKpiCards = kpiCards.filter((item) => Boolean(item.widget));
  const showOpenVacancies = overview?.openVacancies !== undefined;
  const showActivePolicies = overview?.activePolicies !== undefined;
  const showFoundation = Boolean(foundation);
  const overviewCardCount =
    (showOpenVacancies ? 1 : 0) + (showActivePolicies ? 1 : 0) + (showFoundation ? 3 : 0);
  const showOverviewSection = overviewCardCount > 0;
  const showComplianceCard = Boolean(widgets?.complianceOverview);
  const showAuditCard = Boolean(widgets?.auditStatus);
  const complianceAuditCount = (showComplianceCard ? 1 : 0) + (showAuditCard ? 1 : 0);
  const showTrainingCard = Boolean(widgets?.upcomingTraining);
  const showExpiringDocsCard = Boolean(widgets?.expiringDocuments);
  const showRecentActivitiesCard = Boolean(widgets?.recentActivities);
  const showMedicationAlertsCard = Boolean(widgets?.medicationAlerts);

  const activityColumns = [
    { key: 'actor', header: 'User' },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <Badge variant="neutral">{row.role}</Badge>,
    },
    { key: 'event', header: 'Event' },
    {
      key: 'timestamp',
      header: 'Time',
      render: (row) => (row.timestamp ? new Date(row.timestamp).toLocaleString() : '--'),
    },
  ];

  const trainingColumns = [
    {
      key: 'staffName',
      header: 'Staff',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.staffName}</p>
          <p className="font-mono text-xs text-slate-500">{row.employeeCode}</p>
        </div>
      ),
    },
    { key: 'courseTitle', header: 'Course' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'EXPIRED' ? 'danger' : row.status === 'SCHEDULED' ? 'teal' : 'warning'}>
          {row.status}
        </Badge>
      ),
    },
    {
      key: 'date',
      header: 'Scheduled / Expiry',
      render: (row) => formatDate(row.expiryDate || row.scheduledDate),
    },
  ];

  const documentColumns = [
    {
      key: 'staffName',
      header: 'Staff',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.staffName}</p>
          <p className="font-mono text-xs text-slate-500">{row.employeeCode}</p>
        </div>
      ),
    },
    {
      key: 'title',
      header: 'Document',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">{row.documentType}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.status === 'EXPIRED' ? 'danger' : 'warning'}>{row.status}</Badge>
      ),
    },
    {
      key: 'expiryDate',
      header: 'Expiry Date',
      render: (row) => formatDate(row.expiryDate),
    },
  ];

  const medicationAlertColumns = [
    { key: 'serviceUser', header: 'Service User' },
    { key: 'medicationName', header: 'Medication' },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (row) => (
        <Badge variant={row.escalationRequired ? 'danger' : 'warning'}>{row.outcome}</Badge>
      ),
    },
    {
      key: 'administeredAt',
      header: 'Recorded',
      render: (row) => (row.administeredAt ? new Date(row.administeredAt).toLocaleString() : '--'),
    },
  ];

  const careTilesSection =
    visibleTiles.length > 0 ? (
      <section aria-label="Care & Operational Tiles" className="space-y-3">
        {isAdmin && (
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Care Records
          </h2>
        )}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {visibleTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.id}
                to={tile.path}
                className="group flex flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <div
                  className={`flex h-14 w-14 items-center justify-center rounded-full shadow-sm ring-4 ring-transparent transition-all ${tile.circleClass} ${tile.ringClass}`}
                >
                  <Icon className="h-7 w-7" aria-hidden="true" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-navy-900 leading-snug">
                  {tile.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    ) : null;

  const managerTilesSection =
    visibleManagerTiles.length > 0 ? (
      <section aria-label="Management & Governance Tiles" className="space-y-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Management &amp; Governance
        </h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {visibleManagerTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <Link
                key={tile.id}
                to={tile.path}
                className="group flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
              >
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-full shadow-sm ring-4 ring-transparent transition-all ${tile.circleClass} ${tile.ringClass}`}
                >
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </div>
                <span className="text-xs sm:text-sm font-semibold text-navy-900 leading-snug">
                  {tile.label}
                </span>
              </Link>
            );
          })}
        </div>
      </section>
    ) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={isAdmin ? 'Admin Dashboard' : 'Staff Care Dashboard'}
        description={
          isAdmin
            ? `Welcome back, ${user?.firstName || 'User'}. Operational overview, workforce governance, and system administration.`
            : `Welcome back, ${user?.firstName || 'User'}. Select a tile below to open a care or operational section.`
        }
        badge={<Badge variant="teal">{user?.role?.name || 'Authenticated'}</Badge>}
        actions={
          <Button variant="outline" size="sm" onClick={loadDashboard} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        }
      />

      {isAdmin ? managerTilesSection : (
        <>
          {careTilesSection}
          {managerTilesSection}
        </>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-semibold">Dashboard data unavailable</p>
            <p className="text-xs sm:text-sm break-words">{error}</p>
          </div>
        </div>
      )}

      {/* Initial Loading Skeleton (prevents flashing unauthorized role widgets) */}
      {isInitialLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((idx) => (
            <Card key={idx}>
              <CardContent className="p-5 space-y-3">
                <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
                <div className="h-8 w-16 animate-pulse rounded bg-slate-200" />
                <div className="h-3 w-40 animate-pulse rounded bg-slate-100" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Primary KPIs */}
      {!isInitialLoading && visibleKpiCards.length > 0 && (
        <section aria-labelledby="kpi-section-heading" className="space-y-3">
          <h2 id="kpi-section-heading" className="text-base font-semibold text-navy-900">
            Operational Overview
          </h2>
          <div className={`grid gap-4 ${getAdaptiveGridClass(visibleKpiCards.length, 4)}`}>
            {visibleKpiCards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.key}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-semibold">{item.title}</CardTitle>
                  <Icon className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                </CardHeader>
                <CardContent className="space-y-2 pt-1">
                  {loading ? (
                    <div className="h-8 w-16 animate-pulse rounded bg-slate-200" />
                  ) : (
                    <p
                      className={`text-2xl font-bold ${
                        item.widget?.value !== null && item.widget?.value !== undefined
                          ? 'text-navy-900'
                          : 'text-slate-400'
                      }`}
                    >
                      {item.widget?.value ?? '--'}
                    </p>
                  )}
                  <p className="text-xs text-slate-500">
                    {item.widget?.message || 'Live database count'}
                  </p>
                  {item.key === 'pendingTasks' && item.widget?.breakdown && (
                    <div className="flex flex-wrap gap-2 pt-1 text-xs text-slate-600">
                      <span>Action Plans: {item.widget.breakdown.actionPlans}</span>
                      <span>•</span>
                      <span>Risk Actions: {item.widget.breakdown.riskControlActions}</span>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
            })}
          </div>
        </section>
      )}

      {/* Workforce, Recruitment, Policies & Foundation */}
      {showOverviewSection && (
        <section className={`grid gap-4 ${getAdaptiveGridClass(overviewCardCount, 5)}`}>
          {showOpenVacancies && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wide">
                  Open Vacancies
                </CardDescription>
                <UserPlus className="h-4 w-4 text-teal-700" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-navy-900">
                  {loading ? '...' : overview?.openVacancies ?? 0}
                </p>
                <p className="text-xs text-slate-500">Active recruitment</p>
              </CardContent>
            </Card>
          )}

          {showActivePolicies && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardDescription className="text-xs font-medium uppercase tracking-wide">
                  Active Policies
                </CardDescription>
                <FileText className="h-4 w-4 text-teal-700" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-navy-900">
                  {loading ? '...' : overview?.activePolicies ?? 0}
                </p>
                <p className="text-xs text-slate-500">Published governance</p>
              </CardContent>
            </Card>
          )}

          {showFoundation && (
            <>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs font-medium uppercase tracking-wide">
                    System Users
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold text-navy-900">
                    {loading ? '...' : foundation?.totalUsers ?? '--'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-500">Registered accounts</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs font-medium uppercase tracking-wide">
                    Active Accounts
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold text-teal-700">
                    {loading ? '...' : foundation?.activeUsers ?? '--'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-500">Enabled logins</p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription className="text-xs font-medium uppercase tracking-wide">
                    Configured Roles
                  </CardDescription>
                  <CardTitle className="text-2xl font-bold text-navy-900">
                    {loading ? '...' : foundation?.totalRoles ?? '--'}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-xs text-slate-500">RBAC definitions</p>
                </CardContent>
              </Card>
            </>
          )}
        </section>
      )}

      {/* Compliance & Audit Visual Breakdowns */}
      {(showComplianceCard || showAuditCard) && (
        <section className={`grid gap-6 ${getAdaptiveGridClass(complianceAuditCount, 2)}`}>
          {showComplianceCard && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Compliance Status Breakdown</CardTitle>
                  <CardDescription>{widgets?.complianceOverview?.message}</CardDescription>
                </div>
                <ShieldCheck className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-14 animate-pulse rounded bg-slate-100" />
                ) : (
                  <StatusBreakdownBar
                    breakdown={widgets?.complianceOverview?.breakdown}
                    colorMap={{
                      COMPLIANT: 'bg-teal-600',
                      DUE_SOON: 'bg-amber-500',
                      OVERDUE: 'bg-red-600',
                      NON_COMPLIANT: 'bg-rose-700',
                      ARCHIVED: 'bg-slate-400',
                    }}
                    labelMap={{
                      COMPLIANT: 'Compliant',
                      DUE_SOON: 'Due Soon',
                      OVERDUE: 'Overdue',
                      NON_COMPLIANT: 'Non-Compliant',
                      ARCHIVED: 'Archived',
                    }}
                  />
                )}
              </CardContent>
            </Card>
          )}

          {showAuditCard && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Audit Status & Open Findings</CardTitle>
                  <CardDescription>
                    Open Findings: {loading ? '...' : widgets?.auditStatus?.value ?? 0}
                  </CardDescription>
                </div>
                <ClipboardCheck className="h-5 w-5 text-navy-700 shrink-0" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-14 animate-pulse rounded bg-slate-100" />
                ) : (
                  <StatusBreakdownBar
                    breakdown={widgets?.auditStatus?.breakdown}
                    colorMap={{
                      PLANNED: 'bg-sky-500',
                      IN_PROGRESS: 'bg-amber-500',
                      COMPLETED: 'bg-teal-600',
                      ARCHIVED: 'bg-slate-400',
                    }}
                    labelMap={{
                      PLANNED: 'Planned',
                      IN_PROGRESS: 'In Progress',
                      COMPLETED: 'Completed',
                      ARCHIVED: 'Archived',
                    }}
                  />
                )}
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {/* Training & Expiring Documents */}
      {(showTrainingCard || showExpiringDocsCard) && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {showTrainingCard && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Upcoming & Expiring Training</CardTitle>
                  <CardDescription>{widgets?.upcomingTraining?.message}</CardDescription>
                </div>
                <GraduationCap className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-24 animate-pulse rounded bg-slate-100" />
                ) : widgets?.upcomingTraining?.items?.length ? (
                  <ResponsiveTable columns={trainingColumns} data={widgets.upcomingTraining.items} />
                ) : (
                  <EmptyWidgetState message="No scheduled or expiring training records." />
                )}
              </CardContent>
            </Card>
          )}

          {showExpiringDocsCard && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Expiring Staff Documents</CardTitle>
                  <CardDescription>{widgets?.expiringDocuments?.message}</CardDescription>
                </div>
                <FileWarning className="h-5 w-5 text-amber-600 shrink-0" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-24 animate-pulse rounded bg-slate-100" />
                ) : widgets?.expiringDocuments?.items?.length ? (
                  <ResponsiveTable columns={documentColumns} data={widgets.expiringDocuments.items} />
                ) : (
                  <EmptyWidgetState message="No expiring or expired staff documents." />
                )}
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {/* Recent Activities & Medication Alerts */}
      {(showRecentActivitiesCard || showMedicationAlertsCard) && (
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {showRecentActivitiesCard && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Recent Activities</CardTitle>
                  <CardDescription>{widgets?.recentActivities?.message}</CardDescription>
                </div>
                <Activity className="h-5 w-5 text-navy-700 shrink-0" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-24 animate-pulse rounded bg-slate-100" />
                ) : widgets?.recentActivities?.items?.length ? (
                  <ResponsiveTable columns={activityColumns} data={widgets.recentActivities.items} />
                ) : (
                  <EmptyWidgetState message={widgets?.recentActivities?.message} />
                )}
              </CardContent>
            </Card>
          )}

          {showMedicationAlertsCard && (
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <div>
                  <CardTitle>Medication Alerts (MAR)</CardTitle>
                  <CardDescription>{widgets?.medicationAlerts?.message}</CardDescription>
                </div>
                <Pill className="h-5 w-5 text-teal-700 shrink-0" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                {loading ? (
                  <div className="h-24 animate-pulse rounded bg-slate-100" />
                ) : widgets?.medicationAlerts?.items?.length ? (
                  <ResponsiveTable
                    columns={medicationAlertColumns}
                    data={widgets.medicationAlerts.items}
                  />
                ) : (
                  <EmptyWidgetState message="No MAR escalations, refusals, or omissions recorded." />
                )}
              </CardContent>
            </Card>
          )}
        </section>
      )}

      {isAdmin && careTilesSection}
    </div>
  );
}
