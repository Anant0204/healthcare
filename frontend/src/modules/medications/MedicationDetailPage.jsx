import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, AlertCircle, CheckCircle2, Pill, FileEdit, Trash2 } from 'lucide-react';
import {
  addAdministrationCorrection,
  createMedicationReview,
  createMedicationStockCount,
  fetchMedicationById,
  fetchMedicationReviews,
  fetchMedicationStockCounts,
  recordMedicationAdministration,
  updateMedicationStatus,
  deleteMedication,
} from '@/services/medicationService';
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
import { toLocalDateTimeInput } from '@/utils/dateTime';

function getOutcomeVariant(outcome) {
  if (outcome === 'ADMINISTERED' || outcome === 'SELF_ADMINISTERED') return 'teal';
  if (outcome === 'REFUSED' || outcome === 'OMITTED') return 'danger';
  return 'warning';
}

export function MedicationDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { hasPermission, isDemoMode } = useAuth();

  const canManage = hasPermission('medication_records:manage');
  const canAdminister = hasPermission('medication_records:administer');
  const canCorrect = hasPermission('medication_records:correct');

  const [med, setMed] = useState(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      await deleteMedication(id);
      navigate('/medication-records', { state: { successMessage: 'Medication deleted.' } });
    } catch (err) {
      setError(err.message || 'Unable to delete this medication.');
      setDeleting(false);
      setConfirmDelete(false);
    }
  };
  const [success, setSuccess] = useState(location.state?.flash || '');

  const [marForm, setMarForm] = useState({
    administeredAt: toLocalDateTimeInput(),
    outcome: 'ADMINISTERED',
    outcomeReason: '',
    prnReason: '',
    escalationRequired: false,
    escalationNotes: '',
  });

  const [correctingId, setCorrectingId] = useState(null);
  const [marFormOpen, setMarFormOpen] = useState(false);
  const [correctionForm, setCorrectionForm] = useState({
    outcome: 'OMITTED',
    outcomeReason: '',
    correctionReason: '',
  });

  const [stockCounts, setStockCounts] = useState([]);
  const [stockFormOpen, setStockFormOpen] = useState(false);
  const [stockForm, setStockForm] = useState({
    quantityCounted: '',
    quantityExpected: '',
    discrepancyNote: '',
    nextCountDue: '',
  });

  const [reviews, setReviews] = useState([]);
  const [reviewFormOpen, setReviewFormOpen] = useState(false);
  const [reviewForm, setReviewForm] = useState({
    outcome: 'CONTINUE',
    notes: '',
    nextReviewDate: '',
  });

  const loadMedication = async () => {
    setLoading(true);
    setError('');
    try {
      const [data, stockList, reviewList] = await Promise.all([
        fetchMedicationById(id),
        fetchMedicationStockCounts(id).catch(() => []),
        fetchMedicationReviews(id).catch(() => []),
      ]);
      setMed(data);
      setStockCounts(stockList || []);
      setReviews(reviewList || []);
    } catch (err) {
      setError(err.message || 'Unable to load medication record.');
    } finally {
      setLoading(false);
    }
  };

  const handleRecordStockCount = async (e) => {
    e.preventDefault();
    if (isDemoMode || submitting) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await createMedicationStockCount(id, {
        quantityCounted: Number(stockForm.quantityCounted),
        quantityExpected: stockForm.quantityExpected !== '' ? Number(stockForm.quantityExpected) : null,
        discrepancyNote: stockForm.discrepancyNote || null,
        nextCountDue: stockForm.nextCountDue,
      });
      setStockFormOpen(false);
      setStockForm({ quantityCounted: '', quantityExpected: '', discrepancyNote: '', nextCountDue: '' });
      setSuccess('Stock count recorded.');
      await loadMedication();
    } catch (err) {
      setError(err.message || 'Unable to record stock count.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAddReview = async (e) => {
    e.preventDefault();
    if (isDemoMode || submitting) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await createMedicationReview(id, {
        outcome: reviewForm.outcome,
        notes: reviewForm.notes,
        nextReviewDate: reviewForm.nextReviewDate || null,
      });
      setReviewFormOpen(false);
      setReviewForm({ outcome: 'CONTINUE', notes: '', nextReviewDate: '' });
      setSuccess('Medication review added.');
      await loadMedication();
    } catch (err) {
      setError(err.message || 'Unable to add medication review.');
    } finally {
      setSubmitting(false);
    }
  };

  useEffect(() => {
    loadMedication();
  }, [id]);

  const handleStatusChange = async (status) => {
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      const updated = await updateMedicationStatus(id, status);
      setMed((prev) => ({ ...prev, ...updated }));
      setSuccess(`Medication status updated to ${status}.`);
    } catch (err) {
      setError(err.message || 'Unable to update medication status.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRecordMar = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await recordMedicationAdministration(id, {
        administeredAt: new Date(marForm.administeredAt).toISOString(),
        outcome: marForm.outcome,
        outcomeReason: marForm.outcomeReason || null,
        prnReason: med.isPrn ? marForm.prnReason : null,
        escalationRequired: marForm.escalationRequired,
        escalationNotes: marForm.escalationNotes || null,
      });
      setMarForm((prev) => ({
        ...prev,
        outcomeReason: '',
        prnReason: '',
        escalationRequired: false,
        escalationNotes: '',
      }));
      setSuccess('MAR administration recorded.');
      setMarFormOpen(false);
      await loadMedication();
    } catch (err) {
      setError(err.message || 'Unable to record MAR administration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCorrection = async (e) => {
    e.preventDefault();
    if (!correctingId) return;
    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await addAdministrationCorrection(correctingId, {
        outcome: correctionForm.outcome,
        outcomeReason: correctionForm.outcomeReason || null,
        correctionReason: correctionForm.correctionReason,
      });
      setCorrectingId(null);
      setCorrectionForm({ outcome: 'OMITTED', outcomeReason: '', correctionReason: '' });
      setSuccess('Append-only MAR correction recorded.');
      await loadMedication();
    } catch (err) {
      setError(err.message || 'Unable to record MAR correction.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading medication record...</p>;
  if (!med) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Medication record not found.'}
        </div>
        <Link to="/medication-records">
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
        title={`${med.medicationName} — ${med.dose}`}
        description={`Service User: ${med.serviceUser?.firstName} ${med.serviceUser?.lastName} (${med.serviceUser?.referenceCode}) · ${med.route} · ${med.frequency}`}
        badge={
          <div className="flex items-center gap-1.5">
            <Badge variant={med.status === 'ACTIVE' ? 'teal' : 'neutral'}>{med.status}</Badge>
            {med.isPrn && <Badge variant="warning">PRN</Badge>}
          </div>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/medication-records">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
            </Link>
            {canManage && med.status === 'ACTIVE' && (
              <Button variant="outline" size="sm" disabled={isDemoMode || submitting} onClick={() => handleStatusChange('ON_HOLD')}>
                Put On Hold
              </Button>
            )}
            {canManage && med.status === 'ON_HOLD' && (
              <Button variant="secondary" size="sm" disabled={isDemoMode || submitting} onClick={() => handleStatusChange('ACTIVE')}>
                Resume Active
              </Button>
            )}
            {canManage && med.status !== 'DISCONTINUED' && (
              <Button variant="outline" size="sm" disabled={isDemoMode || submitting} onClick={() => handleStatusChange('DISCONTINUED')}>
                Discontinue
              </Button>
            )}
            {canManage && !isDemoMode && !med.administrations?.length && stockCounts.length === 0 && reviews.length === 0 && (
              <Button variant="outline" size="sm" onClick={() => setConfirmDelete(true)} disabled={deleting}>
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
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

      {/* Record Administration */}
      <Drawer
        open={marFormOpen && canAdminister && med.status === 'ACTIVE'}
        onClose={() => setMarFormOpen(false)}
        busy={submitting}
        title="Record MAR Administration"
        description={`Captures an immutable snapshot of medication details (${med.medicationName}, ${med.dose}, ${med.route}).`}
      >
        {error && (
          <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
            <form onSubmit={handleRecordMar} className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField id="mar-time" label="Administration Time" required>
                  <Input
                    id="mar-time"
                    type="datetime-local"
                    value={marForm.administeredAt}
                    onChange={(e) => setMarForm({ ...marForm, administeredAt: e.target.value })}
                    disabled={isDemoMode || submitting}
                    required
                  />
                </FormField>

                <FormField id="mar-outcome" label="Outcome" required>
                  <Select
                    id="mar-outcome"
                    value={marForm.outcome}
                    onChange={(e) => setMarForm({ ...marForm, outcome: e.target.value })}
                    disabled={isDemoMode || submitting}
                  >
                    <option value="ADMINISTERED">Administered</option>
                    <option value="SELF_ADMINISTERED">Self Administered</option>
                    <option value="REFUSED">Refused</option>
                    <option value="OMITTED">Omitted</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                    <option value="OTHER">Other</option>
                  </Select>
                </FormField>
              </div>

              {['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(marForm.outcome) && (
                <FormField id="mar-reason" label="Reason for Refusal / Omission" required>
                  <Input
                    id="mar-reason"
                    value={marForm.outcomeReason}
                    onChange={(e) => setMarForm({ ...marForm, outcomeReason: e.target.value })}
                    disabled={isDemoMode || submitting}
                    required
                  />
                </FormField>
              )}

              {med.isPrn && (
                <FormField id="mar-prn" label="PRN Reason" required>
                  <Input
                    id="mar-prn"
                    value={marForm.prnReason}
                    onChange={(e) => setMarForm({ ...marForm, prnReason: e.target.value })}
                    disabled={isDemoMode || submitting}
                    required
                  />
                </FormField>
              )}

              <label className="flex items-center gap-2 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={marForm.escalationRequired}
                  onChange={(e) => setMarForm({ ...marForm, escalationRequired: e.target.checked })}
                  disabled={isDemoMode || submitting}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                <span>Escalation Required</span>
              </label>

              {marForm.escalationRequired && (
                <FormField id="mar-esc" label="Escalation Notes">
                  <Textarea
                    id="mar-esc"
                    value={marForm.escalationNotes}
                    onChange={(e) => setMarForm({ ...marForm, escalationNotes: e.target.value })}
                    disabled={isDemoMode || submitting}
                  />
                </FormField>
              )}

              <Button type="submit" variant="secondary" disabled={isDemoMode || submitting}>
                <Pill className="h-4 w-4" />
                <span>{isDemoMode ? 'Read-Only in Demo Mode' : 'Record MAR Entry'}</span>
              </Button>
            </form>
      </Drawer>

      {/* Administration History & Corrections */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Administration History ({med.administrations?.length || 0})</CardTitle>
            <CardDescription>Immutable MAR entries with append-only correction chains.</CardDescription>
          </div>
          {canAdminister && med.status === 'ACTIVE' && !isDemoMode && (
            <Button type="button" size="sm" onClick={() => { setError(''); setMarFormOpen(true); }}>
              + Record administration
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!med.administrations?.length ? (
            <p className="text-sm text-slate-500">No MAR entries recorded yet.</p>
          ) : (
            med.administrations.map((adm) => {
              const eff = adm.effectiveValues || adm;
              return (
                <div key={adm.id} className="rounded-lg border border-slate-200 p-4 space-y-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={getOutcomeVariant(eff.outcome)}>{eff.outcome}</Badge>
                      {adm.isCorrected && <Badge variant="neutral">Corrected</Badge>}
                      <span className="text-xs text-slate-500">
                        Snapshot: {adm.medicationNameSnapshot} · {adm.doseSnapshot} · {adm.routeSnapshot}
                      </span>
                    </div>
                    <span className="text-xs text-slate-500">
                      {new Date(adm.administeredAt).toLocaleString()}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600">
                    Recorded by: {adm.administeredBy?.firstName} {adm.administeredBy?.lastName}
                    {eff.outcomeReason ? ` · Reason: ${eff.outcomeReason}` : ''}
                    {eff.prnReason ? ` · PRN: ${eff.prnReason}` : ''}
                  </p>

                  {adm.corrections?.length > 0 && (
                    <div className="mt-2 space-y-1.5 border-l-2 border-amber-300 pl-3">
                      {adm.corrections.map((c) => (
                        <div key={c.id} className="text-xs text-slate-700">
                          <span className="font-semibold">Correction #{c.correctionNumber}:</span>{' '}
                          {c.previousValues?.outcome} → {c.correctedValues?.outcome} ({c.correctionReason}) ·{' '}
                          {c.correctedBy?.firstName} {c.correctedBy?.lastName}
                        </div>
                      ))}
                    </div>
                  )}

                  {canCorrect && (
                    <div className="pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={isDemoMode}
                        onClick={() => {
                          setCorrectingId(adm.id);
                          setCorrectionForm({
                            outcome: eff.outcome,
                            outcomeReason: eff.outcomeReason || '',
                            correctionReason: '',
                          });
                        }}
                      >
                        <FileEdit className="h-3.5 w-3.5" />
                        <span>Add Correction</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })
          )}

          <Drawer
            open={correctingId}
            onClose={() => setCorrectingId(null)}
            busy={submitting}
            title={'Append-only MAR Correction'}
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {correctingId && (
            <form onSubmit={handleSubmitCorrection} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField id="corr-out" label="Corrected Outcome" required>
                  <Select
                    id="corr-out"
                    value={correctionForm.outcome}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, outcome: e.target.value })}
                  >
                    <option value="ADMINISTERED">Administered</option>
                    <option value="SELF_ADMINISTERED">Self Administered</option>
                    <option value="REFUSED">Refused</option>
                    <option value="OMITTED">Omitted</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                    <option value="OTHER">Other</option>
                  </Select>
                </FormField>
                <FormField
                  id="corr-out-reason"
                  label="Outcome Reason (if applicable)"
                  required={['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(correctionForm.outcome)}
                >
                  <Input
                    id="corr-out-reason"
                    value={correctionForm.outcomeReason}
                    onChange={(e) => setCorrectionForm({ ...correctionForm, outcomeReason: e.target.value })}
                    required={['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(correctionForm.outcome)}
                  />
                </FormField>
              </div>
              <FormField id="corr-reason" label="Correction Reason" required>
                <Input
                  id="corr-reason"
                  value={correctionForm.correctionReason}
                  onChange={(e) => setCorrectionForm({ ...correctionForm, correctionReason: e.target.value })}
                  required
                />
              </FormField>
              <div className="flex gap-2">
                <Button type="submit" variant="default" size="sm" disabled={isDemoMode || submitting}>
                  Save Correction
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setCorrectingId(null)}>
                  Cancel
                </Button>
              </div>
            </form>
            )}
          </Drawer>
        </CardContent>
      </Card>

      {/* Stock Count */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Stock Count ({stockCounts.length})</CardTitle>
            <CardDescription>
              {stockCounts[0]
                ? `Last counted: ${String(stockCounts[0].countedAt).slice(0, 10)} (Qty: ${stockCounts[0].quantityCounted}) • Next due: ${String(stockCounts[0].nextCountDue).slice(0, 10)}`
                : 'No stock counts recorded yet.'}
            </CardDescription>
          </div>
          {(canAdminister || canManage) && !isDemoMode && (
            <Button type="button" size="sm" onClick={() => { setError(''); setStockFormOpen(true); }}>
              + Record count
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <Drawer
            open={stockFormOpen && (canAdminister || canManage) && !isDemoMode}
            onClose={() => setStockFormOpen(false)}
            busy={submitting}
            title={'Record Stock Count'}
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {stockFormOpen && (canAdminister || canManage) && !isDemoMode && (
            <form onSubmit={handleRecordStockCount} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField id="stock-counted" label="Quantity Counted" required>
                  <Input
                    id="stock-counted"
                    type="number"
                    min={0}
                    value={stockForm.quantityCounted}
                    onChange={(e) => setStockForm((p) => ({ ...p, quantityCounted: e.target.value }))}
                    required
                  />
                </FormField>
                <FormField id="stock-expected" label="Expected Quantity">
                  <Input
                    id="stock-expected"
                    type="number"
                    min={0}
                    value={stockForm.quantityExpected}
                    onChange={(e) => setStockForm((p) => ({ ...p, quantityExpected: e.target.value }))}
                  />
                </FormField>
                <FormField id="stock-due" label="Next Count Due" required>
                  <Input
                    id="stock-due"
                    type="date"
                    value={stockForm.nextCountDue}
                    onChange={(e) => setStockForm((p) => ({ ...p, nextCountDue: e.target.value }))}
                    required
                  />
                </FormField>
              </div>
              <FormField
                id="stock-note"
                label="Discrepancy Note"
                required={
                  stockForm.quantityExpected !== '' &&
                  stockForm.quantityCounted !== '' &&
                  Number(stockForm.quantityCounted) !== Number(stockForm.quantityExpected)
                }
              >
                <Textarea
                  id="stock-note"
                  rows={2}
                  value={stockForm.discrepancyNote}
                  onChange={(e) => setStockForm((p) => ({ ...p, discrepancyNote: e.target.value }))}
                  placeholder="Required if counted quantity differs from expected quantity..."
                  required={
                    stockForm.quantityExpected !== '' &&
                    stockForm.quantityCounted !== '' &&
                    Number(stockForm.quantityCounted) !== Number(stockForm.quantityExpected)
                  }
                />
              </FormField>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Stock Count'}
              </Button>
            </form>
            )}
          </Drawer>

          {stockCounts.length === 0 ? (
            <p className="text-sm text-slate-500">No stock count history recorded.</p>
          ) : (
            <div className="space-y-2.5">
              {stockCounts.map((sc) => {
                const hasDiscrepancy =
                  sc.quantityExpected !== null &&
                  sc.quantityExpected !== undefined &&
                  sc.quantityCounted !== sc.quantityExpected;
                return (
                  <div key={sc.id} className="rounded-lg border border-slate-200 p-3 text-sm space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-navy-900">
                          Counted: {sc.quantityCounted}
                          {sc.quantityExpected !== null && sc.quantityExpected !== undefined
                            ? ` / Expected: ${sc.quantityExpected}`
                            : ''}
                        </span>
                        {hasDiscrepancy && <Badge variant="danger">Discrepancy</Badge>}
                      </div>
                      <span className="text-xs text-slate-500">
                        {String(sc.countedAt).slice(0, 10)} • Next due: {String(sc.nextCountDue).slice(0, 10)}
                      </span>
                    </div>
                    {sc.discrepancyNote && <p className="text-xs text-red-700">{sc.discrepancyNote}</p>}
                    {sc.countedBy && (
                      <p className="text-xs text-slate-500">
                        Counted by {sc.countedBy.firstName} {sc.countedBy.lastName}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Medication Reviews */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Reviews ({reviews.length})</CardTitle>
            <CardDescription>Clinical medication review history and next review dates.</CardDescription>
          </div>
          {canManage && !isDemoMode && (
            <Button type="button" size="sm" onClick={() => { setError(''); setReviewFormOpen(true); }}>
              + Add review
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <Drawer
            open={reviewFormOpen && canManage && !isDemoMode}
            onClose={() => setReviewFormOpen(false)}
            busy={submitting}
            title={'Add Medication Review'}
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {reviewFormOpen && canManage && !isDemoMode && (
            <form onSubmit={handleAddReview} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <FormField id="rev-outcome" label="Review Outcome" required>
                  <Select
                    id="rev-outcome"
                    value={reviewForm.outcome}
                    onChange={(e) => setReviewForm((p) => ({ ...p, outcome: e.target.value }))}
                  >
                    <option value="CONTINUE">Continue</option>
                    <option value="CHANGE">Change</option>
                    <option value="STOP">Stop</option>
                  </Select>
                </FormField>
                <FormField id="rev-next" label="Next Review Date">
                  <Input
                    id="rev-next"
                    type="date"
                    value={reviewForm.nextReviewDate}
                    onChange={(e) => setReviewForm((p) => ({ ...p, nextReviewDate: e.target.value }))}
                  />
                </FormField>
              </div>
              <FormField id="rev-notes" label="Review Notes" hint="At least 3 characters" required>
                <Textarea
                  id="rev-notes"
                  rows={2}
                  value={reviewForm.notes}
                  onChange={(e) => setReviewForm((p) => ({ ...p, notes: e.target.value }))}
                  minLength={3}
                  maxLength={2000}
                  required
                />
              </FormField>
              <Button type="submit" size="sm" disabled={submitting}>
                {submitting ? 'Saving...' : 'Save Review'}
              </Button>
            </form>
            )}
          </Drawer>

          {reviews.length === 0 ? (
            <p className="text-sm text-slate-500">No medication reviews recorded yet.</p>
          ) : (
            <div className="space-y-2.5">
              {reviews.map((rev) => (
                <div key={rev.id} className="rounded-lg border border-slate-200 p-3 text-sm space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={rev.outcome === 'CONTINUE' ? 'teal' : rev.outcome === 'CHANGE' ? 'warning' : 'danger'}>
                      {rev.outcome}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      Reviewed: {String(rev.reviewedAt).slice(0, 10)}
                      {rev.nextReviewDate ? ` • Next review: ${String(rev.nextReviewDate).slice(0, 10)}` : ''}
                    </span>
                  </div>
                  <p className="text-slate-700">{rev.notes}</p>
                  {rev.reviewedBy && (
                    <p className="text-xs text-slate-500">
                      Reviewed by {rev.reviewedBy.firstName} {rev.reviewedBy.lastName}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete this medication?"
        description="This medication has no MAR, stock or review records. It will be permanently deleted."
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  );
}

