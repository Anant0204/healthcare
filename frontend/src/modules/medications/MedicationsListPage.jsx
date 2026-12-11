import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, AlertCircle, ChevronLeft, ChevronRight, Eye } from 'lucide-react';
import { fetchMedications } from '@/services/medicationService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getMedStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'ON_HOLD') return 'warning';
  return 'neutral';
}

export function MedicationsListPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('medication_records:manage');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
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
        const data = await fetchMedications({
          page,
          limit: 10,
          status: statusFilter,
          search: searchQuery,
        });
        if (active) {
          setItems(data.items);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load medication records.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, statusFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'medicationName',
      header: 'Medication',
      render: (row) => (
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-medium text-navy-900">{row.medicationName}</span>
            {row.isPrn && <Badge variant="warning">PRN</Badge>}
          </div>
          <p className="text-xs text-slate-500">
            {row.serviceUser
              ? `${row.serviceUser.firstName} ${row.serviceUser.lastName} (${row.serviceUser.referenceCode})`
              : '--'}
          </p>
        </div>
      ),
    },
    { key: 'dose', header: 'Dose' },
    { key: 'route', header: 'Route' },
    { key: 'frequency', header: 'Frequency' },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getMedStatusVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'MAR & Details',
      render: (row) => (
        <Link to={`/medication-records/${row.id}`}>
          <Button variant="outline" size="sm">
            <Eye className="h-3.5 w-3.5" />
            <span>Open MAR</span>
          </Button>
        </Link>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Medication Records (MAR)"
        description="Prescribed medication schedules, immutable administration records, and append-only MAR corrections."
        badge={<Badge variant="teal">{pagination.total} Total</Badge>}
        actions={
          canManage && (
            <Link
              to={isDemoMode ? '#' : '/medication-records/new'}
              onClick={(e) => isDemoMode && e.preventDefault()}
            >
              <Button variant="default" size="sm" disabled={isDemoMode}>
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only (Demo)' : 'Add Medication'}</span>
              </Button>
            </Link>
          )
        }
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardHeader className="pb-4">
          <CardTitle>Medication Schedule Directory</CardTitle>
          <CardDescription>Search by medication name or route, and filter by status.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search medication or route..."
                className="pl-9"
              />
            </div>

            <div className="w-full sm:w-44">
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="DISCONTINUED">Discontinued</option>
              </Select>
            </div>

            <Button type="submit" variant="secondary" className="shrink-0">
              Search
            </Button>
          </form>

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading medication records...</p>
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No medication records found."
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

