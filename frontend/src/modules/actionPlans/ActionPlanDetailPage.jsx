import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Trash2,
} from 'lucide-react';
import { deleteActionPlan, fetchActionPlanById, updateActionPlan } from '@/services/actionPlanService';
import { getActionAgeInfo } from '@/utils/actionAge';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

function formatDate(v) {
  return v ? String(v).slice(0, 10) : '--';
}

export function ActionPlanDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('action_plans:manage');

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState(location.state?.successMessage || '');
  const [confirmStatus, setConfirmStatus] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [updating, setUpdating] = useState(false);

  const loadPlan = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchActionPlanById(id);
      setPlan(data);
    } catch (err) {
      setError(err.message || 'Unable to load action plan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlan();
  }, [id]);

  const handleStatusUpdate = async (targetStatus) => {
    if (updating || isDemoMode) return;
    setUpdating(true);
    setError('');
    setSuccessMsg('');
    try {
      await updateActionPlan(id, {
        status: targetStatus,
        ...(plan?.updatedAt ? { expectedUpdatedAt: plan.updatedAt } : {}),
      });
      setConfirmStatus('');
      setSuccessMsg(`Action plan updated to ${targetStatus}.`);
      await loadPlan();
    } catch (err) {
      setConfirmStatus('');
      setError(err.message || 'Unable to update action plan status.');
    } finally {
      setUpdating(false);
    }
  };

  const ageInfo = plan ? getActionAgeInfo(plan) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title={plan ? plan.title : 'Action Plan'}
        description={plan ? `${plan.actionRef} • Source: ${plan.sourceModule}` : 'Action plan details'}
        badge={
          plan && (
            <div className="flex flex-wrap gap-2">
              <Badge variant="teal">{plan.status}</Badge>
              {ageInfo && <Badge variant={ageInfo.variant}>{ageInfo.label}</Badge>}
              <Badge variant={plan.priority === 'HIGH' ? 'danger' : 'warning'}>
                {plan.priority} Priority
              </Badge>
              {ageInfo?.overdue && <Badge variant="danger">Overdue</Badge>}
            </div>
          )
        }
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/action-plans">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Action Plans</span>
              </Link>
            </Button>
            {canManage && !isDemoMode && plan && (
              <>
                <Button size="sm" asChild>
                  <Link to={`/action-plans/${plan.id}/edit`}>
                    <Edit3 className="h-4 w-4" />
                    <span>Edit</span>
                  </Link>
                </Button>
                {plan.status !== 'COMPLETED' && (
                  <>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setConfirmStatus('COMPLETED')}
                    >
                      Mark Completed
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => setConfirmDelete(true)}
                    >
                      <Trash2 className="h-4 w-4" />
                      <span>Delete</span>
                    </Button>
                  </>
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

      {confirmStatus && (
        <div
          role="dialog"
          aria-modal="true"
          className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3"
        >
          <p className="text-sm text-amber-900">
            Mark action plan <strong>{plan?.actionRef}</strong> as <strong>{confirmStatus}</strong>?
          </p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => setConfirmStatus('')}>
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={() => handleStatusUpdate(confirmStatus)}
              disabled={updating}
            >
              Confirm
            </Button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : plan ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>Action Details</CardTitle>
              <CardDescription>
                Owner: {plan.owner ? `${plan.owner.firstName} ${plan.owner.lastName}` : '--'} • Due
                Date: {formatDate(plan.dueDate)}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div>
                <p className="text-xs font-medium uppercase text-slate-500">Description</p>
                <p className="mt-1 text-slate-800 whitespace-pre-line">{plan.description}</p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 pt-2 border-t border-slate-100">
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Completed At</p>
                  <p className="text-navy-900">
                    {plan.completedAt ? new Date(plan.completedAt).toLocaleString() : '--'}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Service User</p>
                  {plan.serviceUser ? (
                    <Link
                      to={`/service-users/${plan.serviceUser.id}`}
                      className="text-teal-700 underline"
                    >
                      {plan.serviceUser.firstName} {plan.serviceUser.lastName} (
                      {plan.serviceUser.referenceCode})
                    </Link>
                  ) : (
                    <p className="text-navy-900">Organization-wide</p>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Linked Source Record</CardTitle>
              <CardDescription>Source Module: {plan.sourceModule}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {plan.auditFinding?.audit && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <p className="font-semibold text-navy-900">
                    {plan.auditFinding.audit.auditRef} — Finding #{plan.auditFinding.findingNumber}
                  </p>
                  <p className="text-xs text-slate-600">{plan.auditFinding.audit.title}</p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/audits/${plan.auditFinding.audit.id}`}>
                      <span>Open Audit</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              )}

              {plan.complianceRecord && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <p className="font-semibold text-navy-900">
                    {plan.complianceRecord.complianceRef} ({plan.complianceRecord.scope})
                  </p>
                  <p className="text-xs text-slate-600">{plan.complianceRecord.title}</p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/compliance/${plan.complianceRecord.id}`}>
                      <span>Open Compliance Record</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              )}

              {plan.riskControlAction?.riskAssessment && (
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <p className="font-semibold text-navy-900">
                    {plan.riskControlAction.riskAssessment.assessmentRef}
                  </p>
                  <p className="text-xs text-slate-600">
                    {plan.riskControlAction.riskAssessment.title}
                  </p>
                  <Button variant="outline" size="sm" asChild>
                    <Link to={`/risk-assessments/${plan.riskControlAction.riskAssessment.id}`}>
                      <span>Open Risk Assessment</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </Link>
                  </Button>
                </div>
              )}

              {plan.sourceModule === 'GENERAL' && (
                <p className="text-xs text-slate-600">
                  General organizational or service-user action plan (no parent source record).
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Action Plan"
        description={`Delete action plan "${plan?.title || ''}" permanently?`}
        loading={updating}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setUpdating(true);
          setError('');
          try {
            await deleteActionPlan(plan.id);
            setConfirmDelete(false);
            navigate('/action-plans', {
              state: { successMessage: `Action plan ${plan.actionRef} deleted.` },
            });
          } catch (err) {
            setConfirmDelete(false);
            setError(err.message || 'Unable to delete action plan.');
          } finally {
            setUpdating(false);
          }
        }}
      />
    </div>
  );
}

