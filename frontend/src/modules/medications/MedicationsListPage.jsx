import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { Plus, Search, AlertCircle, ChevronLeft, ChevronRight, Eye, CheckCircle2 } from 'lucide-react';
import { fetchMedicationAdministrations, fetchMedications } from '@/services/medicationService';
import { fetchAuthorisedServiceUsers } from '@/services/careService';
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

const OUTCOME_META = {
  ADMINISTERED: { code: 'A', label: 'Administered', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  SELF_ADMINISTERED: { code: 'S', label: 'Self-administered', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  REFUSED: { code: 'R', label: 'Refused', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
  OMITTED: { code: 'O', label: 'Omitted', cls: 'bg-red-100 text-red-800 border-red-200' },
  UNAVAILABLE: { code: 'U', label: 'Unavailable', cls: 'bg-red-100 text-red-800 border-red-200' },
  OTHER: { code: 'X', label: 'Other', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
};

const MAR_DAY_HEADER_FMT = new Intl.DateTimeFormat('en-GB', {
  weekday: 'short',
  day: 'numeric',
  timeZone: 'UTC',
});

const LONDON_KEY_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const TIME_FMT = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'Europe/London',
});

function getLast7Days() {
  const todayKey = LONDON_KEY_FMT.format(new Date());
  const [y, m, d] = todayKey.split('-').map(Number);
  const days = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const dt = new Date(Date.UTC(y, m - 1, d + offset));
    days.push({
      key: dt.toISOString().slice(0, 10),
      label: MAR_DAY_HEADER_FMT.format(dt),
    });
  }
  return days;
}

export function MedicationsListPage() {
  const location = useLocation();
  const [flash] = useState(location.state?.successMessage || '');
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('medication_records:manage');
  const [searchParams, setSearchParams] = useSearchParams();

  const [serviceUsers, setServiceUsers] = useState([]);
  const [selectedSuId, setSelectedSuId] = useState(() => searchParams.get('serviceUserId') || '');
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [marMeds, setMarMeds] = useState([]);
  const [marAdmins, setMarAdmins] = useState([]);
  const [marLoading, setMarLoading] = useState(false);
  const [selectedAdminDetail, setSelectedAdminDetail] = useState(null);

  const last7Days = useMemo(() => getLast7Days(), []);

  useEffect(() => {
    let active = true;
    fetchAuthorisedServiceUsers()
      .then((list) => {
        if (!active) return;
        const users = list || [];
        setServiceUsers(users);
        if (!searchParams.get('serviceUserId') && users.length > 0) {
          setSelectedSuId(users[0].id);
          setSearchParams((prev) => {
            const p = new URLSearchParams(prev);
            p.set('serviceUserId', users[0].id);
            return p;
          }, { replace: true });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const data = await fetchMedications({
          page,
          limit: 10,
          serviceUserId: selectedSuId,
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
  }, [page, searchQuery, statusFilter, selectedSuId]);

  useEffect(() => {
    if (!selectedSuId) {
      setMarMeds([]);
      setMarAdmins([]);
      return;
    }
    let active = true;
    async function loadMar() {
      setMarLoading(true);
      setSelectedAdminDetail(null);
      try {
        const from = last7Days[0].key;
        const to = last7Days[last7Days.length - 1].key;
        const [medsRes, adminRes] = await Promise.all([
          fetchMedications({ page: 1, limit: 50, serviceUserId: selectedSuId, status: 'ACTIVE' }),
          fetchMedicationAdministrations({ serviceUserId: selectedSuId, from, to, limit: 200 }),
        ]);
        if (!active) return;
        setMarMeds(medsRes.items || []);
        setMarAdmins(adminRes.items || []);
      } catch {
        if (active) {
          setMarMeds([]);
          setMarAdmins([]);
        }
      } finally {
        if (active) setMarLoading(false);
      }
    }
    loadMar();
    return () => {
      active = false;
    };
  }, [selectedSuId, last7Days]);

  const adminGrid = useMemo(() => {
    const map = new Map();
    for (const adm of marAdmins) {
      const dayKey = LONDON_KEY_FMT.format(new Date(adm.administeredAt));
      const key = `${adm.medicationRecordId}:${dayKey}`;
      const list = map.get(key) || [];
      list.push(adm);
      map.set(key, list);
    }
    return map;
  }, [marAdmins]);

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
      key: 'reminders',
      header: 'Stock & Review',
      render: (row) => {
        const due = row.dueStatus;
        if (!due) return '--';
        return (
          <div className="flex flex-wrap gap-1">
            {due.stockCountStatus === 'OVERDUE' && <Badge variant="danger">Stock count overdue</Badge>}
            {due.stockCountStatus === 'DUE' && <Badge variant="warning">Stock count due</Badge>}
            {due.reviewDue && <Badge variant="warning">Review due</Badge>}
            {!due.stockCountDue && !due.reviewDue && <span className="text-xs text-slate-400">Up to date</span>}
          </div>
        );
      },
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
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Service User Selection</CardTitle>
              <CardDescription>Filter medications and view the 7-day MAR chart for a client.</CardDescription>
              {selectedSuId && marMeds.length > 0 && (() => {
                const stockDueCount = marMeds.filter((m) => m.dueStatus?.stockCountDue).length;
                const reviewDueCount = marMeds.filter((m) => m.dueStatus?.reviewDue).length;
                if (!stockDueCount && !reviewDueCount) return null;
                return (
                  <p className="mt-1 text-xs font-medium text-amber-700">
                    {stockDueCount} {stockDueCount === 1 ? 'stock count' : 'stock counts'} due,{' '}
                    {reviewDueCount} {reviewDueCount === 1 ? 'review' : 'reviews'} due
                  </p>
                );
              })()}
            </div>
            <div className="w-full sm:w-72">
              <Select
                aria-label="Select service user"
                value={selectedSuId}
                onChange={(e) => {
                  const next = e.target.value;
                  setSelectedSuId(next);
                  setPage(1);
                  setSearchParams((prev) => {
                    const p = new URLSearchParams(prev);
                    if (next) p.set('serviceUserId', next);
                    else p.delete('serviceUserId');
                    return p;
                  });
                }}
              >
                <option value="">All Service Users</option>
                {serviceUsers.map((su) => (
                  <option key={su.id} value={su.id}>
                    {su.firstName} {su.lastName} ({su.referenceCode})
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </CardHeader>
      </Card>

      {selectedSuId && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle>Last 7 Days MAR</CardTitle>
            <CardDescription>Active medications and recorded administrations over the past 7 days.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {marLoading ? (
              <div className="h-32 animate-pulse rounded-lg bg-slate-100" />
            ) : marMeds.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                No active medications found for this service user.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600">
                      <tr>
                        <th className="sticky left-0 z-10 min-w-[160px] border-b border-r border-slate-200 bg-slate-50 px-3 py-2 font-semibold">
                          Medication
                        </th>
                        {last7Days.map((day) => (
                          <th key={day.key} className="min-w-[84px] border-b border-slate-200 px-2 py-2 text-center font-semibold">
                            {day.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      {marMeds.map((med) => (
                        <tr key={med.id}>
                          <td className="sticky left-0 z-10 border-r border-slate-200 bg-white px-3 py-2 align-top">
                            <p className="font-medium text-navy-900">{med.medicationName}</p>
                            <p className="text-[11px] text-slate-500">
                              {med.dose} • {med.route} • {med.frequency}
                            </p>
                          </td>
                          {last7Days.map((day) => {
                            const entries = adminGrid.get(`${med.id}:${day.key}`) || [];
                            return (
                              <td key={day.key} className="px-2 py-2 text-center align-top">
                                {entries.length === 0 ? (
                                  <span className="text-slate-400">-</span>
                                ) : (
                                  <div className="flex flex-col items-center gap-1">
                                    {entries.map((adm) => {
                                      const outcome = adm.effectiveValues?.outcome || adm.outcome;
                                      const meta = OUTCOME_META[outcome] || OUTCOME_META.OTHER;
                                      const timeStr = TIME_FMT.format(new Date(adm.administeredAt));
                                      const byName = adm.administeredBy
                                        ? `${adm.administeredBy.firstName} ${adm.administeredBy.lastName}`
                                        : 'Unknown';
                                      const reason =
                                        adm.effectiveValues?.outcomeReason ||
                                        adm.effectiveValues?.prnReason ||
                                        adm.outcomeReason ||
                                        adm.prnReason ||
                                        '';
                                      const tooltip = `${meta.label} at ${timeStr} by ${byName}${reason ? ` — ${reason}` : ''}`;
                                      return (
                                        <button
                                          key={adm.id}
                                          type="button"
                                          title={tooltip}
                                          onClick={() =>
                                            setSelectedAdminDetail({
                                              medName: med.medicationName,
                                              dayLabel: day.label,
                                              timeStr,
                                              label: meta.label,
                                              byName,
                                              reason,
                                            })
                                          }
                                          className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
                                        >
                                          <span>{timeStr}</span>
                                          <span>{meta.code}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {selectedAdminDetail && (
                  <div
                    role="status"
                    className="rounded-lg border border-teal-200 bg-teal-50/70 px-3 py-2 text-xs text-teal-900"
                  >
                    <span className="font-semibold">{selectedAdminDetail.medName}</span> ({selectedAdminDetail.dayLabel} {selectedAdminDetail.timeStr}):{' '}
                    {selectedAdminDetail.label} by {selectedAdminDetail.byName}
                    {selectedAdminDetail.reason ? ` — ${selectedAdminDetail.reason}` : ''}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-slate-600">
                  <span className="font-semibold">Legend:</span>
                  {Object.values(OUTCOME_META).map((m) => (
                    <span key={m.code} className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-medium ${m.cls}`}>
                      {m.code} = {m.label}
                    </span>
                  ))}
                </div>
              </>
            )}
          </CardContent>
        </Card>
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

