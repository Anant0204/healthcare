import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Edit3,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import {
  addAuditFinding,
  fetchAuditActionPlans,
  fetchAuditById,
  signOffAudit,
  updateAudit,
  updateAuditFinding,
  deleteAudit,
} from '@/services/auditService';
import { getActionAgeInfo } from '@/utils/actionAge';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

function formatDate(v) {
  return v ? String(v).slice(0, 10) : '--';
}

function getSeverityVariant(sev) {
  if (sev === 'CRITICAL' || sev === 'HIGH') return 'danger';
  if (sev === 'MEDIUM') return 'warning';
  return 'neutral';
}

function getFindingStatusVariant(st) {
  if (st === 'RESOLVED') return 'teal';
  if (st === 'IN_PROGRESS') return 'warning';
  return 'danger';
}

export function AuditDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('audits:manage');
  const canManageActions = hasPermission('action_plans:manage');

  const [audit, setAudit] = useState(null);
  const [auditActions, setAuditActions] = useState([]);
  const [detailTab, setDetailTab] = useState('answers');
  const [signOffNotes, setSignOffNotes] = useState('');
  const [signingOff, setSigningOff] = useState(false);
  const [signOffOpen, setSignOffOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteAudit(id);
      navigate('/audits', { state: { successMessage: 'Audit deleted.' } });
    } catch (err) {
      setError(err.message || 'Unable to delete this audit.');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };
  const [successMsg, setSuccessMsg] = useState(location.state?.successMessage || '');

  // Status update confirmation
  const [confirmStatus, setConfirmStatus] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Add/Edit finding
  const [showAddFinding, setShowAddFinding] = useState(false);
  const [editingFindingId, setEditingFindingId] = useState(null);
  const [findingForm, setFindingForm] = useState({
    severity: 'MEDIUM',
    description: '',
    recommendation: '',
    status: 'OPEN',
  });
  const [findingErrors, setFindingErrors] = useState({});
  const [submittingFinding, setSubmittingFinding] = useState(false);

  const loadAudit = async () => {
    setLoading(true);
    setError('');
    try {
      const [data, actionsData] = await Promise.all([
        fetchAuditById(id),
        fetchAuditActionPlans(id).catch(() => []),
      ]);
      setAudit(data);
      setAuditActions(actionsData || []);
    } catch (err) {
      setError(err.message || 'Unable to load audit details.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOff = async (e) => {
    e.preventDefault();
    if (signingOff || isDemoMode) return;
    setSigningOff(true);
    setError('');
    setSuccessMsg('');
    try {
      await signOffAudit(id, { managerReviewNotes: signOffNotes.trim() });
      setSignOffNotes('');
      setSuccessMsg('Audit signed off by manager.');
      setSignOffOpen(false);
      await loadAudit();
    } catch (err) {
      setError(err.message || 'Unable to sign off audit.');
    } finally {
      setSigningOff(false);
    }
  };

  useEffect(() => {
    loadAudit();
  }, [id]);

  const handleStatusChange = async (targetStatus) => {
    if (updatingStatus || isDemoMode) return;
    setUpdatingStatus(true);
    setError('');
    setSuccessMsg('');
    try {
      await updateAudit(id, {
        status: targetStatus,
        ...(audit?.updatedAt ? { expectedUpdatedAt: audit.updatedAt } : {}),
      });
      setConfirmStatus('');
      setSuccessMsg(`Audit marked as ${targetStatus}.`);
      await loadAudit();
    } catch (err) {
      setConfirmStatus('');
      setError(err.message || 'Unable to update audit status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const openAddFinding = () => {
    setEditingFindingId(null);
    setFindingForm({ severity: 'MEDIUM', description: '', recommendation: '', status: 'OPEN' });
    setFindingErrors({});
    setShowAddFinding(true);
  };

  const openEditFinding = (f) => {
    setEditingFindingId(f.id);
    setFindingForm({
      severity: f.severity || 'MEDIUM',
      description: f.description || '',
      recommendation: f.recommendation || '',
      status: f.status || 'OPEN',
    });
    setFindingErrors({});
    setShowAddFinding(true);
  };

  const handleFindingSubmit = async (e) => {
    e.preventDefault();
    if (submittingFinding || isDemoMode) return;
    if (!findingForm.description.trim() || findingForm.description.trim().length < 5) {
      setFindingErrors({ description: 'Finding description must be at least 5 characters.' });
      return;
    }

    setSubmittingFinding(true);
    setError('');
    setSuccessMsg('');
    try {
      if (editingFindingId) {
        await updateAuditFinding(id, editingFindingId, {
          severity: findingForm.severity,
          description: findingForm.description.trim(),
          recommendation: findingForm.recommendation.trim() || null,
          status: findingForm.status,
        });
        setSuccessMsg('Audit finding updated.');
      } else {
        await addAuditFinding(id, {
          severity: findingForm.severity,
          description: findingForm.description.trim(),
          recommendation: findingForm.recommendation.trim() || null,
        });
        setSuccessMsg('Audit finding recorded.');
      }
      setShowAddFinding(false);
      setEditingFindingId(null);
      await loadAudit();
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setFindingErrors(mapped);
      setError(err.message || 'Unable to save audit finding.');
    } finally {
      setSubmittingFinding(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={audit ? audit.title : 'Audit Details'}
        description={audit ? `${audit.auditRef} • ${audit.auditType}` : 'Audit overview & findings'}
        badge={
          audit && (
            <div className="flex flex-wrap gap-2">
              <Badge variant="teal">{audit.status}</Badge>
              {audit.scoreSummary?.overall?.scorePercent !== null &&
                audit.scoreSummary?.overall?.scorePercent !== undefined && (
                  <Badge
                    variant={
                      Number(audit.scoreSummary.overall.scorePercent) >= 90
                        ? 'teal'
                        : Number(audit.scoreSummary.overall.scorePercent) >= 75
                          ? 'warning'
                          : 'danger'
                    }
                  >
                    Score: {audit.scoreSummary.overall.scorePercent}%
                  </Badge>
                )}
              {audit.signedOffAt && (
                <Badge variant="teal">
                  Signed off {String(audit.signedOffAt).slice(0, 10)}
                </Badge>
              )}
            </div>
          )
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/audits">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Audits</span>
              </Link>
            </Button>
            {audit && (
              <>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/audits/${audit.id}/conduct`}>
                    <ClipboardCheck className="h-4 w-4" />
                    <span>{audit.signedOffAt ? 'View Answers' : 'Conduct Audit'}</span>
                  </Link>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <Link to={`/audits/${audit.id}/report`}>
                    <Printer className="h-4 w-4" />
                    <span>View Report</span>
                  </Link>
                </Button>
              </>
            )}
            {canManage && !isDemoMode && audit && !audit.signedOffAt && (
              <>
                <Button size="sm" asChild>
                  <Link to={`/audits/${audit.id}/edit`}>
                    <Edit3 className="h-4 w-4" />
                    <span>Edit Audit</span>
                  </Link>
                </Button>
                {audit.status !== 'COMPLETED' && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setConfirmStatus('COMPLETED')}
                  >
                    Complete Audit
                  </Button>
                )}
              </>
            )}
            {canManage && !isDemoMode && audit && audit.status === 'PLANNED' && !audit.signedOffAt && !audit.findings?.length && (
              <Button variant="outline" size="sm" onClick={() => setConfirmDelete(true)} disabled={deleting}>
                <Trash2 className="h-4 w-4" />
                <span>Delete Audit</span>
              </Button>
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

      {confirmStatus && (
        <div
          role="dialog"
          aria-modal="true"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-amber-900">
            Mark audit <strong>{audit?.auditRef}</strong> as <strong>{confirmStatus}</strong>?
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmStatus('')}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => handleStatusChange(confirmStatus)}
              disabled={updatingStatus}
            >
              Confirm
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : audit ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Audit Summary</CardTitle>
              <CardDescription>
                Auditor: {audit.auditor ? `${audit.auditor.firstName} ${audit.auditor.lastName}` : '--'} • Audit Date: {formatDate(audit.auditDate)}
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">Service User Scope</p>
                {audit.serviceUser ? (
                  <Link
                    to={`/service-users/${audit.serviceUser.id}`}
                    className="text-teal-700 underline"
                  >
                    {audit.serviceUser.firstName} {audit.serviceUser.lastName} (
                    {audit.serviceUser.referenceCode})
                  </Link>
                ) : (
                  <p className="text-navy-900">Organization-wide</p>
                )}
              </div>
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">Completed At</p>
                <p className="text-navy-900">
                  {audit.completedAt ? new Date(audit.completedAt).toLocaleString() : '--'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs font-medium uppercase text-slate-500">Scope Summary</p>
                <p className="text-slate-700 whitespace-pre-line">{audit.scopeSummary || '--'}</p>
              </div>
            </CardContent>
          </Card>

          {audit.signedOffAt ? (
            <Card className="border-teal-200 bg-teal-50/40">
              <CardHeader>
                <CardTitle className="text-base">Manager Sign-Off</CardTitle>
              </CardHeader>
              <CardContent className="text-sm space-y-1">
                <p className="font-medium text-teal-800">
                  Signed off by{' '}
                  {audit.signedOffBy
                    ? `${audit.signedOffBy.firstName} ${audit.signedOffBy.lastName}`
                    : 'Manager'}{' '}
                  on {formatDate(audit.signedOffAt)}
                </p>
                <p className="text-slate-700">{audit.managerReviewNotes}</p>
              </CardContent>
            </Card>
          ) : (
            canManage &&
            !isDemoMode &&
            audit.status === 'COMPLETED' &&
            user?.id !== audit.auditorId && (
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Manager Review &amp; Sign-Off</CardTitle>
                  <CardDescription>
                    Review the completed audit and add your sign-off notes. Signed-off audits become read-only.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button size="sm" onClick={() => { setError(''); setSignOffOpen(true); }}>
                    Review &amp; Sign Off
                  </Button>
                  <Drawer
                    open={signOffOpen}
                    onClose={() => setSignOffOpen(false)}
                    busy={signingOff}
                    title="Manager Review & Sign-Off"
                    description="Signed-off audits become read-only."
                  >
                    {error && (
                      <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </div>
                    )}
                  <form onSubmit={handleSignOff} className="space-y-3">
                    <FormField id="audit-signoff-notes" label="Management Review Notes" required>
                      <Textarea
                        id="audit-signoff-notes"
                        rows={2}
                        value={signOffNotes}
                        onChange={(e) => setSignOffNotes(e.target.value)}
                        minLength={5}
                        maxLength={4000}
                        required
                        placeholder="Summarise manager review and sign-off..."
                      />
                    </FormField>
                    <Button type="submit" size="sm" disabled={signingOff}>
                      {signingOff ? 'Signing off...' : 'Sign Off Audit'}
                    </Button>
                  </form>
                  </Drawer>
                </CardContent>
              </Card>
            )
          )}

          <div role="tablist" aria-label="Audit detail sections" className="flex flex-wrap gap-2">
            {[
              { key: 'answers', label: `Answers (${audit.answers?.length || 0})` },
              { key: 'findings', label: `Findings (${audit.findings?.length || 0})` },
              { key: 'actions', label: `Action Plan (${auditActions.length})` },
            ].map((t) => (
              <Button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={detailTab === t.key}
                size="sm"
                variant={detailTab === t.key ? 'default' : 'outline'}
                onClick={() => setDetailTab(t.key)}
              >
                {t.label}
              </Button>
            ))}
          </div>

          {detailTab === 'answers' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Audit Answers ({audit.answers?.length || 0})</CardTitle>
                <CardDescription>Section scores and recorded evidence.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {audit.answers?.length ? (
                  audit.answers.map((ans, idx) => (
                    <div key={ans.id} className="rounded-lg border border-slate-200 p-3 text-sm space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-medium text-navy-900">
                          [{ans.sectionTitle}] {idx + 1}. {ans.questionText}
                        </p>
                        <Badge
                          variant={
                            ans.result === 'COMPLIANT'
                              ? 'teal'
                              : ans.result === 'NON_COMPLIANT'
                                ? 'danger'
                                : 'neutral'
                          }
                        >
                          {ans.result || 'UNANSWERED'}
                        </Badge>
                      </div>
                      {ans.evidence && <p className="text-xs text-slate-600">Evidence: {ans.evidence}</p>}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No questions recorded for this audit.</p>
                )}
              </CardContent>
            </Card>
          )}

          {detailTab === 'actions' && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Linked Action Plans ({auditActions.length})</CardTitle>
                <CardDescription>All corrective actions linked to this audit&apos;s findings.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2.5">
                {auditActions.length === 0 ? (
                  <p className="text-sm text-slate-500">No action plans linked to this audit yet.</p>
                ) : (
                  auditActions.map((ap) => {
                    const age = getActionAgeInfo(ap);
                    return (
                      <div
                        key={ap.id}
                        className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 text-sm sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Link to={`/action-plans/${ap.id}`} className="font-semibold text-teal-700 underline">
                              {ap.actionRef}: {ap.title}
                            </Link>
                            <Badge variant={ap.status === 'COMPLETED' ? 'teal' : 'neutral'}>{ap.status}</Badge>
                            <Badge variant={age.variant}>{age.label}</Badge>
                          </div>
                          <p className="text-xs text-slate-500">
                            Owner: {ap.owner ? `${ap.owner.firstName} ${ap.owner.lastName}` : '--'} • Due:{' '}
                            {formatDate(ap.dueDate)}
                          </p>
                        </div>
                        <Button size="sm" variant="outline" asChild>
                          <Link to={`/action-plans/${ap.id}`}>Open Action</Link>
                        </Button>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          )}

          {detailTab === 'findings' && (
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardList className="h-4 w-4 text-teal-700" />
                  <span>Audit Findings ({audit.findings?.length || 0})</span>
                </CardTitle>
                <CardDescription>
                  Sequential findings and linked corrective action plans.
                </CardDescription>
              </div>
              {canManage && !isDemoMode && !audit.signedOffAt && (
                <Button size="sm" onClick={openAddFinding}>
                  <Plus className="h-4 w-4" />
                  <span>Add Finding</span>
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <Drawer
                open={showAddFinding}
                onClose={() => setShowAddFinding(false)}
                busy={submittingFinding}
                title={editingFindingId ? 'Update Audit Finding' : 'Record Audit Finding'}
              >
                {error && (
                  <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {showAddFinding && (
                <form
                  onSubmit={handleFindingSubmit}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField id="findingSeverity" label="Severity" required>
                      <Select
                        id="findingSeverity"
                        value={findingForm.severity}
                        onChange={(e) =>
                          setFindingForm((p) => ({ ...p, severity: e.target.value }))
                        }
                      >
                        <option value="LOW">LOW</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HIGH">HIGH</option>
                        <option value="CRITICAL">CRITICAL</option>
                      </Select>
                    </FormField>
                    {editingFindingId && (
                      <FormField id="findingStatus" label="Status" required>
                        <Select
                          id="findingStatus"
                          value={findingForm.status}
                          onChange={(e) =>
                            setFindingForm((p) => ({ ...p, status: e.target.value }))
                          }
                        >
                          <option value="OPEN">OPEN</option>
                          <option value="IN_PROGRESS">IN_PROGRESS</option>
                          <option value="RESOLVED">RESOLVED</option>
                        </Select>
                      </FormField>
                    )}
                  </div>
                  <FormField
                    id="findingDesc"
                    label="Description"
                    required
                    error={findingErrors.description}
                  >
                    <Textarea
                      id="findingDesc"
                      rows={3}
                      value={findingForm.description}
                      onChange={(e) =>
                        setFindingForm((p) => ({ ...p, description: e.target.value }))
                      }
                    />
                  </FormField>
                  <FormField
                    id="findingRec"
                    label="Recommendation"
                    error={findingErrors.recommendation}
                  >
                    <Textarea
                      id="findingRec"
                      rows={2}
                      value={findingForm.recommendation}
                      onChange={(e) =>
                        setFindingForm((p) => ({ ...p, recommendation: e.target.value }))
                      }
                    />
                  </FormField>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAddFinding(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={submittingFinding}>
                      {submittingFinding
                        ? 'Saving...'
                        : editingFindingId
                          ? 'Save Finding'
                          : 'Add Finding'}
                    </Button>
                  </div>
                </form>
                )}
              </Drawer>

              {audit.findings?.length ? (
                <div className="space-y-3">
                  {audit.findings.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-semibold text-navy-900">
                            Finding #{f.findingNumber}
                          </span>
                          <Badge variant={getSeverityVariant(f.severity)}>{f.severity}</Badge>
                          <Badge variant={getFindingStatusVariant(f.status)}>{f.status}</Badge>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {canManageActions && !isDemoMode && (
                            <Button variant="outline" size="sm" asChild>
                              <Link
                                to={`/action-plans/new?sourceModule=AUDIT&auditId=${audit.id}&findingId=${f.id}`}
                              >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Action Plan</span>
                              </Link>
                            </Button>
                          )}
                          {canManage && !isDemoMode && (
                            <Button variant="ghost" size="sm" onClick={() => openEditFinding(f)}>
                              <Edit3 className="h-3.5 w-3.5" />
                              <span>Update</span>
                            </Button>
                          )}
                        </div>
                      </div>
                      <p className="text-sm text-navy-900">{f.description}</p>
                      {f.recommendation && (
                        <p className="text-xs text-slate-600">
                          <strong>Recommendation:</strong> {f.recommendation}
                        </p>
                      )}
                      {f.actionPlans?.length > 0 && (
                        <div className="border-t border-slate-200 pt-2 space-y-1">
                          <p className="text-xs font-semibold text-slate-600">
                            Linked Action Plans:
                          </p>
                          <div className="flex flex-wrap gap-2">
                            {f.actionPlans.map((ap) => (
                              <Link
                                key={ap.id}
                                to={`/action-plans/${ap.id}`}
                                className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                              >
                                <span className="font-mono">{ap.actionRef}</span>
                                <span>• {ap.status}</span>
                              </Link>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                  No findings recorded for this audit yet.
                </div>
              )}
            </CardContent>
          </Card>
          )}
        </>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this audit?"
        description="This planned audit and its answers will be permanently deleted."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

