import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Pencil,
  Archive,
  RotateCcw,
  CheckCircle,
  AlertCircle,
  CheckCircle2,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  addRiskControlAction,
  fetchRiskAssessmentById,
  fetchRiskOwners,
  updateRiskAssessmentStatus,
  updateRiskControlActionStatus,
  deleteRiskAssessment,
} from '@/services/riskAssessmentService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { RiskMatrix } from './RiskMatrix';
import { getRiskLevelVariant, riskLevelLabel } from '@/utils/riskMatrix';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';

function getStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'UNDER_REVIEW') return 'warning';
  if (status === 'DRAFT') return 'default';
  return 'neutral';
}

export function RiskAssessmentDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, hasPermission, isDemoMode } = useAuth();

  const canEdit = hasPermission('risk_assessments:edit');
  const canArchive = hasPermission('risk_assessments:archive');

  const [assessment, setAssessment] = useState(null);
  const [owners, setOwners] = useState([]);
  const [actionDesc, setActionDesc] = useState('');
  const [actionOwnerId, setActionOwnerId] = useState('');
  const [actionDueDate, setActionDueDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionFormOpen, setActionFormOpen] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteRiskAssessment(id);
      navigate('/risk-assessments', { state: { successMessage: 'Risk assessment deleted.' } });
    } catch (err) {
      setError(err.message || 'Unable to delete this risk assessment.');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };
  const [success, setSuccess] = useState(location.state?.flash || '');

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [data, ownerList] = await Promise.all([
          fetchRiskAssessmentById(id),
          canEdit ? fetchRiskOwners() : Promise.resolve([]),
        ]);
        if (!active) return;
        setAssessment(data);
        setOwners(ownerList);
        const defaultOwnerId = ownerList.some((o) => o.id === user?.id)
          ? user.id
          : ownerList[0]?.id || '';
        setActionOwnerId(defaultOwnerId);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load risk assessment.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, canEdit, user?.id]);

  const handleStatusChange = async (nextStatus) => {
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const updated = await updateRiskAssessmentStatus(id, nextStatus);
      setAssessment(updated);
      setSuccess(`Status updated to ${updated.status}.`);
    } catch (err) {
      setError(err.message || 'Unable to update status.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAction = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSaving(true);
    try {
      const updated = await addRiskControlAction(id, {
        description: actionDesc,
        ownerUserId: actionOwnerId,
        dueDate: actionDueDate || null,
      });
      setAssessment(updated);
      setActionDesc('');
      setActionDueDate('');
      setSuccess('Control action added.');
      setActionFormOpen(false);
    } catch (err) {
      setError(err.message || 'Unable to add control action.');
    } finally {
      setSaving(false);
    }
  };

  const handleActionStatus = async (actionId, status) => {
    setError('');
    setSuccess('');
    try {
      const updated = await updateRiskControlActionStatus(id, actionId, status);
      setAssessment(updated);
    } catch (err) {
      setError(err.message || 'Unable to update control action.');
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading risk assessment...</p>;
  if (!assessment) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Risk assessment not found.'}
        </div>
        <Link to="/risk-assessments">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={assessment.title}
        description={`Ref: ${assessment.assessmentRef} · Version ${assessment.currentVersion} · ${assessment.category}`}
        badge={
          <div className="flex items-center gap-2">
            <Badge variant={getRiskLevelVariant(assessment.riskLevel)}>{riskLevelLabel(assessment.riskLevel)}</Badge>
            <Badge variant={getStatusVariant(assessment.status)}>{assessment.status}</Badge>
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/risk-assessments">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
            </Link>
            {canEdit && assessment.status !== 'ARCHIVED' && (
              <Link
                to={isDemoMode ? '#' : `/risk-assessments/${assessment.id}/edit`}
                onClick={(e) => isDemoMode && e.preventDefault()}
              >
                <Button variant="default" size="sm" disabled={isDemoMode}>
                  <Pencil className="h-4 w-4" />
                  <span>Edit</span>
                </Button>
              </Link>
            )}
            {canArchive && assessment.status === 'DRAFT' && (
              <Button variant="secondary" size="sm" disabled={isDemoMode || saving} onClick={() => handleStatusChange('ACTIVE')}>
                <CheckCircle className="h-4 w-4" />
                <span>Activate</span>
              </Button>
            )}
            {canArchive && (assessment.status === 'ACTIVE' || assessment.status === 'UNDER_REVIEW') && (
              <Button variant="outline" size="sm" disabled={isDemoMode || saving} onClick={() => handleStatusChange('ARCHIVED')}>
                <Archive className="h-4 w-4" />
                <span>Archive</span>
              </Button>
            )}
            {canArchive && assessment.status === 'ARCHIVED' && (
              <Button variant="secondary" size="sm" disabled={isDemoMode || saving} onClick={() => handleStatusChange('ACTIVE')}>
                <RotateCcw className="h-4 w-4" />
                <span>Restore</span>
              </Button>
            )}
            {canArchive && !isDemoMode && assessment.status === 'DRAFT' && (
              <Button variant="outline" size="sm" onClick={() => setConfirmDelete(true)} disabled={deleting}>
                <Trash2 className="h-4 w-4" />
                <span>Delete Draft</span>
              </Button>
            )}
          </div>
        }
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Hazard &amp; Control Details</CardTitle>
            <CardDescription>
              Service User: {assessment.serviceUser?.firstName} {assessment.serviceUser?.lastName} ({assessment.serviceUser?.referenceCode})
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs font-medium text-slate-500">Hazard Description</p>
              <p className="mt-1 whitespace-pre-line text-navy-900">{assessment.hazardDescription}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Existing Control Measures</p>
              <p className="mt-1 whitespace-pre-line text-navy-900">{assessment.existingControls}</p>
            </div>
            {assessment.additionalControls && (
              <div>
                <p className="text-xs font-medium text-slate-500">Additional Controls</p>
                <p className="mt-1 whitespace-pre-line text-navy-900">{assessment.additionalControls}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ownership &amp; Schedule</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs font-medium text-slate-500">Responsible Assessor</p>
              <p className="text-navy-900">{assessment.responsibleUser?.firstName} {assessment.responsibleUser?.lastName}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Assessed Date</p>
              <p className="text-navy-900">{String(assessment.assessedDate).slice(0, 10)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Next Review Date</p>
              <p className="font-semibold text-navy-900">{String(assessment.nextReviewDate).slice(0, 10)}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {assessment.likelihoodScore && assessment.severityScore && (
        <Card>
          <CardHeader>
            <CardTitle>Risk Score: {assessment.riskScore}</CardTitle>
            <CardDescription>
              Likelihood {assessment.likelihoodScore} × Effect {assessment.severityScore}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RiskMatrix likelihood={assessment.likelihoodScore} effect={assessment.severityScore} />
          </CardContent>
        </Card>
      )}

      {/* Control Actions */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Risk Control Actions ({assessment.actions?.length || 0})</CardTitle>
            <CardDescription>Assigned mitigation actions and completion status.</CardDescription>
          </div>
          {canEdit && assessment.status !== 'ARCHIVED' && !isDemoMode && (
            <Button size="sm" onClick={() => { setError(''); setActionFormOpen(true); }}>
              <Plus className="h-4 w-4" />
              <span>Add Action</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <Drawer
            open={actionFormOpen}
            onClose={() => setActionFormOpen(false)}
            busy={saving}
            title="Add Control Action"
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            <form onSubmit={handleAddAction} className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:items-end">
              <FormField id="act-desc" label="Action Description" className="sm:col-span-2" required>
                <Input
                  id="act-desc"
                  value={actionDesc}
                  onChange={(e) => setActionDesc(e.target.value)}
                  disabled={isDemoMode || saving}
                  required
                />
              </FormField>
              <FormField id="act-owner" label="Owner" required>
                <Select
                  id="act-owner"
                  value={actionOwnerId}
                  onChange={(e) => setActionOwnerId(e.target.value)}
                  disabled={isDemoMode || saving}
                  required
                >
                  <option value="" disabled>
                    Select owner...
                  </option>
                  {owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.firstName} {o.lastName}
                    </option>
                  ))}
                </Select>
              </FormField>
              <div className="flex gap-2">
                <Input
                  type="date"
                  value={actionDueDate}
                  onChange={(e) => setActionDueDate(e.target.value)}
                  disabled={isDemoMode || saving}
                  aria-label="Action due date"
                />
                <Button type="submit" variant="secondary" disabled={isDemoMode || saving || !actionOwnerId}>
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </form>
          </Drawer>

          {!assessment.actions?.length ? (
            <p className="text-sm text-slate-500">No control actions recorded.</p>
          ) : (
            <div className="space-y-2">
              {assessment.actions.map((act) => (
                <div key={act.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-navy-900">{act.description}</p>
                    <p className="text-xs text-slate-500">
                      Owner: {act.ownerUser?.firstName} {act.ownerUser?.lastName}
                      {act.dueDate ? ` · Due: ${String(act.dueDate).slice(0, 10)}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={act.status === 'COMPLETED' ? 'teal' : 'neutral'}>{act.status}</Badge>
                    {canEdit && act.status !== 'COMPLETED' && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isDemoMode}
                        onClick={() => handleActionStatus(act.id, 'COMPLETED')}
                      >
                        Complete
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Version History */}
      <Card>
        <CardHeader>
          <CardTitle>Version History ({assessment.versions?.length || 0})</CardTitle>
          <CardDescription>Immutable snapshots of each assessment revision.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {assessment.versions?.map((ver) => (
            <div key={ver.id} className="rounded-lg border border-slate-200 p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="neutral">Version {ver.versionNumber}</Badge>
                <span className="text-xs text-slate-500">{new Date(ver.createdAt).toLocaleString()}</span>
              </div>
              <p className="mt-1 font-medium text-navy-900">{ver.changeReason}</p>
              <p className="text-xs text-slate-500">
                Author: {ver.createdBy?.firstName} {ver.createdBy?.lastName}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <AttachmentsPanel
        entityType="RISK_ASSESSMENT"
        entityId={assessment.id}
        title="Pictures & Documents"
        canEdit={canEdit && assessment.status !== 'ARCHIVED' && !isDemoMode}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this risk assessment?"
        description="This draft risk assessment and its attached files will be permanently deleted."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

