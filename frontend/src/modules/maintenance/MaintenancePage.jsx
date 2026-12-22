import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Eye, Plus, Trash2 } from 'lucide-react';
import {
  createMaintenanceRequest,
  deleteMaintenanceRequest,
  fetchMaintenanceRequests,
  updateMaintenanceRequest,
} from '@/services/maintenanceService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getPriorityVariant(priority) {
  if (priority === 'URGENT') return 'danger';
  if (priority === 'HIGH') return 'warning';
  return 'neutral';
}

function getStatusVariant(status) {
  if (status === 'COMPLETED') return 'teal';
  if (status === 'IN_PROGRESS') return 'warning';
  return 'neutral';
}

export function MaintenancePage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('compliance:manage');

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    location: '',
    description: '',
    priority: 'MEDIUM',
  });

  const [completingRow, setCompletingRow] = useState(null);
  const [completionNotes, setCompletionNotes] = useState('');
  const [updatingId, setUpdatingId] = useState('');
  const [viewRow, setViewRow] = useState(null);
  const [deleteRow, setDeleteRow] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMaintenanceRequests({ page, limit: 20, status: statusFilter });
      setItems(data.items || []);
      setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
    } catch (err) {
      setError(err.message || 'Unable to load maintenance requests.');
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!canManage || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await createMaintenanceRequest({
        title: form.title.trim(),
        location: form.location.trim() || null,
        description: form.description.trim(),
        priority: form.priority,
      });
      setForm({ title: '', location: '', description: '', priority: 'MEDIUM' });
      setShowForm(false);
      setSuccess('Maintenance request logged.');
      await load();
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Unable to create maintenance request.');
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (row, nextStatus) => {
    if (!canManage || isDemoMode || nextStatus === row.status) return;
    if (nextStatus === 'COMPLETED') {
      setCompletingRow(row);
      setCompletionNotes('');
      return;
    }
    setUpdatingId(row.id);
    setError('');
    setSuccess('');
    try {
      await updateMaintenanceRequest(row.id, { status: nextStatus });
      setSuccess('Maintenance status updated.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to update status.');
    } finally {
      setUpdatingId('');
    }
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    if (!completingRow || !canManage || isDemoMode) return;
    setUpdatingId(completingRow.id);
    setError('');
    setSuccess('');
    try {
      await updateMaintenanceRequest(completingRow.id, {
        status: 'COMPLETED',
        completionNotes: completionNotes.trim(),
      });
      setCompletingRow(null);
      setCompletionNotes('');
      setSuccess('Maintenance request marked as completed.');
      await load();
    } catch (err) {
      setError(err.details?.[0]?.message || err.message || 'Unable to complete request.');
    } finally {
      setUpdatingId('');
    }
  };

  const handleDelete = async () => {
    if (!deleteRow) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      await deleteMaintenanceRequest(deleteRow.id);
      setDeleteRow(null);
      setSuccess('Maintenance request deleted.');
      await load();
    } catch (err) {
      setDeleteRow(null);
      setError(err.message || 'Unable to delete maintenance request.');
    } finally {
      setDeleting(false);
    }
  };

  const columns = [
    {
      key: 'createdAt',
      header: 'Date',
      render: (row) => (row.createdAt ? String(row.createdAt).slice(0, 10) : '--'),
    },
    {
      key: 'title',
      header: 'Title',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500 line-clamp-2">{row.description}</p>
        </div>
      ),
    },
    {
      key: 'location',
      header: 'Location',
      render: (row) => row.location || '--',
    },
    {
      key: 'priority',
      header: 'Priority',
      render: (row) => <Badge variant={getPriorityVariant(row.priority)}>{row.priority}</Badge>,
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) =>
        canManage && !isDemoMode ? (
          <Select
            value={row.status}
            onChange={(e) => handleStatusChange(row, e.target.value)}
            disabled={updatingId === row.id}
            aria-label={`Status for ${row.title}`}
            className="min-w-[130px]"
          >
            <option value="OPEN">OPEN</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="COMPLETED">COMPLETED</option>
          </Select>
        ) : (
          <Badge variant={getStatusVariant(row.status)}>{row.status}</Badge>
        ),
    },
    {
      key: 'reportedBy',
      header: 'Reported By',
      render: (row) =>
        row.reportedBy ? `${row.reportedBy.firstName} ${row.reportedBy.lastName}` : '--',
    },
    {
      key: 'completedAt',
      header: 'Completed At',
      render: (row) => (
        <div>
          <p>{row.completedAt ? String(row.completedAt).slice(0, 10) : '--'}</p>
          {row.completionNotes && (
            <p className="text-xs text-slate-500">{row.completionNotes}</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setViewRow(row)}>
            <Eye className="h-3.5 w-3.5" />
            <span>View</span>
          </Button>
          {canManage && !isDemoMode && row.status === 'OPEN' && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() => setDeleteRow(row)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Maintenance Log"
        description="Log and track building, equipment, and facility maintenance requests."
        badge={<Badge variant="teal">{pagination.total} Requests</Badge>}
        actions={
          canManage &&
          !isDemoMode && (
            <Button size="sm" onClick={() => { setError(''); setShowForm(true); }}>
              <Plus className="h-4 w-4" />
              <span>New Request</span>
            </Button>
          )
        }
      />

      {success && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Drawer
        open={showForm && canManage && !isDemoMode}
        onClose={() => setShowForm(false)}
        busy={saving}
        title="New Maintenance Request"
        description="Report an issue or repair needed."
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleCreate} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField id="maint-title" label="Title" required>
                  <Input
                    id="maint-title"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Leaking tap in Room 4"
                    required
                  />
                </FormField>
                <FormField id="maint-loc" label="Location">
                  <Input
                    id="maint-loc"
                    value={form.location}
                    onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                    placeholder="e.g. Ground Floor Bathroom"
                  />
                </FormField>
                <FormField id="maint-prio" label="Priority">
                  <Select
                    id="maint-prio"
                    value={form.priority}
                    onChange={(e) => setForm((p) => ({ ...p, priority: e.target.value }))}
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="URGENT">URGENT</option>
                  </Select>
                </FormField>
              </div>
              <FormField id="maint-desc" label="Description" required>
                <Textarea
                  id="maint-desc"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  required
                />
              </FormField>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving ? 'Submitting...' : 'Submit Request'}
                </Button>
              </div>
            </form>
      </Drawer>

      <Drawer
        open={Boolean(completingRow)}
        onClose={() => setCompletingRow(null)}
        busy={Boolean(completingRow && updatingId === completingRow.id)}
        title={`Complete Request: ${completingRow?.title || ''}`}
        description="Enter completion notes to close this request."
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleCompleteSubmit} className="space-y-3">
              <FormField id="maint-notes" label="Completion Notes" required>
                <Textarea
                  id="maint-notes"
                  rows={2}
                  value={completionNotes}
                  onChange={(e) => setCompletionNotes(e.target.value)}
                  placeholder="Describe the repair or resolution..."
                  minLength={3}
                  required
                />
              </FormField>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCompletingRow(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={updatingId === completingRow?.id}>
                  Confirm Complete
                </Button>
              </div>
            </form>
      </Drawer>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Maintenance Log</CardTitle>
            <CardDescription>Filter by status or update progress.</CardDescription>
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="sm:w-44"
            aria-label="Filter by status"
          >
            <option value="">All Statuses</option>
            <option value="OPEN">OPEN</option>
            <option value="IN_PROGRESS">IN_PROGRESS</option>
            <option value="COMPLETED">COMPLETED</option>
          </Select>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="py-6 text-center text-sm text-slate-500">Loading maintenance log...</p>
          ) : (
            <ResponsiveTable
              columns={columns}
              data={items}
              emptyMessage="No maintenance requests found."
            />
          )}
        </CardContent>
      </Card>

      <Drawer
        open={Boolean(viewRow)}
        onClose={() => setViewRow(null)}
        size="md"
        title={viewRow?.title || 'Maintenance Request'}
      >
        {viewRow && (
          <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
            {[
              ['Status', viewRow.status],
              ['Priority', viewRow.priority],
              ['Location', viewRow.location || '--'],
              ['Reported', viewRow.createdAt ? String(viewRow.createdAt).slice(0, 10) : '--'],
              ['Reported By', viewRow.reportedBy ? `${viewRow.reportedBy.firstName} ${viewRow.reportedBy.lastName}` : '--'],
              ['Completed At', viewRow.completedAt ? String(viewRow.completedAt).slice(0, 10) : '--'],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold uppercase text-slate-500">{label}</dt>
                <dd className="mt-1 text-navy-900">{value}</dd>
              </div>
            ))}
            <div className="sm:col-span-2">
              <dt className="text-xs font-semibold uppercase text-slate-500">Description</dt>
              <dd className="mt-1 whitespace-pre-line text-navy-900">{viewRow.description || '--'}</dd>
            </div>
            {viewRow.completionNotes && (
              <div className="sm:col-span-2">
                <dt className="text-xs font-semibold uppercase text-slate-500">Completion Notes</dt>
                <dd className="mt-1 whitespace-pre-line text-navy-900">{viewRow.completionNotes}</dd>
              </div>
            )}
          </dl>
        )}
      </Drawer>

      <ConfirmDialog
        open={Boolean(deleteRow)}
        title="Delete Maintenance Request"
        description={`Delete "${deleteRow?.title || ''}"? Only open requests can be deleted.`}
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteRow(null)}
      />
    </div>
  );
}
