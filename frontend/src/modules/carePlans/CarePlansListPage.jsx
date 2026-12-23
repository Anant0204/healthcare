import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus, Search, AlertCircle, ChevronLeft, ChevronRight, Eye, ChevronDown, CheckCircle2 } from 'lucide-react';
import { fetchCarePlans } from '@/services/carePlanService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'UNDER_REVIEW') return 'warning';
  if (status === 'DRAFT') return 'default';
  return 'neutral';
}

function getReviewBadge(plan) {
  if (!plan.nextReviewDate || plan.status === 'ARCHIVED' || plan.status === 'DRAFT') {
    return null;
  }
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const due = new Date(plan.nextReviewDate);
  const diffDays = Math.ceil((due - today) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    return <Badge variant="danger">Overdue</Badge>;
  }
  if (diffDays <= 14) {
    return <Badge variant="warning">Due Soon</Badge>;
  }
  return null;
}

export function CarePlansListPage() {
  const location = useLocation();
  const [flash] = useState(location.state?.successMessage || '');
  const { hasPermission, isDemoMode } = useAuth();
  const canCreate = hasPermission('care_plans:create');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [reviewDueOnly, setReviewDueOnly] = useState(false);
  const [groupByServiceUser, setGroupByServiceUser] = useState(true);
  const [collapsedGroups, setCollapsedGroups] = useState({});
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchCarePlans({
          page,
          limit: groupByServiceUser ? 50 : 10,
          status: statusFilter,
          reviewDueOnly,
          search: searchQuery,
        });
        if (active) {
          setItems(data.items);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load care plans.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, statusFilter, reviewDueOnly, groupByServiceUser]);

  // Grouped by service user (like Daily Care Notes), sorted by name.
  const groupedByServiceUser = items.reduce((acc, plan) => {
    const su = plan.serviceUser;
    const key = su
      ? `${su.firstName} ${su.lastName}${su.referenceCode ? ` (${su.referenceCode})` : ''}`
      : 'Unknown service user';
    if (!acc[key]) acc[key] = [];
    acc[key].push(plan);
    return acc;
  }, {});

  const toggleGroup = (key) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'planReference',
      header: 'Reference',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.planReference}</span>
      ),
    },
    {
      key: 'title',
      header: 'Care Plan',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">
            {row.serviceUser
              ? `${row.serviceUser.firstName} ${row.serviceUser.lastName} (${row.serviceUser.referenceCode})`
              : '--'}
          </p>
        </div>
      ),
    },
    { key: 'domain', header: 'Domain' },
    {
      key: 'nextReviewDate',
      header: 'Next Review',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{row.nextReviewDate ? String(row.nextReviewDate).slice(0, 10) : '--'}</span>
          {getReviewBadge(row)}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="flex items-center gap-1.5">
          <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge>
          <span className="text-xs text-slate-500">v{row.currentVersion}</span>
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Details',
      render: (row) => (
        <Link to={`/care-plans/${row.id}`}>
          <Button variant="outline" size="sm">
            <Eye className="h-3.5 w-3.5" />
            <span>View</span>
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Care Plans & Reviews"
        description="Person-centred care plans, version snapshots, and scheduled clinical reviews."
        badge={<Badge variant="teal">{pagination.total} Total</Badge>}
        actions={
          canCreate && (
            <Link
              to={isDemoMode ? '#' : '/care-plans/new'}
              onClick={(e) => isDemoMode && e.preventDefault()}
            >
              <Button variant="default" size="sm" disabled={isDemoMode}>
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only (Demo)' : 'Create Care Plan'}</span>
              </Button>
            </Link>
          )
        }
      />

      {flash && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{flash}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Care Plans Directory</CardTitle>
          <CardDescription>Search by reference, title, or domain, and filter by review status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by plan reference, title, or domain..."
                className="pl-9"
              />
            </div>

            <div className="w-full lg:w-44">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by status"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </div>

            <label className="flex items-center gap-2 text-sm text-navy-800 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={reviewDueOnly}
                onChange={(e) => {
                  setReviewDueOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <span>Review Due / Overdue</span>
            </label>

            <Button type="submit" variant="secondary" className="shrink-0">
              Search
            </Button>

            <Button
              type="button"
              variant={groupByServiceUser ? 'default' : 'outline'}
              className="shrink-0"
              onClick={() => {
                setGroupByServiceUser((prev) => !prev);
                setPage(1);
              }}
            >
              {groupByServiceUser ? 'Group by service user: On' : 'Flat list'}
            </Button>
          </form>

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading care plans...</p>
          ) : groupByServiceUser ? (
            items.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No care plans match your current filters.
              </p>
            ) : (
              <div className="space-y-4">
                {Object.entries(groupedByServiceUser)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([groupName, groupPlans]) => {
                    const isCollapsed = Boolean(collapsedGroups[groupName]);
                    return (
                      <div key={groupName} className="rounded-xl border border-slate-200 overflow-hidden">
                        <button
                          type="button"
                          onClick={() => toggleGroup(groupName)}
                          className="flex w-full items-center justify-between gap-2 bg-slate-50 px-4 py-3 text-left hover:bg-slate-100"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <ChevronDown
                              className={`h-4 w-4 text-slate-500 transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                            />
                            <span className="truncate font-semibold text-navy-900">{groupName}</span>
                            <Badge variant="teal">{groupPlans.length}</Badge>
                          </div>
                          <span className="text-xs text-slate-500 shrink-0">
                            {isCollapsed ? 'Show' : 'Hide'}
                          </span>
                        </button>
                        {!isCollapsed && (
                          <div className="p-3">
                            <ResponsiveTable columns={columns} data={groupPlans} />
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            )
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No care plans match your current filters."
            />
          )}

          {pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4 text-xs sm:text-sm text-slate-600">
              <span>
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages || loading}
                  onClick={() => setPage((p) => p + 1)}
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

