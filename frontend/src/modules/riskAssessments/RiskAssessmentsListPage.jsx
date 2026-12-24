import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Plus, Search, AlertCircle, ChevronLeft, ChevronRight, Eye, CheckCircle2 } from 'lucide-react';
import { fetchRiskAssessments } from '@/services/riskAssessmentService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getRiskLevelVariant, riskLevelLabel } from '@/utils/riskMatrix';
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

export function RiskAssessmentsListPage() {
  const location = useLocation();
  const [flash] = useState(location.state?.successMessage || '');
  const { hasPermission, isDemoMode } = useAuth();
  const canCreate = hasPermission('risk_assessments:create');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [riskLevelFilter, setRiskLevelFilter] = useState('');
  const [reviewDueOnly, setReviewDueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchRiskAssessments({
          page,
          limit: 10,
          status: statusFilter,
          riskLevel: riskLevelFilter,
          reviewDueOnly,
          search: searchQuery,
        });
        if (active) {
          setItems(data.items);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load risk assessments.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, statusFilter, riskLevelFilter, reviewDueOnly]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'assessmentRef',
      header: 'Reference',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.assessmentRef}</span>
      ),
    },
    {
      key: 'title',
      header: 'Assessment',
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
    { key: 'category', header: 'Category' },
    {
      key: 'riskLevel',
      header: 'Risk Level',
      render: (row) => <Badge variant={getRiskLevelVariant(row.riskLevel)}>{riskLevelLabel(row.riskLevel)}</Badge>,
    },
    {
      key: 'nextReviewDate',
      header: 'Next Review',
      render: (row) => (row.nextReviewDate ? String(row.nextReviewDate).slice(0, 10) : '--'),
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
        <Link to={`/risk-assessments/${row.id}`}>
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
        title="Risk Assessments"
        description="Service user risk identification, control measures, and scheduled reviews."
        badge={<Badge variant="teal">{pagination.total} Total</Badge>}
        actions={
          canCreate && (
            <Link
              to={isDemoMode ? '#' : '/risk-assessments/new'}
              onClick={(e) => isDemoMode && e.preventDefault()}
            >
              <Button variant="default" size="sm" disabled={isDemoMode}>
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only (Demo)' : 'New Risk Assessment'}</span>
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
          <CardTitle>Risk Assessments Directory</CardTitle>
          <CardDescription>Filter by status, risk level, or review due date.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by reference, title, or category..."
                className="pl-9"
              />
            </div>

            <div className="w-full lg:w-40">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="DRAFT">Draft</option>
                <option value="ACTIVE">Active</option>
                <option value="UNDER_REVIEW">Under Review</option>
                <option value="ARCHIVED">Archived</option>
              </Select>
            </div>

            <div className="w-full lg:w-40">
              <Select
                value={riskLevelFilter}
                onChange={(e) => {
                  setRiskLevelFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Levels</option>
                {['LOW', 'LOW_MEDIUM', 'MEDIUM_HIGH', 'HIGH', 'MEDIUM', 'CRITICAL'].map((level) => (
                  <option key={level} value={level}>
                    {riskLevelLabel(level)}
                    {level === 'MEDIUM' || level === 'CRITICAL' ? ' (older)' : ''}
                  </option>
                ))}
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
              <span>Review Due</span>
            </label>

            <Button type="submit" variant="secondary" className="shrink-0">
              Search
            </Button>
          </form>

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading risk assessments...</p>
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No risk assessments match your filters."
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

