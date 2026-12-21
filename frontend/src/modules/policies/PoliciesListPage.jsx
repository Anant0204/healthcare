import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  FileText,
  Plus,
  Search,
} from 'lucide-react';
import { fetchPolicies } from '@/services/policyService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getPolicyStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'UNDER_REVIEW') return 'warning';
  return 'neutral';
}

export function PoliciesListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'guidance' ? 'guidance' : 'policies';
  const isGuidanceTab = activeTab === 'guidance';

  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('policies:manage');
  const hasFullView = hasPermission('policies:view') || canManage;

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, active: 0, underReview: 0, draft: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryInput, setCategoryInput] = useState('');
  const [categoryQuery, setCategoryQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const tabFilter = isGuidanceTab
          ? { category: 'Guidance & Toolkit' }
          : { excludeCategory: 'Guidance & Toolkit' };

        const requests = [
          fetchPolicies({
            page,
            limit: 10,
            status: hasFullView ? statusFilter : '',
            category: isGuidanceTab ? 'Guidance & Toolkit' : categoryQuery,
            ...(!isGuidanceTab ? { excludeCategory: 'Guidance & Toolkit' } : {}),
            search: searchQuery,
          }),
        ];
        if (hasFullView) {
          requests.push(
            fetchPolicies({ page: 1, limit: 1, ...tabFilter }),
            fetchPolicies({ page: 1, limit: 1, status: 'ACTIVE', ...tabFilter }),
            fetchPolicies({ page: 1, limit: 1, status: 'UNDER_REVIEW', ...tabFilter }),
            fetchPolicies({ page: 1, limit: 1, status: 'DRAFT', ...tabFilter })
          );
        }

        const [listRes, allRes, activeRes, reviewRes, draftRes] = await Promise.all(requests);
        if (!active) return;

        setItems(listRes.items || []);
        setPagination(listRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        if (hasFullView) {
          setStats({
            total: allRes?.pagination?.total ?? 0,
            active: activeRes?.pagination?.total ?? 0,
            underReview: reviewRes?.pagination?.total ?? 0,
            draft: draftRes?.pagination?.total ?? 0,
          });
        } else {
          setStats({
            total: listRes.pagination?.total ?? 0,
            active: listRes.pagination?.total ?? 0,
            underReview: 0,
            draft: 0,
          });
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load policies.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, categoryQuery, statusFilter, hasFullView, isGuidanceTab]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
    setCategoryQuery(categoryInput);
  };

  const columns = [
    {
      key: 'policyCode',
      header: 'Code',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.policyCode}</span>
      ),
    },
    {
      key: 'title',
      header: 'Policy',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">{row.category}</p>
        </div>
      ),
    },
    {
      key: 'currentVersion',
      header: 'Version',
      render: (row) => <Badge variant="neutral">v{row.currentVersion}</Badge>,
    },
    {
      key: 'reviewDate',
      header: 'Review Date',
      render: (row) => (row.reviewDate ? String(row.reviewDate).slice(0, 10) : '--'),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getPolicyStatusVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'readStatus',
      header: hasFullView ? 'Read By' : 'Your Status',
      render: (row) =>
        hasFullView ? (
          <span className="text-xs font-medium text-navy-800">
            Read by {row.readByCount ?? 0} of {row.totalStaffCount ?? 0}
          </span>
        ) : (
          <Badge variant={row.hasRead ? 'teal' : 'warning'}>
            {row.hasRead ? 'Read' : 'Not read'}
          </Badge>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/policies/${row.id}`}>
              <Eye className="h-3.5 w-3.5" />
              <span>View</span>
            </Link>
          </Button>
          {canManage && !isDemoMode && row.status !== 'ARCHIVED' && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/policies/${row.id}/edit`}>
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
        title="Policies & Procedures"
        description="Controlled policy library, version history, and staff acknowledgements."
        badge={<Badge variant="teal">{stats.active} Active Policies</Badge>}
        actions={
          canManage &&
          !isDemoMode && (
            <Button asChild>
              <Link to={isGuidanceTab ? '/policies/new?tab=guidance' : '/policies/new'}>
                <Plus className="h-4 w-4" />
                <span>{isGuidanceTab ? 'Add Guidance' : 'Create Policy'}</span>
              </Link>
            </Button>
          )
        }
      />

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <Button
          type="button"
          variant={activeTab === 'policies' ? 'default' : 'outline'}
          size="sm"
          onClick={() => {
            setPage(1);
            setSearchParams({});
          }}
        >
          Policies
        </Button>
        <Button
          type="button"
          variant={activeTab === 'guidance' ? 'default' : 'outline'}
          size="sm"
          onClick={() => {
            setPage(1);
            setSearchParams({ tab: 'guidance' });
          }}
        >
          Guidance &amp; Toolkit
        </Button>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Total Policies</CardTitle>
            <FileText className="h-4 w-4 text-navy-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.total}</p>
            <p className="text-xs text-slate-500">Accessible policy documents</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Active</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-teal-700">{loading ? '...' : stats.active}</p>
            <p className="text-xs text-slate-500">Published for staff acknowledgement</p>
          </CardContent>
        </Card>
        {hasFullView && (
          <>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-semibold">Under Review</CardTitle>
                <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-amber-700">
                  {loading ? '...' : stats.underReview}
                </p>
                <p className="text-xs text-slate-500">Scheduled for governance review</p>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-semibold">Drafts</CardTitle>
                <FileText className="h-4 w-4 text-slate-500" aria-hidden="true" />
              </CardHeader>
              <CardContent>
                <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.draft}</p>
                <p className="text-xs text-slate-500">Unpublished drafts</p>
              </CardContent>
            </Card>
          </>
        )}
      </section>

      <Card>
        <CardHeader>
          <CardTitle>Policy Library</CardTitle>
          <CardDescription>Search by policy code, title, or category.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search policy code, title, or category..."
                className="pl-9"
              />
            </div>
            <Input
              value={categoryInput}
              onChange={(e) => setCategoryInput(e.target.value)}
              placeholder="Filter category..."
            />
            <div className="flex gap-2">
              {hasFullView && (
                <Select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Statuses</option>
                  <option value="DRAFT">DRAFT</option>
                  <option value="ACTIVE">ACTIVE</option>
                  <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                  <option value="ARCHIVED">ARCHIVED</option>
                </Select>
              )}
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
              No policies found.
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

