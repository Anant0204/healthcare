import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, Plus } from 'lucide-react';
import {
  createKeyWorkerReport,
  fetchKeyWorkerReports,
} from '@/services/keyWorkerReportService';
import { fetchAuthorisedServiceUsers } from '@/services/careService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getStatusVariant(status) {
  if (status === 'REVIEWED') return 'teal';
  if (status === 'SUBMITTED') return 'warning';
  return 'neutral';
}

export function KeyWorkerReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { hasPermission, isDemoMode } = useAuth();
  const canCreate = hasPermission('daily_care_notes:create');

  const [serviceUserId, setServiceUserId] = useState(searchParams.get('serviceUserId') || '');
  const [status, setStatus] = useState('');
  const [periodStart, setPeriodStart] = useState('');
  const [periodEnd, setPeriodEnd] = useState('');
  const [page, setPage] = useState(1);

  const [serviceUsers, setServiceUsers] = useState([]);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const location = useLocation();
  const [flash] = useState(location.state?.successMessage || '');

  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [form, setForm] = useState({
    serviceUserId: searchParams.get('serviceUserId') || '',
    periodStart: '',
    periodEnd: '',
    healthAndWellbeing: '',
    activitiesAndInterests: '',
    familyAndRelationships: '',
    goalsProgress: '',
    concerns: '',
    nextSteps: '',
  });

  useEffect(() => {
    fetchAuthorisedServiceUsers()
      .then((list) => setServiceUsers(list || []))
      .catch(() => setServiceUsers([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchKeyWorkerReports({
        page,
        limit: 20,
        serviceUserId,
        status,
        periodStart,
        periodEnd,
      });
      setItems(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Unable to load key worker reports.');
    } finally {
      setLoading(false);
    }
  }, [page, serviceUserId, status, periodStart, periodEnd]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!canCreate || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    try {
      const created = await createKeyWorkerReport(form);
      const upload = await uploadPendingFiles({
        files: pendingFiles,
        entityType: 'KEY_WORKER_REPORT',
        entityId: created.id,
        category: 'GENERAL',
      });
      navigate(`/key-worker-reports/${created.id}`, {
        state: upload.ok
          ? undefined
          : { warningMessage: `Report created, but the file could not be uploaded: ${upload.error}. You can add it on this page.` },
      });
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Unable to create report.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    {
      key: 'serviceUser',
      header: 'Service User',
      render: (row) =>
        row.serviceUser ? (
          <div>
            <p className="font-medium text-navy-900">
              {row.serviceUser.firstName} {row.serviceUser.lastName}
            </p>
            <p className="text-xs text-slate-500">{row.serviceUser.referenceCode}</p>
          </div>
        ) : (
          '--'
        ),
    },
    {
      key: 'period',
      header: 'Period',
      render: (row) =>
        `${String(row.periodStart).slice(0, 10)} → ${String(row.periodEnd).slice(0, 10)}`,
    },
    {
      key: 'keyWorker',
      header: 'Key Worker',
      render: (row) =>
        row.keyWorker ? `${row.keyWorker.firstName} ${row.keyWorker.lastName}` : '--',
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Details',
      render: (row) => (
        <Button variant="outline" size="sm" asChild>
          <Link to={`/key-worker-reports/${row.id}`}>
            <Eye className="h-3.5 w-3.5" />
            <span>View</span>
          </Link>
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Key Worker Reports"
        description="Periodic person-centred key worker summaries, progress reviews, and next steps."
        badge={<Badge variant="teal">{pagination.total} Reports</Badge>}
        actions={
          canCreate &&
          !isDemoMode && (
            <Button size="sm" onClick={() => { setError(''); setShowNew(true); }}>
              <Plus className="h-4 w-4" />
              <span>New Report</span>
            </Button>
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

      <Drawer
        open={showNew && canCreate && !isDemoMode}
        onClose={() => setShowNew(false)}
        busy={saving}
        title="New Key Worker Report"
        description="Create a draft report for an assigned service user."
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField id="kwr-su" label="Service User" required>
                  <Select
                    id="kwr-su"
                    value={form.serviceUserId}
                    onChange={(e) => setForm((p) => ({ ...p, serviceUserId: e.target.value }))}
                    required
                  >
                    <option value="">Select service user...</option>
                    {serviceUsers.map((su) => (
                      <option key={su.id} value={su.id}>
                        {su.firstName} {su.lastName} ({su.referenceCode})
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="kwr-start" label="Period Start" required>
                  <Input
                    id="kwr-start"
                    type="date"
                    value={form.periodStart}
                    onChange={(e) => setForm((p) => ({ ...p, periodStart: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField id="kwr-end" label="Period End" required>
                  <Input
                    id="kwr-end"
                    type="date"
                    value={form.periodEnd}
                    onChange={(e) => setForm((p) => ({ ...p, periodEnd: e.target.value }))}
                    required
                  />
                </FormField>
              </div>
              <FormField id="kwr-hw" label="Health & Wellbeing" required>
                <Textarea
                  id="kwr-hw"
                  rows={3}
                  value={form.healthAndWellbeing}
                  onChange={(e) => setForm((p) => ({ ...p, healthAndWellbeing: e.target.value }))}
                  required
                />
              </FormField>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="kwr-act" label="Activities & Interests">
                  <Textarea
                    id="kwr-act"
                    rows={2}
                    value={form.activitiesAndInterests}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, activitiesAndInterests: e.target.value }))
                    }
                  />
                </FormField>
                <FormField id="kwr-fam" label="Family & Relationships">
                  <Textarea
                    id="kwr-fam"
                    rows={2}
                    value={form.familyAndRelationships}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, familyAndRelationships: e.target.value }))
                    }
                  />
                </FormField>
                <FormField id="kwr-goals" label="Goals Progress">
                  <Textarea
                    id="kwr-goals"
                    rows={2}
                    value={form.goalsProgress}
                    onChange={(e) => setForm((p) => ({ ...p, goalsProgress: e.target.value }))}
                  />
                </FormField>
                <FormField id="kwr-concerns" label="Concerns">
                  <Textarea
                    id="kwr-concerns"
                    rows={2}
                    value={form.concerns}
                    onChange={(e) => setForm((p) => ({ ...p, concerns: e.target.value }))}
                  />
                </FormField>
              </div>
              <FormField id="kwr-next" label="Next Steps">
                <Textarea
                  id="kwr-next"
                  rows={2}
                  value={form.nextSteps}
                  onChange={(e) => setForm((p) => ({ ...p, nextSteps: e.target.value }))}
                />
              </FormField>
              <PendingFilePicker
                id="kwr-pending-files"
                label="Supporting documents"
                multiple
                files={pendingFiles}
                onChange={setPendingFiles}
                disabled={saving}
                helperText="Optional. Uploaded when you create the draft."
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowNew(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Saving...' : 'Create Draft'}
                </Button>
              </div>
            </form>
      </Drawer>

      <Card>
        <CardHeader>
          <CardTitle>Reports Directory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              value={serviceUserId}
              onChange={(e) => {
                const next = e.target.value;
                setServiceUserId(next);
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
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="REVIEWED">REVIEWED</option>
            </Select>
            <Input
              type="date"
              value={periodStart}
              onChange={(e) => {
                setPeriodStart(e.target.value);
                setPage(1);
              }}
              aria-label="Filter period start"
            />
            <Input
              type="date"
              value={periodEnd}
              onChange={(e) => {
                setPeriodEnd(e.target.value);
                setPage(1);
              }}
              aria-label="Filter period end"
            />
          </div>

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading reports...</p>
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No key worker reports found."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
