import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  Plus,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { fetchComplianceRecords } from '@/services/complianceService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getComplianceBadgeVariant(status) {
  if (status === 'COMPLIANT') return 'teal';
  if (status === 'DUE_SOON') return 'warning';
  if (status === 'OVERDUE' || status === 'NON_COMPLIANT') return 'danger';
  return 'neutral';
}

const GROUP_TABS = [
  { key: 'ALL', label: 'All' },
  { key: 'Complaints', label: 'Complaints' },
  { key: 'Meeting Minutes', label: 'Meeting Minutes' },
  { key: 'Organisational Framework', label: 'Organisational Framework' },
  { key: 'OTHER', label: 'Other' },
];

export function ComplianceListPage({
  fixedCategory = '',
  title = 'Compliance Management',
  description = 'Monitor organizational, staff, and service-user statutory compliance.',
  addLabel = 'Add Compliance Record',
}) {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('compliance:manage');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, compliant: 0, dueSoon: 0, attention: 0 });
  const [activeGroup, setActiveGroup] = useState('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [scopeFilter, setScopeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setPage(1);
    setActiveGroup('ALL');
  }, [fixedCategory]);

  const effectiveCategory = fixedCategory || (activeGroup !== 'ALL' && activeGroup !== 'OTHER' ? activeGroup : '');
  const effectiveOther = !fixedCategory && activeGroup === 'OTHER';

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const catFilter = { category: effectiveCategory, other: effectiveOther };
        const [listRes, allRes, compRes, dueRes, overRes, nonCompRes] = await Promise.all([
          fetchComplianceRecords({
            page,
            limit: 10,
            scope: scopeFilter,
            status: statusFilter,
            search: searchQuery,
            ...catFilter,
          }),
          fetchComplianceRecords({ page: 1, limit: 1, ...catFilter }),
          fetchComplianceRecords({ page: 1, limit: 1, status: 'COMPLIANT', ...catFilter }),
          fetchComplianceRecords({ page: 1, limit: 1, status: 'DUE_SOON', ...catFilter }),
          fetchComplianceRecords({ page: 1, limit: 1, status: 'OVERDUE', ...catFilter }),
          fetchComplianceRecords({ page: 1, limit: 1, status: 'NON_COMPLIANT', ...catFilter }),
        ]);

        if (!active) return;
        setItems(listRes.items || []);
        setPagination(listRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        setStats({
          total: allRes.pagination?.total ?? 0,
          compliant: compRes.pagination?.total ?? 0,
          dueSoon: dueRes.pagination?.total ?? 0,
          attention:
            (overRes.pagination?.total ?? 0) + (nonCompRes.pagination?.total ?? 0),
        });
      } catch (err) {
        if (active) setError(err.message || 'Unable to load compliance records.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, scopeFilter, statusFilter, effectiveCategory, effectiveOther]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'complianceRef',
      header: 'Reference',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.complianceRef}</span>
      ),
    },
    {
      key: 'title',
      header: 'Compliance Item',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'scope',
      header: 'Scope & Subject',
      render: (row) => (
        <div>
          <Badge variant="neutral">{row.scope}</Badge>
          {row.staff && (
            <p className="mt-1 text-xs text-slate-600">
              {row.staff.firstName} {row.staff.lastName}
            </p>
          )}
          {row.serviceUser && (
            <p className="mt-1 text-xs text-slate-600">
              {row.serviceUser.firstName} {row.serviceUser.lastName}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (row) => (row.dueDate ? String(row.dueDate).slice(0, 10) : '--'),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={getComplianceBadgeVariant(row.status)}>{row.status}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/compliance/${row.id}`}>
              <Eye className="h-3.5 w-3.5" />
              <span>View</span>
            </Link>
          </Button>
          {canManage && !isDemoMode && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/compliance/${row.id}/edit`}>
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Link>
            </Button>
          )}
        </div>
      ),
    },
  ];

  const newRecordPath = fixedCategory
    ? `/compliance/new?category=${encodeURIComponent(fixedCategory)}`
    : '/compliance/new';

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={description}
        badge={<Badge variant="teal">{stats.compliant} Compliant</Badge>}
        actions={
          canManage &&
          !isDemoMode && (
            <Button asChild>
              <Link to={newRecordPath}>
                <Plus className="h-4 w-4" />
                <span>{addLabel}</span>
              </Link>
            </Button>
          )
        }
      />

      {!fixedCategory && (
        <div role="tablist" aria-label="Compliance categories" className="flex flex-wrap gap-2">
          {GROUP_TABS.map((tab) => (
            <Button
              key={tab.key}
              type="button"
              role="tab"
              aria-selected={activeGroup === tab.key}
              size="sm"
              variant={activeGroup === tab.key ? 'default' : 'outline'}
              onClick={() => {
                setActiveGroup(tab.key);
                setPage(1);
              }}
            >
              {tab.label}
            </Button>
          ))}
        </div>
      )}

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Total Records</CardTitle>
            <ShieldCheck className="h-4 w-4 text-navy-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.total}</p>
            <p className="text-xs text-slate-500">Tracked obligations</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Compliant</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-teal-700">{loading ? '...' : stats.compliant}</p>
            <p className="text-xs text-slate-500">Up to date</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Due Soon</CardTitle>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-700">{loading ? '...' : stats.dueSoon}</p>
            <p className="text-xs text-slate-500">Approaching due date</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Overdue / Non-Compliant</CardTitle>
            <AlertTriangle className="h-4 w-4 text-red-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-700">{loading ? '...' : stats.attention}</p>
            <p className="text-xs text-slate-500">Requires immediate action</p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Compliance Register</CardTitle>
          <CardDescription>Search by reference, title, or category and filter by scope/status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search compliance ref, title, or category..."
                className="pl-9"
              />
            </div>
            <Select
              value={scopeFilter}
              onChange={(e) => {
                setScopeFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Scopes</option>
              <option value="ORGANIZATION">ORGANIZATION</option>
              <option value="STAFF">STAFF</option>
              <option value="SERVICE_USER">SERVICE_USER</option>
            </Select>
            <div className="flex gap-2">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="COMPLIANT">COMPLIANT</option>
                <option value="DUE_SOON">DUE_SOON</option>
                <option value="OVERDUE">OVERDUE</option>
                <option value="NON_COMPLIANT">NON_COMPLIANT</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </Select>
              <Button type="submit" variant="outline">
                Search
              </Button>
            </div>
          </form>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-12 animate-pulse rounded-lg bg-slate-100" />
              ))}
            </div>
          ) : items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center text-sm text-slate-600">
              No compliance records found.
            </div>
          ) : (
            <ResponsiveTable columns={columns} data={items} />
          )}

          {pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page <= 1 || loading}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={pagination.page >= pagination.totalPages || loading}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

