import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ListChecks,
  Trash2,
} from 'lucide-react';
import { deleteComplianceRecord, fetchComplianceById, updateComplianceRecord } from '@/services/complianceService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { listPathForCategory, nounForCategory } from './complianceCategories';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function formatDate(v) {
  return v ? String(v).slice(0, 10) : '--';
}

export function ComplianceDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('compliance:manage');

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState(location.state?.successMessage || '');
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [updating, setUpdating] = useState(false);

  const loadRecord = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchComplianceById(id);
      setRecord(data);
    } catch (err) {
      setError(err.message || 'Unable to load compliance record.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRecord();
  }, [id]);

  const handleMarkChecked = async () => {
    if (updating || isDemoMode) return;
    setUpdating(true);
    setError('');
    setSuccessMsg('');
    try {
      await updateComplianceRecord(id, {
        markChecked: true,
        ...(record?.updatedAt ? { expectedUpdatedAt: record.updatedAt } : {}),
      });
      setSuccessMsg('Compliance check timestamp recorded.');
      await loadRecord();
    } catch (err) {
      setError(err.message || 'Unable to record compliance check.');
    } finally {
      setUpdating(false);
    }
  };

  const handleArchive = async () => {
    if (updating || isDemoMode) return;
    setUpdating(true);
    setError('');
    setSuccessMsg('');
    try {
      await updateComplianceRecord(id, {
        status: 'ARCHIVED',
        ...(record?.updatedAt ? { expectedUpdatedAt: record.updatedAt } : {}),
      });
      setConfirmArchive(false);
      setSuccessMsg('Compliance record archived.');
      await loadRecord();
    } catch (err) {
      setError(err.message || 'Unable to archive compliance record.');
    } finally {
      setUpdating(false);
    }
  };

  const actionPlanColumns = [
    {
      key: 'actionRef',
      header: 'Ref',
      render: (row) => (
        <span className="font-mono text-xs font-semibold text-navy-900">{row.actionRef}</span>
      ),
    },
    { key: 'title', header: 'Action' },
    {
      key: 'owner',
      header: 'Owner',
      render: (row) => (row.owner ? `${row.owner.firstName} ${row.owner.lastName}` : '--'),
    },
    { key: 'dueDate', header: 'Due Date', render: (row) => formatDate(row.dueDate) },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant="neutral">{row.status}</Badge>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={record ? record.title : 'Compliance Record'}
        description={record ? `${record.complianceRef} • ${record.category}` : 'Compliance details'}
        badge={record && <Badge variant="teal">{record.status}</Badge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to={listPathForCategory(record?.category)}>
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Compliance</span>
              </Link>
            </Button>
            {canManage && !isDemoMode && record && (
              <>
                <Button variant="outline" size="sm" onClick={handleMarkChecked} disabled={updating}>
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Mark Checked</span>
                </Button>
                <Button size="sm" asChild>
                  <Link to={`/compliance/${record.id}/edit`}>
                    <Edit3 className="h-4 w-4" />
                    <span>Edit</span>
                  </Link>
                </Button>
                {record.status !== 'ARCHIVED' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmArchive(true)}
                  >
                    <Archive className="h-4 w-4" />
                    <span>Archive</span>
                  </Button>
                )}
                {record.category !== 'Complaints' && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete</span>
                  </Button>
                )}
              </>
            )}
          </div>
        }
      />

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {confirmArchive && (
        <div
          role="dialog"
          aria-modal="true"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-amber-900">
            Archive compliance record <strong>{record?.complianceRef}</strong>? Historical records are preserved.
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmArchive(false)}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleArchive} disabled={updating}>
              Confirm Archive
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : record ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Compliance Overview</CardTitle>
              <CardDescription>Scope: {record.scope}</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">Due Date</p>
                <p className="text-navy-900">{formatDate(record.dueDate)}</p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">Last Checked</p>
                <p className="text-navy-900">
                  {record.lastCheckedAt ? new Date(record.lastCheckedAt).toLocaleString() : '--'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">Owner</p>
                <p className="text-navy-900">
                  {record.ownerUser
                    ? `${record.ownerUser.firstName} ${record.ownerUser.lastName}`
                    : '--'}
                </p>
              </div>
              {record.staff && (
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Linked Staff</p>
                  <Link
                    to={`/staff-records/${record.staff.id}`}
                    className="text-teal-700 underline"
                  >
                    {record.staff.firstName} {record.staff.lastName} ({record.staff.employeeCode})
                  </Link>
                </div>
              )}
              {record.serviceUser && (
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Linked Service User</p>
                  <Link
                    to={`/service-users/${record.serviceUser.id}`}
                    className="text-teal-700 underline"
                  >
                    {record.serviceUser.firstName} {record.serviceUser.lastName} (
                    {record.serviceUser.referenceCode})
                  </Link>
                </div>
              )}
              <div className="sm:col-span-2 lg:col-span-3">
                <p className="text-xs font-medium uppercase text-slate-500">Description</p>
                <p className="text-slate-700 whitespace-pre-line">{record.description || '--'}</p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ListChecks className="h-4 w-4 text-teal-700" />
                <span>Linked Action Plans ({record.actionPlans?.length || 0})</span>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {record.actionPlans?.length ? (
                <ResponsiveTable columns={actionPlanColumns} data={record.actionPlans} />
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                  No action plans linked to this compliance record yet.
                </div>
              )}
            </CardContent>
          </Card>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Compliance Record"
        description={`Delete compliance record "${record?.title || ''}"? Records with linked action plans cannot be deleted.`}
        loading={updating}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setUpdating(true);
          setError('');
          try {
            await deleteComplianceRecord(record.id);
            setConfirmDelete(false);
            navigate(listPathForCategory(record.category), {
              state: { successMessage: `${nounForCategory(record.category)} ${record.complianceRef} deleted.` },
            });
          } catch (err) {
            setConfirmDelete(false);
            setError(err.message || 'Unable to delete compliance record.');
          } finally {
            setUpdating(false);
          }
        }}
      />
    </div>
  );
}

