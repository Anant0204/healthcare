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
  ArrowRight,
  AlertCircle,
} from 'lucide-react';
import { BUSINESS_MODULES } from '@/utils/navigation';
import { useAuth } from '@/hooks/useAuth';
import { fetchDashboardSummary } from '@/services/dashboardService';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function EmptyWidgetState({ message }) {
  return (
    <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-4 text-xs sm:text-sm text-slate-600">
      {message || 'Data will appear when this module is available.'}
    </div>
  );
}

export function DashboardPage() {
  const { user, hasPermission } = useAuth();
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
  const permittedModules = BUSINESS_MODULES.filter((m) => hasPermission(m.permission));

  const kpiCards = [
    {
      key: 'totalStaff',
      title: 'Total Staff',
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
      title: 'Compliance Overview',
      icon: ShieldCheck,
      widget: widgets?.complianceOverview,
    },
  ];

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
      render: (row) =>
        row.timestamp ? new Date(row.timestamp).toLocaleString() : '--',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Management Dashboard"
        description={`Welcome back, ${user?.firstName || 'User'}. Real-time system overview and module status.`}
        badge={<Badge variant="teal">{user?.role?.name || 'Authenticated'}</Badge>}
        actions={
          <Button variant="outline" size="sm" onClick={loadDashboard} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>
        }
      />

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

      {/* Database-Backed Foundation Counts */}
      {foundation && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Registered System Users
              </CardDescription>
              <CardTitle className="text-2xl font-bold text-navy-900">
                {foundation.totalUsers}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500">Live count from PostgreSQL</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Active Accounts
              </CardDescription>
              <CardTitle className="text-2xl font-bold text-teal-700">
                {foundation.activeUsers}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500">Enabled user accounts</p>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2">
              <CardDescription className="text-xs font-medium uppercase tracking-wide">
                Configured Roles
              </CardDescription>
              <CardTitle className="text-2xl font-bold text-navy-900">
                {foundation.totalRoles}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500">RBAC role definitions</p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Primary Scoped KPIs (Honest Empty States for Unimplemented Modules) */}
      <section aria-labelledby="kpi-section-heading" className="space-y-3">
        <h2 id="kpi-section-heading" className="text-base font-semibold text-navy-900">
          Operational Overview
        </h2>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {kpiCards.map((item) => {
            const Icon = item.icon;
            return (
              <Card key={item.key}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-semibold">{item.title}</CardTitle>
                  <Icon className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
                </CardHeader>
                <CardContent className="space-y-2 pt-1">
                  <p className="text-2xl font-bold text-slate-400">
                    {loading ? '...' : item.widget?.value ?? '--'}
                  </p>
                  <p className="text-xs text-slate-500">
                    {item.widget?.message || 'Data will appear when this module is available.'}
                  </p>
                </CardContent>
              </Card>
            );
          })}
        </div>
      </section>

      {/* Secondary Dashboard Panels */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent Activities</CardTitle>
              <CardDescription>
                {widgets?.recentActivities?.message || 'System and authentication activity'}
              </CardDescription>
            </div>
            <Activity className="h-5 w-5 text-navy-700 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-slate-500">Loading recent activity...</p>
            ) : widgets?.recentActivities?.items?.length ? (
              <ResponsiveTable
                columns={activityColumns}
                data={widgets.recentActivities.items}
              />
            ) : (
              <EmptyWidgetState message={widgets?.recentActivities?.message} />
            )}
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-1">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Upcoming Training</CardTitle>
              <GraduationCap className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <EmptyWidgetState message={widgets?.upcomingTraining?.message} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Expiring Documents</CardTitle>
              <FileWarning className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <EmptyWidgetState message={widgets?.expiringDocuments?.message} />
            </CardContent>
          </Card>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Audit Status</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-navy-700 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <EmptyWidgetState message={widgets?.auditStatus?.message} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Medication Alerts</CardTitle>
            <Pill className="h-4 w-4 text-teal-700 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <EmptyWidgetState message={widgets?.medicationAlerts?.message} />
          </CardContent>
        </Card>
      </section>

      {/* Permitted Business Modules */}
      <section aria-labelledby="permitted-modules-heading" className="space-y-3">
        <h2 id="permitted-modules-heading" className="text-base font-semibold text-navy-900">
          Accessible Care Management Modules ({permittedModules.length})
        </h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {permittedModules.map((mod) => {
            const Icon = mod.icon;
            return (
              <Link
                key={mod.id}
                to={mod.path}
                className="group block rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition-all hover:border-teal-500 hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-50 text-navy-800 group-hover:bg-teal-50 group-hover:text-teal-700 transition-colors">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-navy-900">{mod.name}</p>
                      <p className="line-clamp-2 text-xs text-slate-500 mt-0.5">
                        {mod.description}
                      </p>
                    </div>
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-slate-400 group-hover:text-teal-600 transition-colors mt-1"
                    aria-hidden="true"
                  />
                </div>
              </Link>
            );
          })}
        </div>
      </section>
    </div>
  );
}
