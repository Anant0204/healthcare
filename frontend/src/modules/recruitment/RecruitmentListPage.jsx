import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  Plus,
  Search,
  Users,
  XCircle,
  AlertCircle,
} from 'lucide-react';
import { fetchVacancies, formatVacancyPay } from '@/services/recruitmentService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getVacancyStatusVariant(status) {
  if (status === 'OPEN') return 'teal';
  if (status === 'ON_HOLD') return 'warning';
  if (status === 'CLOSED') return 'neutral';
  return 'neutral';
}

export function RecruitmentListPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('recruitment:manage');

  const [searchParams, setSearchParams] = useSearchParams();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, open: 0, closed: 0, applicants: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => searchParams.get('status') || '');
  const [applicantsOnly, setApplicantsOnly] = useState(() => searchParams.get('applicants') === '1');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [listRes, allRes, openRes, closedRes] = await Promise.all([
          fetchVacancies({ page, limit: 10, status: statusFilter, search: searchQuery }),
          fetchVacancies({ page: 1, limit: 50 }),
          fetchVacancies({ page: 1, limit: 1, status: 'OPEN' }),
          fetchVacancies({ page: 1, limit: 1, status: 'CLOSED' }),
        ]);

        if (!active) return;
        setItems(listRes.items || []);
        setPagination(listRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });

        const totalApplicants = (allRes.items || []).reduce(
          (sum, v) => sum + (v._count?.applicants ?? 0),
          0
        );
        setStats({
          total: allRes.pagination?.total ?? 0,
          open: openRes.pagination?.total ?? 0,
          closed: closedRes.pagination?.total ?? 0,
          applicants: totalApplicants,
        });
      } catch (err) {
        if (active) setError(err.message || 'Unable to load recruitment vacancies.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, statusFilter]);

  const handleTileFilter = (nextStatus, onlyWithApplicants = false) => {
    setStatusFilter(nextStatus);
    setApplicantsOnly(onlyWithApplicants);
    setPage(1);
    setSearchParams((prev) => {
      const p = new URLSearchParams(prev);
      if (nextStatus) p.set('status', nextStatus);
      else p.delete('status');
      if (onlyWithApplicants) p.set('applicants', '1');
      else p.delete('applicants');
      return p;
    });
    document.getElementById('vacancy-directory')?.scrollIntoView({ behavior: 'smooth' });
  };

  const displayedItems = applicantsOnly
    ? items.filter((v) => (v._count?.applicants ?? 0) > 0)
    : items;

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'vacancyCode',
      header: 'Code',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.vacancyCode}</span>
      ),
    },
    {
      key: 'title',
      header: 'Vacancy',
      render: (row) => {
        const pay = formatVacancyPay(row);
        return (
          <div>
            <p className="font-medium text-navy-900">{row.title}</p>
            <p className="text-xs text-slate-500">
              {row.department || 'General'}
              {pay ? ` · ${pay}` : ''}
            </p>
          </div>
        );
      },
    },
    {
      key: 'hiringManager',
      header: 'Hiring Manager',
      render: (row) =>
        row.hiringManager ? `${row.hiringManager.firstName} ${row.hiringManager.lastName}` : '--',
    },
    {
      key: 'applicants',
      header: 'Applicants',
      render: (row) => <Badge variant="neutral">{row._count?.applicants ?? 0}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={getVacancyStatusVariant(row.status)}>{row.status}</Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/recruitment/${row.id}`}>
              <Eye className="h-3.5 w-3.5" />
              <span>View</span>
            </Link>
          </Button>
          {canManage && !isDemoMode && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/recruitment/${row.id}/edit`}>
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
        title="Recruitment Management"
        description="Manage job vacancies, track applicant stages, and hire directly into Staff Records."
        badge={<Badge variant="teal">{stats.open} Open Vacancies</Badge>}
        actions={
          canManage &&
          !isDemoMode && (
            <Button asChild>
              <Link to="/recruitment/new">
                <Plus className="h-4 w-4" />
                <span>Create Vacancy</span>
              </Link>
            </Button>
          )
        }
      />

      {/* Recruitment KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <button
          type="button"
          onClick={() => handleTileFilter('', false)}
          aria-label="View all vacancies"
          className="block min-h-[44px] w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-teal-300 hover:bg-slate-50/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Total Vacancies</CardTitle>
              <Briefcase className="h-4 w-4 text-navy-700" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.total}</p>
              <p className="text-xs text-slate-500">All recorded postings</p>
            </CardContent>
          </Card>
        </button>
        <button
          type="button"
          onClick={() => handleTileFilter('OPEN', false)}
          aria-label="View open vacancies"
          className="block min-h-[44px] w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-teal-300 hover:bg-slate-50/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Open Vacancies</CardTitle>
              <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-teal-700">{loading ? '...' : stats.open}</p>
              <p className="text-xs text-slate-500">Currently accepting applicants</p>
            </CardContent>
          </Card>
        </button>
        <button
          type="button"
          onClick={() => handleTileFilter('CLOSED', false)}
          aria-label="View closed vacancies"
          className="block min-h-[44px] w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-teal-300 hover:bg-slate-50/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Closed Vacancies</CardTitle>
              <XCircle className="h-4 w-4 text-slate-500" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.closed}</p>
              <p className="text-xs text-slate-500">Completed or archived</p>
            </CardContent>
          </Card>
        </button>
        <button
          type="button"
          onClick={() => handleTileFilter('', true)}
          aria-label="View vacancies with applicants"
          className="block min-h-[44px] w-full rounded-xl text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 focus-visible:ring-offset-2"
        >
          <Card className="h-full transition-colors hover:border-teal-300 hover:bg-slate-50/60">
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
              <CardTitle className="text-sm font-semibold">Total Applicants</CardTitle>
              <Users className="h-4 w-4 text-teal-700" aria-hidden="true" />
            </CardHeader>
            <CardContent>
              <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.applicants}</p>
              <p className="text-xs text-slate-500">Across active & closed roles</p>
            </CardContent>
          </Card>
        </button>
      </section>

      <Card id="vacancy-directory">
        <CardHeader>
          <CardTitle>Vacancy Directory</CardTitle>
          <CardDescription>Search by vacancy code, title, or department.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search vacancy code, title, or department..."
                className="pl-9"
                aria-label="Search vacancies"
              />
            </div>
            <div className="flex gap-2">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setStatusFilter(next);
                  setApplicantsOnly(false);
                  setPage(1);
                  setSearchParams((prev) => {
                    const p = new URLSearchParams(prev);
                    if (next) p.set('status', next);
                    else p.delete('status');
                    p.delete('applicants');
                    return p;
                  });
                }}
                aria-label="Filter by vacancy status"
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">DRAFT</option>
                <option value="OPEN">OPEN</option>
                <option value="ON_HOLD">ON_HOLD</option>
                <option value="CLOSED">CLOSED</option>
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
          ) : displayedItems.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
              <p className="text-sm font-medium text-navy-900">No vacancies found</p>
              <p className="mt-1 text-xs text-slate-500">
                Create a new vacancy or adjust your search filters.
              </p>
            </div>
          ) : (
            <ResponsiveTable columns={columns} data={displayedItems} />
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

