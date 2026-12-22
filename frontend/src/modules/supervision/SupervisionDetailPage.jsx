import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Send, Trash2 } from 'lucide-react';
import {
  acknowledgeSupervision,
  fetchSupervisionById,
  submitSupervision,
  updateSupervision,
  deleteSupervision,
} from '@/services/supervisionService';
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
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';

export function SupervisionDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { user, hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('staff_records:manage');

  const [record, setRecord] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning] = useState(location.state?.warningMessage || '');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [pendingFiles, setPendingFiles] = useState([]);
  const [filesVersion, setFilesVersion] = useState(0);

  const [hasRead, setHasRead] = useState(false);
  const [ackOpen, setAckOpen] = useState(false);
  const [staffAgrees, setStaffAgrees] = useState(true);
  const [staffComments, setStaffComments] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchSupervisionById(id);
      setRecord(data);
      setEditForm({
        location: data.location || '',
        wellbeing: data.wellbeing || '',
        performance: data.performance || '',
        trainingNeeds: data.trainingNeeds || '',
        discussionNotes: data.discussionNotes || '',
        agreedActions: data.agreedActions || '',
        outcome: data.outcome || '',
        nextSessionDue: data.nextSessionDue ? String(data.nextSessionDue).slice(0, 10) : '',
      });
    } catch (err) {
      setError(err.message || 'Unable to load supervision record.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const isOwner = Boolean(record?.staffProfile?.userId && record.staffProfile.userId === user?.id);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!canManage || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateSupervision(id, {
        ...editForm,
        outcome: editForm.outcome || null,
        nextSessionDue: editForm.nextSessionDue || null,
      });
      const upload = await uploadPendingFiles({
        files: pendingFiles,
        entityType: 'SUPERVISION',
        entityId: id,
        category: 'GENERAL',
      });
      setPendingFiles([]);
      setFilesVersion((v) => v + 1);
      if (!upload.ok) {
        setError(`Supervision updated, but the file could not be uploaded: ${upload.error}`);
      }
      setEditMode(false);
      setSuccess('Supervision updated.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to update supervision.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!canManage || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await submitSupervision(id);
      setSuccess('Supervision submitted for staff acknowledgement.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to submit supervision.');
    } finally {
      setSaving(false);
    }
  };

  const handleAcknowledge = async (e) => {
    e.preventDefault();
    if (!isOwner || isDemoMode || saving || !hasRead) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await acknowledgeSupervision(id, {
        hasRead: true,
        staffAgrees,
        staffComments: staffComments.trim() || null,
      });
      setSuccess('Supervision acknowledged.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to acknowledge supervision.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteSupervision(id);
      navigate(canManage ? '/supervisions' : '/my-supervisions', { state: { successMessage: 'Supervision draft deleted.' } });
    } catch (err) {
      setConfirmDelete(false);
      setError(err.message || 'Unable to delete draft.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          record
            ? `${record.sessionType.replaceAll('_', ' ')} — ${record.staffProfile?.firstName} ${record.staffProfile?.lastName}`
            : 'Supervision Details'
        }
        description={
          record
            ? `Session Date: ${String(record.sessionDate).slice(0, 10)} · Supervisor: ${record.supervisor?.firstName} ${record.supervisor?.lastName}`
            : 'Staff supervision and appraisal record'
        }
        badge={record && <Badge variant="teal">{record.status}</Badge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to={canManage ? '/supervisions' : '/my-supervisions'}>
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Link>
            </Button>
            {record?.status === 'SUBMITTED' && isOwner && !isDemoMode && (
              <Button size="sm" onClick={() => { setError(''); setAckOpen(true); }}>
                <CheckCircle2 className="h-4 w-4" />
                <span>Acknowledge</span>
              </Button>
            )}
            {canManage && !isDemoMode && record?.status === 'DRAFT' && (
              <>
                <Button variant="outline" size="sm" onClick={() => { setError(''); setEditMode(true); }}>
                  Edit Draft
                </Button>
                <Button size="sm" onClick={handleSubmit} disabled={saving}>
                  <Send className="h-4 w-4" />
                  <span>Submit for Acknowledgement</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() => setConfirmDelete(true)}
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete Draft</span>
                </Button>
              </>
            )}
          </div>
        }
      />

      {success && (
        <div role="status" className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {warning && (
        <div role="status" className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : record ? (
        <>
          {canManage && !record.staffProfile?.userId && record.status !== 'ACKNOWLEDGED' && (
            <div role="status" className="flex flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <span>
                  {record.staffProfile?.firstName} {record.staffProfile?.lastName} has no login linked, so they cannot see
                  or acknowledge this in My Supervisions.
                </span>
              </div>
              <Button variant="outline" size="sm" asChild>
                <Link to={`/staff-records/${record.staffProfile?.id}/edit`}>Link a login</Link>
              </Button>
            </div>
          )}
          <Drawer
            open={editMode && record.status === 'DRAFT'}
            onClose={() => setEditMode(false)}
            busy={saving}
            title="Edit Supervision Draft"
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
                <form onSubmit={handleSaveEdit} className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField id="ed-loc" label="Location">
                      <Input
                        id="ed-loc"
                        value={editForm.location}
                        onChange={(e) => setEditForm((p) => ({ ...p, location: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="ed-out" label="Outcome">
                      <Select
                        id="ed-out"
                        value={editForm.outcome}
                        onChange={(e) => setEditForm((p) => ({ ...p, outcome: e.target.value }))}
                      >
                        <option value="">Not set</option>
                        <option value="SATISFACTORY">Satisfactory</option>
                        <option value="IMPROVEMENT_NEEDED">Improvement Needed</option>
                        <option value="WARNING_ISSUED">Warning Issued</option>
                        <option value="NO_CONCERNS">No Concerns</option>
                      </Select>
                    </FormField>
                    <FormField id="ed-due" label="Next Supervision Due">
                      <Input
                        id="ed-due"
                        type="date"
                        value={editForm.nextSessionDue}
                        onChange={(e) =>
                          setEditForm((p) => ({ ...p, nextSessionDue: e.target.value }))
                        }
                      />
                    </FormField>
                  </div>
                  <FormField id="ed-notes" label="Discussion Notes" required>
                    <Textarea
                      id="ed-notes"
                      rows={4}
                      value={editForm.discussionNotes}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, discussionNotes: e.target.value }))
                      }
                      required
                    />
                  </FormField>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField id="ed-wellbeing" label="Wellbeing">
                      <Textarea
                        id="ed-wellbeing"
                        rows={2}
                        value={editForm.wellbeing}
                        onChange={(e) => setEditForm((p) => ({ ...p, wellbeing: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="ed-perf" label="Performance">
                      <Textarea
                        id="ed-perf"
                        rows={2}
                        value={editForm.performance}
                        onChange={(e) => setEditForm((p) => ({ ...p, performance: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="ed-train" label="Training Needs">
                      <Textarea
                        id="ed-train"
                        rows={2}
                        value={editForm.trainingNeeds}
                        onChange={(e) => setEditForm((p) => ({ ...p, trainingNeeds: e.target.value }))}
                      />
                    </FormField>
                  </div>
                  <FormField id="ed-actions" label="Agreed Actions">
                    <Textarea
                      id="ed-actions"
                      rows={2}
                      value={editForm.agreedActions}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, agreedActions: e.target.value }))
                      }
                    />
                  </FormField>
                  <PendingFilePicker
                    id="ed-pending-files"
                    label="Add reference documents"
                    multiple
                    files={pendingFiles}
                    onChange={setPendingFiles}
                    disabled={saving}
                    helperText="Optional. Uploaded when you save."
                  />
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </form>
          </Drawer>

            <Card>
              <CardHeader>
                <CardTitle>Session Summary</CardTitle>
              </CardHeader>
              <CardContent className="space-y-5 text-sm">
                <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {[
                    ['Location', record.location || '--'],
                    ['Outcome', record.outcome ? record.outcome.replaceAll('_', ' ') : '--'],
                    ['Next Due', record.nextSessionDue ? String(record.nextSessionDue).slice(0, 10) : '--'],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                      <dt className="text-xs font-semibold uppercase text-slate-500">{label}</dt>
                      <dd className="mt-0.5 font-medium text-navy-900">{value}</dd>
                    </div>
                  ))}
                </dl>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {[
                    ['Discussion Notes', record.discussionNotes],
                    ['Wellbeing', record.wellbeing],
                    ['Performance', record.performance],
                    ['Training Needs', record.trainingNeeds],
                    ['Agreed Actions', record.agreedActions],
                  ]
                    .filter(([, value]) => value)
                    .map(([label, value]) => (
                      <div key={label} className="rounded-lg border border-slate-200 p-3">
                        <p className="text-xs font-semibold uppercase text-slate-500">{label}</p>
                        <p className="mt-1 whitespace-pre-line break-words text-navy-900">{value}</p>
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>

          <Drawer
            open={ackOpen && record.status === 'SUBMITTED' && isOwner && !isDemoMode}
            onClose={() => setAckOpen(false)}
            busy={saving}
            title="Staff Acknowledgement Form"
            description="Please review this supervision record and submit your acknowledgement."
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
                <form onSubmit={handleAcknowledge} className="space-y-4">
                  <label className="flex items-center gap-2 text-sm font-medium text-navy-900 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={hasRead}
                      onChange={(e) => setHasRead(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-teal-600"
                      required
                    />
                    <span>I have read this record</span>
                  </label>

                  <div className="space-y-1.5">
                    <p className="text-sm font-medium text-navy-900">I agree with this record</p>
                    <div className="flex gap-4 text-sm">
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="staffAgrees"
                          checked={staffAgrees === true}
                          onChange={() => setStaffAgrees(true)}
                        />
                        <span>Yes</span>
                      </label>
                      <label className="flex items-center gap-2 cursor-pointer">
                        <input
                          type="radio"
                          name="staffAgrees"
                          checked={staffAgrees === false}
                          onChange={() => setStaffAgrees(false)}
                        />
                        <span>No</span>
                      </label>
                    </div>
                  </div>

                  <FormField id="ack-comments" label="Staff Comments (Optional)">
                    <Textarea
                      id="ack-comments"
                      rows={3}
                      value={staffComments}
                      onChange={(e) => setStaffComments(e.target.value)}
                      placeholder="Add any comments or points of disagreement..."
                    />
                  </FormField>

                  <Button type="submit" disabled={!hasRead || saving}>
                    {saving ? 'Submitting...' : 'Submit Acknowledgement'}
                  </Button>
                </form>
          </Drawer>

          {record.status === 'ACKNOWLEDGED' && (
            <Card>
              <CardHeader>
                <CardTitle>Staff Acknowledgement (Locked)</CardTitle>
                <CardDescription>
                  Acknowledged on{' '}
                  {record.acknowledgedAt ? new Date(record.acknowledgedAt).toLocaleString() : '--'}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <strong>Agrees with record:</strong> {record.staffAgrees ? 'Yes' : 'No'}
                </p>
                <p>
                  <strong>Staff comments:</strong> {record.staffComments || 'None'}
                </p>
              </CardContent>
            </Card>
          )}

          <AttachmentsPanel
            key={filesVersion}
            entityType="SUPERVISION"
            entityId={record.id}
            title="Documents (meeting notes, warnings, etc.)"
            canEdit={canManage && !isDemoMode}
          />
        </>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Supervision Draft"
        description="This draft supervision and its attached documents will be permanently deleted."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
