import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, AlertCircle, ChevronLeft, ChevronRight, Eye, AlertTriangle, ExternalLink } from 'lucide-react';
import { fetchDailyCareNotes, fetchOtherCareRecords } from '@/services/dailyCareNoteService';
import { fetchAuthorisedServiceUsers } from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

export function DailyCareNotesListPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canCreate = hasPermission('daily_care_notes:create');

  const [searchParams, setSearchParams] = useSearchParams();
  const initialSuId = searchParams.get('serviceUserId') || '';

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [serviceUserFilter, setServiceUserFilter] = useState(initialSuId);
  const [concernsOnly, setConcernsOnly] = useState(false);
  const [groupByServiceUser, setGroupByServiceUser] = useState(true);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [otherDate, setOtherDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [otherSuId, setOtherSuId] = useState('');
  const [serviceUsers, setServiceUsers] = useState([]);
  const [otherRecords, setOtherRecords] = useState([]);
  const [otherLoading, setOtherLoading] = useState(true);
  const [otherError, setOtherError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchDailyCareNotes({
          page,
          limit: groupByServiceUser ? 50 : 10,
          serviceUserId: serviceUserFilter,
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
  }, [page, searchQuery, concernsOnly, serviceUserFilter, groupByServiceUser]);

  const groupedNotes = items.reduce((acc, note) => {
    const suId = note.serviceUserId || note.serviceUser?.id || 'unknown';
    if (!acc[suId]) {
      acc[suId] = {
        serviceUser: note.serviceUser,
        notes: [],
      };
    }
    acc[suId].notes.push(note);
    return acc;
  }, {});

  useEffect(() => {
    let active = true;
    fetchAuthorisedServiceUsers()
      .then((list) => {
        if (active) setServiceUsers(list || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setOtherLoading(true);
    setOtherError('');
    fetchOtherCareRecords({ serviceUserId: otherSuId, date: otherDate })
      .then((data) => {
        if (active) setOtherRecords(data?.items || []);
      })
      .catch((err) => {
        if (active) setOtherError(err.message || 'Unable to load other care records.');
      })
      .finally(() => {
        if (active) setOtherLoading(false);
      });
    return () => {
      active = false;
    };
  }, [otherDate, otherSuId]);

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
          <form onSubmit={handleSearch} className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search care notes..."
                className="pl-9"
              />
            </div>

            <div className="w-full lg:w-56">
              <Select
                value={serviceUserFilter}
                onChange={(e) => {
                  const next = e.target.value;
                  setServiceUserFilter(next);
                  setPage(1);
                  setSearchParams((prev) => {
                    const p = new URLSearchParams(prev);
                    if (next) p.set('serviceUserId', next);
                    else p.delete('serviceUserId');
                    return p;
                  });
                }}
                aria-label="Filter by service user"
              >
                <option value="">All Service Users</option>
                {serviceUsers.map((su) => (
                  <option key={su.id} value={su.id}>
                    {su.firstName} {su.lastName} ({su.referenceCode})
                  </option>
                ))}
              </Select>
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
            <p className="py-6 text-center text-sm text-slate-500">Loading daily care notes...</p>
          ) : groupByServiceUser ? (
            items.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                No daily care notes found.
              </p>
            ) : (
              <div className="space-y-4">
                {Object.entries(groupedNotes).map(([suId, group]) => (
                  <div key={suId} className="rounded-xl border border-slate-200 overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-4 py-3">
                      <p className="font-semibold text-navy-900">
                        {group.serviceUser
                          ? `${group.serviceUser.firstName} ${group.serviceUser.lastName} (${group.serviceUser.referenceCode})`
                          : 'Service User'}
                      </p>
                      <Badge variant="teal">{group.notes.length} notes</Badge>
                    </div>
                    <div className="p-3">
                      <ResponsiveTable columns={columns} data={group.notes} />
                    </div>
                  </div>
                ))}
              </div>
            )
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

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Other Care Records Today</CardTitle>
              <CardDescription>
                Read-only Food &amp; Nutrition, Clinical Observations, and Incident Reports for the selected date.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select
                aria-label="Filter other care records by service user"
                value={otherSuId}
                onChange={(e) => setOtherSuId(e.target.value)}
                className="w-48 text-sm"
              >
                <option value="">All Authorised Service Users</option>
                {serviceUsers.map((su) => (
                  <option key={su.id} value={su.id}>
                    {su.firstName} {su.lastName}
                  </option>
                ))}
              </Select>
              <Input
                type="date"
                aria-label="Filter other care records by date"
                value={otherDate}
                onChange={(e) => setOtherDate(e.target.value)}
                className="w-40 text-sm"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {otherError && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {otherError}
            </div>
          )}
          {otherLoading ? (
            <p className="py-4 text-center text-sm text-slate-500">Loading other care records...</p>
          ) : otherRecords.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">
              No Food &amp; Nutrition, Clinical Observation, or Incident records found for {otherDate}.
            </p>
          ) : (
            <div className="space-y-2.5">
              {otherRecords.map((rec) => (
                <div
                  key={`${rec.module}-${rec.id}`}
                  className="flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={rec.module === 'INCIDENT' ? 'danger' : rec.module === 'CLINICAL' ? 'teal' : 'neutral'}>
                        {rec.label}
                      </Badge>
                      <span className="font-semibold text-sm text-navy-900">{rec.title}</span>
                      {rec.serviceUser && (
                        <span className="text-xs text-slate-500">
                          — {rec.serviceUser.firstName} {rec.serviceUser.lastName}
                        </span>
                      )}
                    </div>
                    {rec.summary && <p className="text-xs text-slate-600 line-clamp-2">{rec.summary}</p>}
                    <p className="text-[11px] text-slate-400">
                      {new Date(rec.occurredAt).toLocaleString()}
                      {rec.recordedBy ? ` • ${rec.recordedBy.firstName} ${rec.recordedBy.lastName}` : ''}
                    </p>
                  </div>
                  <Link to={rec.path} className="shrink-0">
                    <Button variant="outline" size="sm" className="gap-1.5">
                      <span>Open</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

