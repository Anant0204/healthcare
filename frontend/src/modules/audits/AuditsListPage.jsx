import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Clock,
  Edit3,
  Eye,
  Plus,
  Search,
} from 'lucide-react';
import { fetchAuditSchedule, fetchAuditTemplates, fetchAudits } from '@/services/auditService';
import { fetchAuthorisedServiceUsers } from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getAuditBadgeVariant(status) {
  if (status === 'COMPLETED') return 'teal';
  if (status === 'IN_PROGRESS') return 'warning';
  return 'neutral';
}

function scoreBadgeVariant(score) {
  if (score === null || score === undefined) return 'neutral';
  if (Number(score) >= 90) return 'teal';
  if (Number(score) >= 75) return 'warning';
  return 'danger';
}

export function AuditsListPage() {
  const location = useLocation();
  const [flash] = useState(location.state?.successMessage || '');
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('audits:manage');
  const [searchParams, setSearchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState(() => searchParams.get('tab') || 'audits');
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ total: 0, planned: 0, inProgress: 0, completed: 0 });
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [serviceUserFilter, setServiceUserFilter] = useState(() => searchParams.get('serviceUserId') || '');
  const [groupBySu, setGroupBySu] = useState(false);
  const [serviceUsers, setServiceUsers] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [schedule, setSchedule] = useState([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchAuthorisedServiceUsers().then((list) => setServiceUsers(list || [])).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        if (activeTab === 'templates') {
          const tplItems = await fetchAuditTemplates();
          if (active) setTemplates(tplItems || []);
          return;
        }
        if (activeTab === 'schedule') {
          const schedItems = await fetchAuditSchedule();
          if (active) setSchedule(schedItems || []);
          return;
        }

        const [listRes, allRes, plannedRes, progRes, compRes] = await Promise.all([
          fetchAudits({
            page,
            limit: groupBySu ? 50 : 10,
            status: statusFilter,
            serviceUserId: serviceUserFilter,
            search: searchQuery,
          }),
          fetchAudits({ page: 1, limit: 1 }),
          fetchAudits({ page: 1, limit: 1, status: 'PLANNED' }),
          fetchAudits({ page: 1, limit: 1, status: 'IN_PROGRESS' }),
          fetchAudits({ page: 1, limit: 1, status: 'COMPLETED' }),
        ]);

        if (!active) return;
        setItems(listRes.items || []);
        setPagination(listRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        setStats({
          total: allRes.pagination?.total ?? 0,
          planned: plannedRes.pagination?.total ?? 0,
          inProgress: progRes.pagination?.total ?? 0,
          completed: compRes.pagination?.total ?? 0,
        });
      } catch (err) {
        if (active) setError(err.message || 'Unable to load audits.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [activeTab, page, searchQuery, statusFilter, serviceUserFilter, groupBySu]);

  const groupedItems = useMemo(() => {
    if (!groupBySu) return [];
    const groups = new Map();
    for (const item of items) {
      const key = item.serviceUserId || '__ORG__';
      const label = item.serviceUser
        ? `${item.serviceUser.firstName} ${item.serviceUser.lastName} (${item.serviceUser.referenceCode})`
        : 'Organisation-Wide';
      if (!groups.has(key)) groups.set(key, { key, label, rows: [] });
      groups.get(key).rows.push(item);
    }
    return Array.from(groups.values());
  }, [items, groupBySu]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setSearchQuery(searchInput);
  };

  const columns = [
    {
      key: 'auditRef',
      header: 'Reference',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.auditRef}</span>
      ),
    },
    {
      key: 'title',
      header: 'Audit',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">{row.auditType}</p>
        </div>
      ),
    },
    {
      key: 'auditor',
      header: 'Auditor',
      render: (row) => (row.auditor ? `${row.auditor.firstName} ${row.auditor.lastName}` : '--'),
    },
    {
      key: 'auditDate',
      header: 'Audit Date',
      render: (row) => (row.auditDate ? String(row.auditDate).slice(0, 10) : '--'),
    },
    {
      key: 'findings',
      header: 'Score / Findings',
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.scorePercent !== null && row.scorePercent !== undefined && (
            <Badge variant={scoreBadgeVariant(row.scorePercent)}>{Number(row.scorePercent)}%</Badge>
          )}
          <Badge variant="neutral">{row._count?.findings ?? 0} findings</Badge>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getAuditBadgeVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" asChild>
            <Link to={`/audits/${row.id}`}>
              <Eye className="h-3.5 w-3.5" />
              <span>View</span>
            </Link>
          </Button>
          {canManage && !isDemoMode && (
            <Button variant="ghost" size="sm" asChild>
              <Link to={`/audits/${row.id}/edit`}>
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
        title="Audits & Inspections"
        description="Plan internal quality audits, conduct scored inspections, and track corrective actions."
        badge={<Badge variant="teal">{stats.completed} Completed</Badge>}
        actions={
          canManage &&
          !isDemoMode && (
            <div className="flex flex-wrap gap-2">
              {activeTab === 'templates' && (
                <Button asChild>
                  <Link to="/audits/templates/new">
                    <Plus className="h-4 w-4" />
                    <span>Create Template</span>
                  </Link>
                </Button>
              )}
              <Button variant={activeTab === 'templates' ? 'outline' : 'default'} asChild>
                <Link to="/audits/new">
                  <Plus className="h-4 w-4" />
                  <span>Create Audit</span>
                </Link>
              </Button>
            </div>
          )
        }
      />

      {flash && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{flash}</span>
        </div>
      )}

      <div role="tablist" aria-label="Audit views" className="flex flex-wrap gap-2">
        {[
          { key: 'audits', label: 'Audits' },
          { key: 'schedule', label: 'Audit schedule' },
          ...(canManage ? [{ key: 'templates', label: 'Templates' }] : []),
        ].map((tab) => (
          <Button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.key}
            size="sm"
            variant={activeTab === tab.key ? 'default' : 'outline'}
            onClick={() => {
              setActiveTab(tab.key);
              setSearchParams((prev) => {
                const p = new URLSearchParams(prev);
                if (tab.key === 'audits') p.delete('tab');
                else p.set('tab', tab.key);
                return p;
              });
            }}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Total Audits</CardTitle>
            <ClipboardCheck className="h-4 w-4 text-navy-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.total}</p>
            <p className="text-xs text-slate-500">All recorded inspections</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Planned</CardTitle>
            <Clock className="h-4 w-4 text-sky-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-navy-900">{loading ? '...' : stats.planned}</p>
            <p className="text-xs text-slate-500">Scheduled audits</p>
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
            <p className="text-xs text-slate-500">Active fieldwork</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Completed</CardTitle>
            <CheckCircle2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-teal-700">{loading ? '...' : stats.completed}</p>
            <p className="text-xs text-slate-500">Signed off</p>
          </CardContent>
        </Card>
      </section>

      {activeTab === 'schedule' ? (
        <Card>
          <CardHeader>
            <CardTitle>Audit Schedule</CardTitle>
            <CardDescription>Active audit templates, frequencies, and next due dates.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
            ) : schedule.length === 0 ? (
              <p className="text-sm text-slate-500">No active audit templates scheduled.</p>
            ) : (
              <div className="space-y-2.5">
                {schedule.map((item) => (
                  <div
                    key={item.templateId}
                    className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-navy-900">{item.title}</p>
                        <Badge variant="neutral">{item.frequency}</Badge>
                        <Badge
                          variant={
                            item.dueStatus === 'OVERDUE'
                              ? 'danger'
                              : item.dueStatus === 'DUE'
                                ? 'warning'
                                : 'teal'
                          }
                        >
                          {item.dueStatus}
                        </Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        Last completed: {item.lastCompletedAt ? String(item.lastCompletedAt).slice(0, 10) : 'Never'}
                        {item.nextDueDate ? ` • Next due: ${item.nextDueDate}` : ''}
                      </p>
                    </div>
                    {canManage && !isDemoMode && (
                      <Button size="sm" variant="outline" asChild>
                        <Link to={`/audits/new?templateId=${item.templateId}`}>Start Audit</Link>
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      ) : activeTab === 'templates' ? (
        <Card>
          <CardHeader>
            <CardTitle>Audit Templates</CardTitle>
            <CardDescription>Reusable audit checklists with sections and questions.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {loading ? (
              <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
            ) : templates.length === 0 ? (
              <p className="text-sm text-slate-500">No audit templates created yet.</p>
            ) : (
              <div className="space-y-2.5">
                {templates.map((tpl) => {
                  const qCount = (tpl.sections || []).reduce((sum, s) => sum + (s.questions?.length || 0), 0);
                  return (
                    <div
                      key={tpl.id}
                      className="flex flex-col gap-3 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-navy-900">{tpl.title}</p>
                          <Badge variant="neutral">{tpl.frequency}</Badge>
                          <Badge variant={tpl.isActive ? 'teal' : 'neutral'}>
                            {tpl.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                        <p className="text-xs text-slate-500">
                          {tpl.auditType} • {tpl.sections?.length || 0} sections • {qCount} questions
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/audits/templates/${tpl.id}`}>Edit Template</Link>
                        </Button>
                        {!isDemoMode && (
                          <Button size="sm" asChild>
                            <Link to={`/audits/new?templateId=${tpl.id}`}>Use Template</Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : (
      <Card>
        <CardHeader>
          <CardTitle>Audit Register</CardTitle>
          <CardDescription>Search by audit reference, title, or type.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleSearchSubmit} className="grid grid-cols-1 gap-3 md:grid-cols-5">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search audit ref, title, or type..."
                className="pl-9"
              />
            </div>
            <Select
              aria-label="Filter by service user"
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
            >
              <option value="">All Clients / Org-Wide</option>
              {serviceUsers.map((su) => (
                <option key={su.id} value={su.id}>
                  {su.firstName} {su.lastName} ({su.referenceCode})
                </option>
              ))}
            </Select>
            <Select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All Statuses</option>
              <option value="PLANNED">PLANNED</option>
              <option value="IN_PROGRESS">IN_PROGRESS</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="ARCHIVED">ARCHIVED</option>
            </Select>
            <div className="flex gap-2">
              <Button type="submit" variant="outline">
                Search
              </Button>
              <Button
                type="button"
                variant={groupBySu ? 'default' : 'outline'}
                onClick={() => setGroupBySu((v) => !v)}
              >
                Group by Client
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
              No audit records found.
            </div>
          ) : groupBySu ? (
            <div className="space-y-6">
              {groupedItems.map((grp) => (
                <div key={grp.key} className="space-y-2">
                  <h3 className="text-sm font-semibold text-navy-900">
                    {grp.label} ({grp.rows.length})
                  </h3>
                  <ResponsiveTable columns={columns} data={grp.rows} />
                </div>
              ))}
            </div>
          ) : (
            <ResponsiveTable columns={columns} data={items} />
          )}

          {pagination.totalPages > 1 && !groupBySu && (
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
      )}
    </div>
  );
}

