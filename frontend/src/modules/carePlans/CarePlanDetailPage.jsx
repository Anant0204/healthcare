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
  History,
  Trash2,
} from 'lucide-react';
import { fetchCarePlanById, updateCarePlanStatus, deleteCarePlan } from '@/services/carePlanService';
import { useAuth } from '@/hooks/useAuth';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CarePlanReviewForm } from './CarePlanReviewForm';

function getStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'UNDER_REVIEW') return 'warning';
  if (status === 'DRAFT') return 'default';
  return 'neutral';
}

export function CarePlanDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { hasPermission, isDemoMode } = useAuth();

  const canEdit = hasPermission('care_plans:edit');
  const canReview = hasPermission('care_plans:review');
  const canArchive = hasPermission('care_plans:archive');

  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteCarePlan(id);
      navigate('/care-plans', { state: { successMessage: 'Care plan deleted.' } });
    } catch (err) {
      setError(err.message || 'Unable to delete this care plan.');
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
        const data = await fetchCarePlanById(id);
        if (active) setPlan(data);
      } catch (err) {
        if (active) setError(err.message || 'Unable to load care plan.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleStatusChange = async (nextStatus) => {
    setError('');
    setSuccess('');
    setUpdatingStatus(true);
    try {
      const updated = await updateCarePlanStatus(id, nextStatus);
      setPlan(updated);
      setSuccess(`Care plan status updated to ${updated.status}.`);
    } catch (err) {
      setError(err.message || 'Unable to update status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading care plan...</p>;
  }

  if (!plan) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Care plan not found.'}
        </div>
        <Link to="/care-plans">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Care Plans</span>
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={plan.title}
        description={`Reference: ${plan.planReference} · Version ${plan.currentVersion} · Domain: ${plan.domain}`}
        badge={<Badge variant={getStatusVariant(plan.status)}>{plan.status}</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/care-plans">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
            </Link>

            {canReview && plan.status !== 'ARCHIVED' && !isDemoMode && (
              <Button variant="outline" size="sm" onClick={() => setReviewOpen(true)}>
                <History className="h-4 w-4" />
                <span>Record Review</span>
              </Button>
            )}

            {canEdit && plan.status !== 'ARCHIVED' && (
              <Link
                to={isDemoMode ? '#' : `/care-plans/${plan.id}/edit`}
                onClick={(e) => isDemoMode && e.preventDefault()}
              >
                <Button variant="default" size="sm" disabled={isDemoMode}>
                  <Pencil className="h-4 w-4" />
                  <span>Edit</span>
                </Button>
              </Link>
            )}

            {canArchive && plan.status === 'DRAFT' && (
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemoMode || updatingStatus}
                onClick={() => handleStatusChange('ACTIVE')}
              >
                <CheckCircle className="h-4 w-4" />
                <span>Activate</span>
              </Button>
            )}

            {canArchive && (plan.status === 'ACTIVE' || plan.status === 'UNDER_REVIEW') && (
              <Button
                variant="outline"
                size="sm"
                disabled={isDemoMode || updatingStatus}
                onClick={() => handleStatusChange('ARCHIVED')}
              >
                <Archive className="h-4 w-4" />
                <span>Archive</span>
              </Button>
            )}

            {canArchive && plan.status === 'ARCHIVED' && (
              <Button
                variant="secondary"
                size="sm"
                disabled={isDemoMode || updatingStatus}
                onClick={() => handleStatusChange('ACTIVE')}
              >
                <RotateCcw className="h-4 w-4" />
                <span>Restore Active</span>
              </Button>
            )}
            {canArchive && !isDemoMode && plan.status === 'DRAFT' && (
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

      {/* Plan Content */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Care Plan Details</CardTitle>
            <CardDescription>
              Service User:{' '}
              {plan.serviceUser
                ? `${plan.serviceUser.firstName} ${plan.serviceUser.lastName} (${plan.serviceUser.referenceCode})`
                : '--'}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div>
              <p className="text-xs font-medium text-slate-500">Summary</p>
              <p className="mt-1 whitespace-pre-line text-navy-900">{plan.summary}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Goals &amp; Outcomes</p>
              <p className="mt-1 whitespace-pre-line text-navy-900">{plan.goals}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Support Needs</p>
              <p className="mt-1 whitespace-pre-line text-navy-900">{plan.supportNeeds}</p>
            </div>
            {plan.preferences && (
              <div>
                <p className="text-xs font-medium text-slate-500">Personal Preferences</p>
                <p className="mt-1 whitespace-pre-line text-navy-900">{plan.preferences}</p>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Schedule &amp; Ownership</CardTitle>
            <CardDescription>Review dates and accountability.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div>
              <p className="text-xs font-medium text-slate-500">Lead Owner</p>
              <p className="text-navy-900">
                {plan.leadOwner ? `${plan.leadOwner.firstName} ${plan.leadOwner.lastName}` : '--'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Start Date</p>
              <p className="text-navy-900">{String(plan.startDate).slice(0, 10)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Next Review Date</p>
              <p className="text-navy-900 font-semibold">{String(plan.nextReviewDate).slice(0, 10)}</p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Last Reviewed</p>
              <p className="text-navy-900">
                {plan.lastReviewedAt ? new Date(plan.lastReviewedAt).toLocaleString() : 'Not yet reviewed'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-slate-500">Created By</p>
              <p className="text-navy-900">
                {plan.createdBy ? `${plan.createdBy.firstName} ${plan.createdBy.lastName}` : '--'}
              </p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Record Review */}
      {canReview && plan.status !== 'ARCHIVED' && (
        <CarePlanReviewForm
          open={reviewOpen}
          onClose={() => setReviewOpen(false)}
          carePlanId={plan.id}
          defaultNextReviewDate={String(plan.nextReviewDate).slice(0, 10)}
          onSuccess={(updated) => {
            setPlan(updated);
            setSuccess('Care plan review recorded.');
            setReviewOpen(false);
          }}
        />
      )}

      {/* Review & Version History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Review History ({plan.reviews?.length || 0})</CardTitle>
            <CardDescription>Append-only clinical and management reviews.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!plan.reviews?.length ? (
              <p className="text-sm text-slate-500">No reviews recorded yet.</p>
            ) : (
              plan.reviews.map((rev) => (
                <div key={rev.id} className="rounded-lg border border-slate-200 p-3 space-y-1 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="teal">{rev.outcome.replaceAll('_', ' ')}</Badge>
                    <span className="text-xs text-slate-500">
                      {new Date(rev.reviewedAt).toLocaleString()} · v{rev.resultingVersion}
                    </span>
                  </div>
                  <p className="text-navy-900">{rev.notes}</p>
                  <p className="text-xs text-slate-500">
                    Reviewed by {rev.reviewedBy?.firstName} {rev.reviewedBy?.lastName} · Next review:{' '}
                    {String(rev.nextReviewDate).slice(0, 10)}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Version History ({plan.versions?.length || 0})</CardTitle>
              <CardDescription>Immutable snapshots of each care plan revision.</CardDescription>
            </div>
            <History className="h-5 w-5 text-navy-700 shrink-0" aria-hidden="true" />
          </CardHeader>
          <CardContent className="space-y-3">
            {!plan.versions?.length ? (
              <p className="text-sm text-slate-500">No versions recorded.</p>
            ) : (
              plan.versions.map((ver) => (
                <div key={ver.id} className="rounded-lg border border-slate-200 p-3 space-y-1 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="neutral">Version {ver.versionNumber}</Badge>
                    <span className="text-xs text-slate-500">
                      {new Date(ver.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="font-medium text-navy-900">{ver.changeReason}</p>
                  <p className="text-xs text-slate-500">
                    Author: {ver.createdBy?.firstName} {ver.createdBy?.lastName}
                  </p>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      <AttachmentsPanel
        entityType="CARE_PLAN"
        entityId={plan.id}
        title="Pictures & Documents"
        canEdit={canEdit && plan.status !== 'ARCHIVED' && !isDemoMode}
      />

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this care plan?"
        description="This draft care plan and its attached files will be permanently deleted."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

