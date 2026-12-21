import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  ListChecks,
  Plus,
  Search,
} from 'lucide-react';
import { fetchActionPlans } from '@/services/actionPlanService';
import { getActionAgeInfo } from '@/utils/actionAge';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function formatDate(v) {
  return v ? String(v).slice(0, 10) : '--';
}

function isOverdue(row) {
  if (!row.dueDate || row.status === 'COMPLETED' || row.status === 'CANCELLED') return false;
  const todayStr = new Date().toISOString().slice(0, 10);
  return String(row.dueDate).slice(0, 10) < todayStr;
}

function getStatusVariant(status) {
  if (status === 'COMPLETED') return 'teal';
  if (status === 'IN_PROGRESS') return 'warning';
  if (status === 'OPEN') return 'danger';
  return 'neutral';
}

function getPriorityVariant(priority) {
  if (priority === 'HIGH') return 'danger';
  if (priority === 'MEDIUM') return 'warning';
  return 'neutral';
}

export function ActionPlansListPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('action_plans:manage');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, open: 0, inProgress: 0, completed: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('dueDate_asc');
  const [now, setNow] = useState(() => new Date());
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [listRes, allRes, openRes, progRes, compRes] = await Promise.all([
          fetchActionPlans({
            page,
            limit: 10,
            sourceModule: sourceFilter,
            priority: priorityFilter,
            status: statusFilter,
            search: searchQuery,
            sort: sortBy,
          }),
          fetchActionPlans({ page: 1, limit: 1 }),
          fetchActionPlans({ page: 1, limit: 1, status: 'OPEN' }),
          fetchActionPlans({ page: 1, limit: 1, status: 'IN_PROGRESS' }),
          fetchActionPlans({ page: 1, limit: 1, status: 'COMPLETED' }),
        ]);

        if (!active) return;
        setItems(listRes.items || []);
        setPagination(listRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        setStats({
          total: allRes.pagination?.total ?? 0,
          open: openRes.pagination?.total ?? 0,
          inProgress: progRes.pagination?.total ?? 0,
          completed: compRes.pagination?.total ?? 0,
        });
      } catch (err) {
        if (active) setError(err.message || 'Unable to load action plans.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, sourceFilter, priorityFilter, statusFilter, sortBy]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'actionRef',
      header: 'Reference',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.actionRef}</span>
      ),
    },
    {
      key: 'title',
      header: 'Action Plan',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">Source: {row.sourceModule}</p>
        </div>
      ),
    },
    {
      key: 'owner',
      header: 'Owner',
      render: (row) => (row.owner ? `${row.owner.firstName} ${row.owner.lastName}` : '--'),
    },
    {
      key: 'dueDate',
      header: 'Due Date',
      render: (row) => {
        const age = getActionAgeInfo(row, now);
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span>{formatDate(row.dueDate)}</span>
            {age.overdue && <Badge variant="danger">Overdue</Badge>}
          </div>
        );
      },
    },
    {
      key: 'daysOpen',
      header: 'Days open',
      render: (row) => {
        const age = getActionAgeInfo(row, now);
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant={age.variant}>{age.label}</Badge>
            {age.overdue && <Badge variant="danger">Overdue</Badge>}
          </div>
        );
      },
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => <Badge variant={getPriorityVariant(row.priority)}>{row.priority}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/action-plans/${row.id}`}>
              <Eye className="h-3.5 w-3.5" />
              <span>View</span>
            </Link>
          </Button>
          {canManage && !isDemoMode && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/action-plans/${row.id}/edit`}>
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Link>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Action Plans"
        description="Track corrective and preventive actions linked to audits, compliance, and risk assessments."
        badge={<Badge variant="teal">{stats.open + stats.inProgress} Active</Badge>}
        actions={
          canManage &&
          !isDemoMode && (
            <Button asChild>
              <Link to="/action-plans/new">
                <Plus className="h-4 w-4" />
                <span>Create Action Plan</span>
              </Link>
            </Button>
          )
        }
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Total Action Plans</CardTitle>
            <ListChecks className="h-4 w-4 text-navy-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.total}</p>
            <p className="text-xs text-slate-500">Across all sources</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Open</CardTitle>
            <AlertCircle className="h-4 w-4 text-red-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-700">{loading ? '...' : stats.open}</p>
            <p className="text-xs text-slate-500">Awaiting action</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">In Progress</CardTitle>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-700">
              {loading ? '...' : stats.inProgress}
            </p>
            <p className="text-xs text-slate-500">Being addressed</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-teal-700">{loading ? '...' : stats.completed}</p>
            <p className="text-xs text-slate-500">Closed actions</p>
          </CardContent>
        </Card>
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Action Plan Register</CardTitle>
          <CardDescription>Search by reference, title, or description and filter by source/priority/status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-6">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search ref, title, or description..."
                className="pl-9"
              />
            </div>
            <Select
              value={sourceFilter}
              onChange={(e) => {
                setSourceFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Sources</option>
              <option value="GENERAL">GENERAL</option>
              <option value="AUDIT">AUDIT</option>
              <option value="COMPLIANCE">COMPLIANCE</option>
              <option value="RISK">RISK</option>
            </Select>
            <Select
              value={priorityFilter}
              onChange={(e) => {
                setPriorityFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Priorities</option>
              <option value="HIGH">HIGH</option>
              <option value="MEDIUM">MEDIUM</option>
              <option value="LOW">LOW</option>
            </Select>
            <Select
              value={sortBy}
              onChange={(e) => {
                setSortBy(e.target.value);
                setPage(1);
              }}
              aria-label="Sort action plans"
            >
              <option value="dueDate_asc">Sort: Due Date</option>
              <option value="createdAt_asc">Sort: Days Open (Oldest First)</option>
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
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="COMPLETED">COMPLETED</option>
                <option value="CANCELLED">CANCELLED</option>
              </Select>
              <Button type="submit" variant="outline">
                Filter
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
              No action plans found.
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

