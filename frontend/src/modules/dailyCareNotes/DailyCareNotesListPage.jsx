import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, AlertCircle, ChevronLeft, ChevronRight, Eye, AlertTriangle } from 'lucide-react';
import { fetchDailyCareNotes } from '@/services/dailyCareNoteService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

export function DailyCareNotesListPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canCreate = hasPermission('daily_care_notes:create');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [concernsOnly, setConcernsOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchDailyCareNotes({
          page,
          limit: 10,
          concernsOnly,
          search: searchQuery,
        });
        if (active) {
          setItems(data.items);
          setPagination(data.pagination);
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load daily care notes.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [page, searchQuery, concernsOnly]);

  const handleSearch = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'activityAt',
      header: 'Activity Time',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{new Date(row.activityAt).toLocaleString()}</p>
          {row.shiftType && <p className="text-xs text-slate-500">{row.shiftType}</p>}
        </div>
      ),
    },
    {
      key: 'serviceUser',
      header: 'Service User',
      render: (row) =>
        row.serviceUser
          ? `${row.serviceUser.firstName} ${row.serviceUser.lastName} (${row.serviceUser.referenceCode})`
          : '--',
    },
    { key: 'category', header: 'Category' },
    {
      key: 'flags',
      header: 'Status / Flags',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1">
          {row.escalationRequired && <Badge variant="danger">Escalation</Badge>}
          {row.hasConcern && !row.escalationRequired && <Badge variant="warning">Concern</Badge>}
          {row.isAmended && <Badge variant="neutral">Amended</Badge>}
          {!row.hasConcern && !row.escalationRequired && !row.isAmended && (
            <Badge variant="teal">Recorded</Badge>
          )}
        </div>
      ),
    },
    {
      key: 'recordedBy',
      header: 'Recorded By',
      render: (row) => `${row.recordedBy?.firstName || ''} ${row.recordedBy?.lastName || ''}`.trim(),
    },
    {
      key: 'actions',
      header: 'Details',
      render: (row) => (
        <Link to={`/daily-care-notes/${row.id}`}>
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
        title="Daily Care Notes"
        description="Immutable shift-by-shift care logs, observations, concerns, and append-only amendments."
        badge={<Badge variant="teal">{pagination.total} Total</Badge>}
        actions={
          canCreate && (
            <Link
              to={isDemoMode ? '#' : '/daily-care-notes/new'}
              onClick={(e) => isDemoMode && e.preventDefault()}
            >
              <Button variant="default" size="sm" disabled={isDemoMode}>
                <Plus className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only (Demo)' : 'Record Care Note'}</span>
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
          <CardTitle>Care Notes Log</CardTitle>
          <CardDescription>Search note text or category, or filter by concerns/escalations.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearch} className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search care notes..."
                className="pl-9"
              />
            </div>

            <label className="flex items-center gap-2 text-sm text-navy-800 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={concernsOnly}
                onChange={(e) => {
                  setConcernsOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600"
              />
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              <span>Concerns / Escalations</span>
            </label>

            <Button type="submit" variant="secondary" className="shrink-0">
              Search
            </Button>
          </form>

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading daily care notes...</p>
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No daily care notes found."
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

