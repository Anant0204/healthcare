import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle2, Printer, Send, Trash2 } from 'lucide-react';
import {
  fetchKeyWorkerReportById,
  reviewKeyWorkerReport,
  submitKeyWorkerReport,
  updateKeyWorkerReport,
  deleteKeyWorkerReport,
} from '@/services/keyWorkerReportService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';

export function KeyWorkerReportDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { hasPermission, isDemoMode } = useAuth();
  const canWrite = hasPermission('daily_care_notes:create');
  const canReview = hasPermission('care_plans:edit');

  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [warning] = useState(location.state?.warningMessage || '');
  const [success, setSuccess] = useState('');
  const [saving, setSaving] = useState(false);

  const [editMode, setEditMode] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [editForm, setEditForm] = useState({});
  const [reviewNotes, setReviewNotes] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchKeyWorkerReportById(id);
      setReport(data);
      setEditForm({
        healthAndWellbeing: data.healthAndWellbeing || '',
        activitiesAndInterests: data.activitiesAndInterests || '',
        familyAndRelationships: data.familyAndRelationships || '',
        goalsProgress: data.goalsProgress || '',
        concerns: data.concerns || '',
        nextSteps: data.nextSteps || '',
      });
    } catch (err) {
      setError(err.message || 'Unable to load key worker report.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!canWrite || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await updateKeyWorkerReport(id, editForm);
      setEditMode(false);
      setSuccess('Report updated.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to update report.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async () => {
    if (!canWrite || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await submitKeyWorkerReport(id);
      setSuccess('Report submitted for manager review.');
      await load();
    } catch (err) {
      setError(err.message || 'Unable to submit report.');
    } finally {
      setSaving(false);
    }
  };

  const handleReview = async (e) => {
    e.preventDefault();
    if (!canReview || isDemoMode || saving) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      await reviewKeyWorkerReport(id, { reviewNotes: reviewNotes.trim() || null });
      setSuccess('Report reviewed and locked.');
      setReviewOpen(false);
      await load();
    } catch (err) {
      setError(err.message || 'Unable to review report.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteKeyWorkerReport(id);
      navigate('/key-worker-reports', { state: { successMessage: 'Report draft deleted.' } });
    } catch (err) {
      setConfirmDelete(false);
      setError(err.message || 'Unable to delete draft.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <style>
        {`@media print { aside, header, nav, .no-print { display: none !important; } }`}
      </style>

      <PageHeader
        title={
          report?.serviceUser
            ? `Key Worker Report — ${report.serviceUser.firstName} ${report.serviceUser.lastName}`
            : 'Key Worker Report'
        }
        description={
          report
            ? `Period: ${String(report.periodStart).slice(0, 10)} to ${String(report.periodEnd).slice(0, 10)} · Key Worker: ${report.keyWorker?.firstName} ${report.keyWorker?.lastName}`
            : 'Periodic key worker report'
        }
        badge={report && <Badge variant="teal">{report.status}</Badge>}
        actions={
          <div className="no-print flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/key-worker-reports">
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Link>
            </Button>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              <span>Print</span>
            </Button>
            {report?.status === 'SUBMITTED' && canReview && !isDemoMode && (
              <Button size="sm" onClick={() => { setError(''); setReviewOpen(true); }}>
                <CheckCircle2 className="h-4 w-4" />
                <span>Review Report</span>
              </Button>
            )}
            {canWrite && !isDemoMode && report?.status === 'DRAFT' && (
              <>
                <Button variant="outline" size="sm" onClick={() => { setError(''); setEditMode(true); }}>
                  Edit Draft
                </Button>
                <Button size="sm" onClick={handleSubmit} disabled={saving}>
                  <Send className="h-4 w-4" />
                  <span>Submit</span>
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
        <div role="status" className="no-print flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {warning && (
        <div role="status" className="no-print flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{warning}</span>
        </div>
      )}

      {error && (
        <div role="alert" className="no-print flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : report ? (
        <>
          <Drawer
            open={editMode && report.status === 'DRAFT'}
            onClose={() => setEditMode(false)}
            busy={saving}
            title="Edit Draft Report"
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
                <form onSubmit={handleSaveEdit} className="space-y-4">
                  <FormField id="ed-hw" label="Health & Wellbeing" required>
                    <Textarea
                      id="ed-hw"
                      rows={3}
                      value={editForm.healthAndWellbeing}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, healthAndWellbeing: e.target.value }))
                      }
                      required
                    />
                  </FormField>
                  <FormField id="ed-act" label="Activities & Interests">
                    <Textarea
                      id="ed-act"
                      rows={2}
                      value={editForm.activitiesAndInterests}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, activitiesAndInterests: e.target.value }))
                      }
                    />
                  </FormField>
                  <FormField id="ed-fam" label="Family & Relationships">
                    <Textarea
                      id="ed-fam"
                      rows={2}
                      value={editForm.familyAndRelationships}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, familyAndRelationships: e.target.value }))
                      }
                    />
                  </FormField>
                  <FormField id="ed-goals" label="Goals Progress">
                    <Textarea
                      id="ed-goals"
                      rows={2}
                      value={editForm.goalsProgress}
                      onChange={(e) =>
                        setEditForm((p) => ({ ...p, goalsProgress: e.target.value }))
                      }
                    />
                  </FormField>
                  <FormField id="ed-con" label="Concerns">
                    <Textarea
                      id="ed-con"
                      rows={2}
                      value={editForm.concerns}
                      onChange={(e) => setEditForm((p) => ({ ...p, concerns: e.target.value }))}
                    />
                  </FormField>
                  <FormField id="ed-next" label="Next Steps">
                    <Textarea
                      id="ed-next"
                      rows={2}
                      value={editForm.nextSteps}
                      onChange={(e) => setEditForm((p) => ({ ...p, nextSteps: e.target.value }))}
                    />
                  </FormField>
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Changes'}
                  </Button>
                </form>
          </Drawer>

            <Card>
              <CardHeader>
                <CardTitle>Report Summary</CardTitle>
                <CardDescription>
                  {report.serviceUser?.referenceCode} · Status: {report.status}
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase text-slate-500">
                    Health &amp; Wellbeing
                  </p>
                  <p className="mt-1 whitespace-pre-line text-navy-900">
                    {report.healthAndWellbeing}
                  </p>
                </div>
                {report.activitiesAndInterests && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">
                      Activities &amp; Interests
                    </p>
                    <p className="mt-1 whitespace-pre-line text-slate-700">
                      {report.activitiesAndInterests}
                    </p>
                  </div>
                )}
                {report.familyAndRelationships && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">
                      Family &amp; Relationships
                    </p>
                    <p className="mt-1 whitespace-pre-line text-slate-700">
                      {report.familyAndRelationships}
                    </p>
                  </div>
                )}
                {report.goalsProgress && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Goals Progress</p>
                    <p className="mt-1 whitespace-pre-line text-slate-700">
                      {report.goalsProgress}
                    </p>
                  </div>
                )}
                {report.concerns && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Concerns</p>
                    <p className="mt-1 whitespace-pre-line text-slate-700">{report.concerns}</p>
                  </div>
                )}
                {report.nextSteps && (
                  <div>
                    <p className="text-xs font-semibold uppercase text-slate-500">Next Steps</p>
                    <p className="mt-1 whitespace-pre-line text-slate-700">{report.nextSteps}</p>
                  </div>
                )}
              </CardContent>
            </Card>

          <Drawer
            open={reviewOpen && report.status === 'SUBMITTED' && canReview && !isDemoMode}
            onClose={() => setReviewOpen(false)}
            busy={saving}
            title="Manager Review"
            description="Reviewing this report marks it as REVIEWED and locks it from further edits."
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
                <form onSubmit={handleReview} className="space-y-3">
                  <FormField id="rev-notes" label="Review Notes (Optional)">
                    <Textarea
                      id="rev-notes"
                      rows={3}
                      value={reviewNotes}
                      onChange={(e) => setReviewNotes(e.target.value)}
                      placeholder="Add sign-off notes or follow-up guidance..."
                    />
                  </FormField>
                  <Button type="submit" disabled={saving}>
                    {saving ? 'Reviewing...' : 'Approve & Lock Report'}
                  </Button>
                </form>
          </Drawer>

          {report.status === 'REVIEWED' && (
            <Card>
              <CardHeader>
                <CardTitle>Manager Review (Locked)</CardTitle>
                <CardDescription>
                  Reviewed by {report.reviewedBy?.firstName} {report.reviewedBy?.lastName} on{' '}
                  {report.reviewedAt ? new Date(report.reviewedAt).toLocaleString() : '--'}
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-slate-700">
                {report.reviewNotes || 'No review notes recorded.'}
              </CardContent>
            </Card>
          )}

          <div className="no-print">
            <AttachmentsPanel
              entityType="KEY_WORKER_REPORT"
              entityId={report.id}
              title="Supporting Documents"
              canEdit={(canWrite || canReview) && report.status !== 'REVIEWED' && !isDemoMode}
            />
          </div>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Report Draft"
        description="This draft report and its supporting documents will be permanently deleted."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}
