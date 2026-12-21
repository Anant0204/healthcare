import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  UserPlus,
  FileWarning,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Plus,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { fetchDashboardSummary } from '@/services/dashboardService';
import { fetchStaffList } from '@/services/staffService';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getEmploymentBadgeVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'ON_LEAVE') return 'warning';
  if (status === 'SUSPENDED') return 'danger';
  return 'neutral';
}

export function HrManagementPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManageStaff = hasPermission('staff_records:manage');
  const canViewStaff = hasPermission('staff_records:view') || hasPermission('hr:view');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [dashboard, setDashboard] = useState(null);
  const [staffSummary, setStaffSummary] = useState({
    total: 0,
    ACTIVE: 0,
    ON_LEAVE: 0,
    SUSPENDED: 0,
    TERMINATED: 0,
    recentStaff: [],
  });

  const loadHrData = async () => {
    setLoading(true);
    setError('');
    try {
      const [dashData, allStaff, activeRes, leaveRes, suspendedRes, terminatedRes] =
        await Promise.all([
          fetchDashboardSummary(),
          canViewStaff ? fetchStaffList({ page: 1, limit: 5 }) : Promise.resolve(null),
          canViewStaff
            ? fetchStaffList({ page: 1, limit: 1, employmentStatus: 'ACTIVE' })
            : Promise.resolve(null),
          canViewStaff
            ? fetchStaffList({ page: 1, limit: 1, employmentStatus: 'ON_LEAVE' })
            : Promise.resolve(null),
          canViewStaff
            ? fetchStaffList({ page: 1, limit: 1, employmentStatus: 'SUSPENDED' })
            : Promise.resolve(null),
          canViewStaff
            ? fetchStaffList({ page: 1, limit: 1, employmentStatus: 'TERMINATED' })
            : Promise.resolve(null),
        ]);

      setDashboard(dashData);
      if (allStaff) {
        setStaffSummary({
          total: allStaff.pagination?.total ?? 0,
          ACTIVE: activeRes?.pagination?.total ?? 0,
          ON_LEAVE: leaveRes?.pagination?.total ?? 0,
          SUSPENDED: suspendedRes?.pagination?.total ?? 0,
          TERMINATED: terminatedRes?.pagination?.total ?? 0,
          recentStaff: allStaff.items || [],
        });
      }
    } catch (err) {
      setError(err.message || 'Unable to load HR overview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadHrData();
  }, []);

  const staffColumns = [
    {
      key: 'employeeCode',
      header: 'Code',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.employeeCode}</span>
      ),
    },
    {
      key: 'name',
      header: 'Staff Member',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">
            {row.firstName} {row.lastName}
          </p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { key: 'jobTitle', header: 'Job Title' },
    {
      key: 'employmentStatus',
      header: 'Status',
      render: (row) => (
        <Badge variant={getEmploymentBadgeVariant(row.employmentStatus)}>
          {row.employmentStatus}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Action',
      render: (row) => (
        <Button variant="outline" size="sm" asChild>
          <Link to={`/staff-records/${row.id}`}>View</Link>
        </Button>
      ),
    },
  ];

  const expiringDocs = dashboard?.widgets?.expiringDocuments?.items || [];
  const expiringDocsCount =
    dashboard?.widgets?.expiringDocuments?.value ?? expiringDocs.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR Management"
        description="Workforce overview, employment status breakdown, and compliance readiness."
        badge={<Badge variant="teal">Workforce Governance</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={loadHrData} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </Button>
            {canViewStaff && (
              <Button variant="outline" size="sm" asChild>
                <Link to="/staff-records">
                  <span>Staff Directory</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            )}
            {canManageStaff && !isDemoMode && (
              <Button size="sm" asChild>
                <Link to="/staff-records/new">
                  <Plus className="h-4 w-4" />
                  <span>Add Staff Profile</span>
                </Link>
              </Button>
            )}
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{error}</p>
        </div>
      )}

      {/* Workforce KPI Cards */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          to="/staff-records"
          aria-label="View all staff profiles"
          className="block min-h-[44px] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-teal-300 hover:bg-slate-50/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Total Staff Profiles</CardTitle>
              <Users className="h-4 w-4 text-teal-700" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-navy-900">
                {loading ? '...' : staffSummary.total}
              </p>
              <p className="text-xs text-slate-500">All recorded employees</p>
            </CardContent>
          </Card>
        </Link>

        <Link
          to="/staff-records?status=ACTIVE"
          aria-label="View active staff"
          className="block min-h-[44px] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-teal-300 hover:bg-slate-50/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Active Workforce</CardTitle>
              <UserCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-teal-700">
                {loading ? '...' : staffSummary.ACTIVE}
              </p>
              <p className="text-xs text-slate-500">Currently active staff</p>
            </CardContent>
          </Card>
        </Link>

        <Link
          to="/recruitment?status=OPEN"
          aria-label="View open vacancies"
          className="block min-h-[44px] rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-teal-300 hover:bg-slate-50/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Open Vacancies</CardTitle>
              <UserPlus className="h-4 w-4 text-navy-700" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-navy-900">
                {loading ? '...' : dashboard?.overview?.openVacancies ?? 0}
              </p>
              <p className="text-xs text-slate-500">Active recruitment postings</p>
            </CardContent>
          </Card>
        </Link>

        <button
          type="button"
          onClick={() => document.getElementById('expiring-documents')?.scrollIntoView({ behavior: 'smooth' })}
          aria-label="Scroll to compliance and expiring documents section"
          className="block min-h-[44px] w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-amber-300 hover:bg-amber-50/40">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Expiring Documents</CardTitle>
              <FileWarning className="h-4 w-4 text-amber-600" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-amber-700">
                {loading ? '...' : expiringDocsCount}
              </p>
              <p className="text-xs text-slate-500">Within 30 days or expired</p>
            </CardContent>
          </Card>
        </button>
      </section>

      {/* Employment Status Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Employment Status Distribution</CardTitle>
          <CardDescription>Live breakdown from staff_profiles in PostgreSQL</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: 'Active', key: 'ACTIVE', badge: 'teal' },
              { label: 'On Leave', key: 'ON_LEAVE', badge: 'warning' },
              { label: 'Suspended', key: 'SUSPENDED', badge: 'danger' },
              { label: 'Terminated', key: 'TERMINATED', badge: 'neutral' },
            ].map((item) => (
              <Link
                key={item.key}
                to={`/staff-records?status=${item.key}`}
                aria-label={`View ${item.label.toLowerCase()} staff`}
                className="block min-h-[44px] rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-1 transition-colors hover:border-teal-300 hover:bg-slate-100/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
              >
                <Badge variant={item.badge}>{item.label}</Badge>
                <p className="text-xl font-bold text-navy-900">
                  {loading ? '...' : staffSummary[item.key]}
                </p>
              </Link>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Staff Summary Table */}
      <Card id="expiring-documents">
        <CardHeader className="flex flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Staff Directory Snapshot</CardTitle>
            <CardDescription>Quick access to employee records and compliance documents</CardDescription>
          </div>
          {canViewStaff && (
            <Button variant="ghost" size="sm" asChild>
              <Link to="/staff-records">View All</Link>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="h-24 animate-pulse rounded bg-slate-100" />
          ) : staffSummary.recentStaff.length ? (
            <ResponsiveTable columns={staffColumns} data={staffSummary.recentStaff} />
          ) : (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-600">
              No staff profiles have been recorded yet.
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

