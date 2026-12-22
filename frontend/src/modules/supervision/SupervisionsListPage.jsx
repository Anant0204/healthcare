import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, ArrowLeft, Eye, Plus } from 'lucide-react';
import { createSupervision, fetchSupervisions } from '@/services/supervisionService';
import { fetchStaffById, fetchStaffList } from '@/services/staffService';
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

const SESSION_TYPES = [
  { value: 'SUPERVISION', label: 'Supervision' },
  { value: 'APPRAISAL', label: 'Appraisal' },
  { value: 'PROBATION_REVIEW', label: 'Probation Review' },
  { value: 'RETURN_TO_WORK', label: 'Return to Work' },
  { value: 'DISCIPLINARY_MEETING', label: 'Disciplinary Meeting' },
];

const OUTCOMES = [
  { value: '', label: 'Not set' },
  { value: 'SATISFACTORY', label: 'Satisfactory' },
  { value: 'IMPROVEMENT_NEEDED', label: 'Improvement Needed' },
  { value: 'WARNING_ISSUED', label: 'Warning Issued' },
  { value: 'NO_CONCERNS', label: 'No Concerns' },
];

function getStatusVariant(status) {
  if (status === 'ACKNOWLEDGED') return 'teal';
  if (status === 'SUBMITTED') return 'warning';
  return 'neutral';
}

function isPastDate(val) {
  if (!val) return false;
  const today = new Date().toISOString().slice(0, 10);
  return String(val).slice(0, 10) < today;
}

export function SupervisionsListPage() {
  const { id: staffProfileIdParam } = useParams();
  const navigate = useNavigate();
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('staff_records:manage');

  const [staffMember, setStaffMember] = useState(null);
  const [staffOptions, setStaffOptions] = useState([]);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [sessionType, setSessionType] = useState('');
  const [status, setStatus] = useState('');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const location = useLocation();
  const [flash] = useState(location.state?.successMessage || '');

  const [showNewForm, setShowNewForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [form, setForm] = useState({
    staffProfileId: staffProfileIdParam || '',
    sessionType: 'SUPERVISION',
    sessionDate: new Date().toISOString().slice(0, 10),
    location: '',
    wellbeing: '',
    performance: '',
    trainingNeeds: '',
    discussionNotes: '',
    agreedActions: '',
    outcome: '',
    nextSessionDue: '',
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [listData, staffDetail, staffListRes] = await Promise.all([
        fetchSupervisions({
          page,
          limit: 20,
          staffProfileId: staffProfileIdParam || '',
          sessionType,
          status,
          overdue: overdueOnly,
        }),
        staffProfileIdParam ? fetchStaffById(staffProfileIdParam) : Promise.resolve(null),
        !staffProfileIdParam ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
      ]);
      setItems(listData.items || []);
      setPagination(listData.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
      if (staffDetail) {
        setStaffMember(staffDetail);
        setForm((p) => ({ ...p, staffProfileId: staffDetail.id }));
      }
      if (staffListRes?.items) setStaffOptions(staffListRes.items);
    } catch (err) {
      setError(err.message || 'Unable to load supervisions.');
    } finally {
      setLoading(false);
    }
  }, [page, staffProfileIdParam, sessionType, status, overdueOnly]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!canManage || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    try {
      const created = await createSupervision({
        ...form,
        outcome: form.outcome || null,
        nextSessionDue: form.nextSessionDue || null,
      });
      const upload = await uploadPendingFiles({
        files: pendingFiles,
        entityType: 'SUPERVISION',
        entityId: created.id,
        category: 'GENERAL',
      });
      navigate(`/supervisions/${created.id}`, {
        state: upload.ok
          ? undefined
          : { warningMessage: `Supervision created, but the file could not be uploaded: ${upload.error}. You can add it on this page.` },
      });
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Unable to create supervision.');
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    ...(!staffProfileIdParam
      ? [
          {
            key: 'staff',
            header: 'Staff Member',
            render: (row) =>
              row.staffProfile ? (
                <div>
                  <p className="font-medium text-navy-900">
                    {row.staffProfile.firstName} {row.staffProfile.lastName}
                  </p>
                  <p className="text-xs text-slate-500">{row.staffProfile.employeeCode}</p>
                </div>
              ) : (
                '--'
              ),
          },
        ]
      : []),
    {
      key: 'sessionType',
      header: 'Type',
      render: (row) => (
        <span className="text-sm font-medium text-navy-900">
          {row.sessionType.replaceAll('_', ' ')}
        </span>
      ),
    },
    {
      key: 'sessionDate',
      header: 'Date',
      render: (row) => (row.sessionDate ? String(row.sessionDate).slice(0, 10) : '--'),
    },
    {
      key: 'supervisor',
      header: 'Supervisor',
      render: (row) =>
        row.supervisor ? `${row.supervisor.firstName} ${row.supervisor.lastName}` : '--',
    },
    {
      key: 'outcome',
      header: 'Outcome',
      render: (row) => (row.outcome ? row.outcome.replaceAll('_', ' ') : '--'),
    },
    {
      key: 'nextSessionDue',
      header: 'Next Due',
      render: (row) => {
        if (!row.nextSessionDue) return '--';
        const dateStr = String(row.nextSessionDue).slice(0, 10);
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span>{dateStr}</span>
            {isPastDate(dateStr) && <Badge variant="danger">Overdue</Badge>}
          </div>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <Button variant="outline" size="sm" asChild>
          <Link to={`/supervisions/${row.id}`}>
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
        title={
          staffMember
            ? `Supervisions — ${staffMember.firstName} ${staffMember.lastName}`
            : 'Staff Supervisions & Appraisals'
        }
        description="Manage supervision sessions, appraisals, outcomes, and staff acknowledgements."
        badge={<Badge variant="teal">{pagination.total} Records</Badge>}
        actions={
          <div className="flex flex-wrap gap-2">
            {staffProfileIdParam && (
              <Button variant="outline" size="sm" asChild>
                <Link to={`/staff-records/${staffProfileIdParam}`}>
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Staff Profile</span>
                </Link>
              </Button>
            )}
            {canManage && !isDemoMode && (
              <Button size="sm" onClick={() => { setError(''); setShowNewForm(true); }}>
                <Plus className="h-4 w-4" />
                <span>New Supervision</span>
              </Button>
            )}
          </div>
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
        open={showNewForm && canManage && !isDemoMode}
        onClose={() => setShowNewForm(false)}
        busy={saving}
        title="New Supervision / Appraisal"
        description="Create as draft, attach documents, and submit for staff acknowledgement."
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {!staffProfileIdParam && (
                  <FormField id="sup-staff" label="Staff Member" required>
                    <Select
                      id="sup-staff"
                      value={form.staffProfileId}
                      onChange={(e) => setForm((p) => ({ ...p, staffProfileId: e.target.value }))}
                      required
                    >
                      <option value="">Select staff member...</option>
                      {staffOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.firstName} {s.lastName} ({s.employeeCode})
                        </option>
                      ))}
                    </Select>
                    {form.staffProfileId &&
                      staffOptions.find((s) => s.id === form.staffProfileId) &&
                      !staffOptions.find((s) => s.id === form.staffProfileId).userId && (
                        <p className="mt-1 text-xs text-amber-700">
                          This staff member has no login linked, so they cannot acknowledge this until HR links one in
                          Staff Records.
                        </p>
                      )}
                  </FormField>
                )}
                <FormField id="sup-type" label="Session Type" required>
                  <Select
                    id="sup-type"
                    value={form.sessionType}
                    onChange={(e) => setForm((p) => ({ ...p, sessionType: e.target.value }))}
                  >
                    {SESSION_TYPES.map((t) => (
                      <option key={t.value} value={t.value}>
                        {t.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="sup-date" label="Session Date" required>
                  <Input
                    id="sup-date"
                    type="date"
                    value={form.sessionDate}
                    onChange={(e) => setForm((p) => ({ ...p, sessionDate: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField id="sup-loc" label="Location">
                  <Input
                    id="sup-loc"
                    value={form.location}
                    onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                    placeholder="e.g. Office / Teams"
                  />
                </FormField>
                <FormField id="sup-outcome" label="Outcome">
                  <Select
                    id="sup-outcome"
                    value={form.outcome}
                    onChange={(e) => setForm((p) => ({ ...p, outcome: e.target.value }))}
                  >
                    {OUTCOMES.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="sup-due" label="Next Supervision Due">
                  <Input
                    id="sup-due"
                    type="date"
                    value={form.nextSessionDue}
                    onChange={(e) => setForm((p) => ({ ...p, nextSessionDue: e.target.value }))}
                  />
                </FormField>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="sup-wellbeing" label="Wellbeing">
                  <Textarea
                    id="sup-wellbeing"
                    rows={2}
                    value={form.wellbeing}
                    onChange={(e) => setForm((p) => ({ ...p, wellbeing: e.target.value }))}
                  />
                </FormField>
                <FormField id="sup-perf" label="Performance">
                  <Textarea
                    id="sup-perf"
                    rows={2}
                    value={form.performance}
                    onChange={(e) => setForm((p) => ({ ...p, performance: e.target.value }))}
                  />
                </FormField>
              </div>
              <FormField id="sup-notes" label="Discussion Notes" required>
                <Textarea
                  id="sup-notes"
                  rows={3}
                  value={form.discussionNotes}
                  onChange={(e) => setForm((p) => ({ ...p, discussionNotes: e.target.value }))}
                  required
                />
              </FormField>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="sup-train" label="Training Needs">
                  <Textarea
                    id="sup-train"
                    rows={2}
                    value={form.trainingNeeds}
                    onChange={(e) => setForm((p) => ({ ...p, trainingNeeds: e.target.value }))}
                  />
                </FormField>
                <FormField id="sup-actions" label="Agreed Actions">
                  <Textarea
                    id="sup-actions"
                    rows={2}
                    value={form.agreedActions}
                    onChange={(e) => setForm((p) => ({ ...p, agreedActions: e.target.value }))}
                  />
                </FormField>
              </div>
              <PendingFilePicker
                id="sup-pending-files"
                label="Reference documents"
                multiple
                files={pendingFiles}
                onChange={setPendingFiles}
                disabled={saving}
                helperText="Optional. Meeting notes, warnings, etc. Uploaded when you create the draft."
              />
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowNewForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Creating...' : 'Create Draft'}
                </Button>
              </div>
            </form>
      </Drawer>

      <Card>
        <CardHeader>
          <CardTitle>Supervision Records</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Select
              value={sessionType}
              onChange={(e) => {
                setSessionType(e.target.value);
                setPage(1);
              }}
              className="sm:w-48"
              aria-label="Filter by session type"
            >
              <option value="">All Session Types</option>
              {SESSION_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              className="sm:w-44"
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              <option value="DRAFT">DRAFT</option>
              <option value="SUBMITTED">SUBMITTED</option>
              <option value="ACKNOWLEDGED">ACKNOWLEDGED</option>
            </Select>
            <label className="flex items-center gap-2 text-sm text-navy-800 cursor-pointer">
              <input
                type="checkbox"
                checked={overdueOnly}
                onChange={(e) => {
                  setOverdueOnly(e.target.checked);
                  setPage(1);
                }}
                className="h-4 w-4 rounded border-slate-300 text-teal-600"
              />
              <span>Overdue next supervision</span>
            </label>
          </div>

          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading supervisions...</p>
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No supervision records found."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
