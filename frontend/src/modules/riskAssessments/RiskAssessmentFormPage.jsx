import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, AlertCircle, Loader2 } from 'lucide-react';
import {
  createRiskAssessment,
  fetchRiskAssessmentById,
  fetchRiskOwners,
  updateRiskAssessment,
} from '@/services/riskAssessmentService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { useAuth } from '@/hooks/useAuth';
import { getRiskLevelVariant, getRiskResult, riskLevelLabel } from '@/utils/riskMatrix';
import { RiskMatrix } from './RiskMatrix';
import { Badge } from '@/components/ui/badge';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';

const INITIAL_FORM = {
  assessmentRef: '',
  serviceUserId: '',
  category: 'Falls & Mobility',
  title: '',
  hazardDescription: '',
  likelihoodScore: '',
  severityScore: '',
  existingControls: '',
  additionalControls: '',
  responsibleUserId: '',
  assessedDate: new Date().toISOString().slice(0, 10),
  nextReviewDate: '',
  changeReason: '',
};

export function RiskAssessmentFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, isDemoMode } = useAuth();

  const [form, setForm] = useState(INITIAL_FORM);
  const [expectedVersion, setExpectedVersion] = useState(1);
  const [savedLevel, setSavedLevel] = useState('');
  const [serviceUsers, setServiceUsers] = useState([]);
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [pendingFiles, setPendingFiles] = useState([]);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [ownersList, suData, existing] = await Promise.all([
          fetchRiskOwners(),
          isEdit ? Promise.resolve({ items: [] }) : fetchServiceUsers({ status: 'ACTIVE', limit: 50 }),
          isEdit ? fetchRiskAssessmentById(id) : Promise.resolve(null),
        ]);
        if (!active) return;

        setOwners(ownersList);
        setServiceUsers(suData.items || []);

        if (existing) {
          setExpectedVersion(existing.currentVersion);
          setSavedLevel(existing.riskLevel);
          setForm({
            assessmentRef: existing.assessmentRef,
            serviceUserId: existing.serviceUserId,
            category: existing.category,
            title: existing.title,
            hazardDescription: existing.hazardDescription,
            likelihoodScore: existing.likelihoodScore || '',
            severityScore: existing.severityScore || '',
            existingControls: existing.existingControls,
            additionalControls: existing.additionalControls || '',
            responsibleUserId: existing.responsibleUserId,
            assessedDate: String(existing.assessedDate).slice(0, 10),
            nextReviewDate: String(existing.nextReviewDate).slice(0, 10),
            changeReason: '',
          });
        } else {
          setForm((prev) => ({
            ...prev,
            serviceUserId: suData.items?.[0]?.id || '',
            responsibleUserId: user?.id || ownersList[0]?.id || '',
          }));
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load risk assessment form.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEdit, user?.id]);

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (fieldErrors[key]) {
      setFieldErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const result = getRiskResult(form.likelihoodScore, form.severityScore);
  // Older assessments have no scores, so they can still be edited without choosing them.
  const scoresRequired = !isEdit || Boolean(form.likelihoodScore || form.severityScore);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    const scorePayload = result
      ? {
          likelihoodScore: Number(form.likelihoodScore),
          severityScore: Number(form.severityScore),
          riskLevel: result.level,
        }
      : {};
    setFieldErrors({});
    setSubmitting(true);
    try {
      const saved = isEdit
        ? await updateRiskAssessment(id, {
            expectedVersion,
            changeReason: form.changeReason,
            category: form.category,
            title: form.title,
            hazardDescription: form.hazardDescription,
            ...scorePayload,
            existingControls: form.existingControls,
            additionalControls: form.additionalControls || null,
            responsibleUserId: form.responsibleUserId,
            nextReviewDate: form.nextReviewDate,
          })
        : await createRiskAssessment({
            assessmentRef: form.assessmentRef,
            serviceUserId: form.serviceUserId,
            category: form.category,
            title: form.title,
            hazardDescription: form.hazardDescription,
            ...scorePayload,
            existingControls: form.existingControls,
            additionalControls: form.additionalControls || null,
            responsibleUserId: form.responsibleUserId,
            assessedDate: form.assessedDate,
            nextReviewDate: form.nextReviewDate,
          });

      const upload = await uploadPendingFiles({
        files: pendingFiles,
        entityType: 'RISK_ASSESSMENT',
        entityId: saved.id,
        category: 'GENERAL',
      });
      const savedMsg = isEdit
        ? `Risk assessment updated to version ${saved.currentVersion}.`
        : 'Risk assessment created (Version 1).';
      navigate(`/risk-assessments/${saved.id}`, {
        replace: true,
        state: {
          flash: upload.ok
            ? savedMsg
            : `${savedMsg} The file could not be uploaded (${upload.error}); you can add it on this page.`,
        },
      });
    } catch (err) {
      if (Array.isArray(err.details)) {
        const mapped = {};
        for (const item of err.details) {
          if (item.path) mapped[item.path] = item.message;
        }
        setFieldErrors(mapped);
      }
      setError(err.message || 'Failed to save risk assessment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? `Edit Risk Assessment (v${expectedVersion})` : 'New Risk Assessment'}
        description="Choose likelihood and effect; the score and risk level are worked out from the matrix."
        actions={
          <Link to={isEdit ? `/risk-assessments/${id}` : '/risk-assessments'}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
          </Link>
        }
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading form...</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Assessment Overview</CardTitle>
              <CardDescription>Reference, service user, assessor, and schedule.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField id="ra-ref" label="Reference" error={fieldErrors.assessmentRef} required>
                <Input
                  id="ra-ref"
                  value={form.assessmentRef}
                  onChange={(e) => updateField('assessmentRef', e.target.value.toUpperCase())}
                  placeholder="RA-1001"
                  disabled={isEdit}
                  required
                />
              </FormField>

              {!isEdit && (
                <FormField id="ra-su" label="Service User" error={fieldErrors.serviceUserId} required>
                  <Select
                    id="ra-su"
                    value={form.serviceUserId}
                    onChange={(e) => updateField('serviceUserId', e.target.value)}
                    required
                  >
                    <option value="" disabled>
                      Select active service user...
                    </option>
                    {serviceUsers.map((su) => (
                      <option key={su.id} value={su.id}>
                        {su.firstName} {su.lastName} ({su.referenceCode})
                      </option>
                    ))}
                  </Select>
                </FormField>
              )}

              <FormField id="ra-owner" label="Responsible Person" error={fieldErrors.responsibleUserId} required>
                <Select
                  id="ra-owner"
                  value={form.responsibleUserId}
                  onChange={(e) => updateField('responsibleUserId', e.target.value)}
                  required
                >
                  {owners.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.firstName} {o.lastName} ({o.role?.name})
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="ra-cat" label="Risk Category" error={fieldErrors.category} required>
                <Input
                  id="ra-cat"
                  value={form.category}
                  onChange={(e) => updateField('category', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="ra-title" label="Title" error={fieldErrors.title} required>
                <Input
                  id="ra-title"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  required
                />
              </FormField>

              {!isEdit && (
                <FormField id="ra-date" label="Assessed Date" error={fieldErrors.assessedDate} required>
                  <Input
                    id="ra-date"
                    type="date"
                    value={form.assessedDate}
                    onChange={(e) => updateField('assessedDate', e.target.value)}
                    required
                  />
                </FormField>
              )}

              <FormField id="ra-review" label="Next Review Date" error={fieldErrors.nextReviewDate} required>
                <Input
                  id="ra-review"
                  type="date"
                  value={form.nextReviewDate}
                  onChange={(e) => updateField('nextReviewDate', e.target.value)}
                  required
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Risk Score</CardTitle>
              <CardDescription>Choose from the lists or click a box in the matrix.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <FormField id="ra-likelihood" label="Likelihood (1–5)" error={fieldErrors.likelihoodScore} required={scoresRequired}>
                  <Select
                    id="ra-likelihood"
                    value={form.likelihoodScore}
                    onChange={(e) => updateField('likelihoodScore', e.target.value)}
                    required={scoresRequired}
                  >
                    <option value="">Select...</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </Select>
                </FormField>
                <FormField id="ra-effect" label="Effect (1–5)" error={fieldErrors.severityScore} required={scoresRequired}>
                  <Select
                    id="ra-effect"
                    value={form.severityScore}
                    onChange={(e) => updateField('severityScore', e.target.value)}
                    required={scoresRequired}
                  >
                    <option value="">Select...</option>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </Select>
                </FormField>
                <div aria-live="polite">
                  <p className="text-xs font-medium text-slate-500">Score</p>
                  <div className="mt-2 flex items-center gap-2">
                    <span className="text-2xl font-bold text-navy-900">{result ? result.score : '--'}</span>
                    {(result || savedLevel) && (
                      <Badge variant={getRiskLevelVariant(result?.level || savedLevel)}>
                        {riskLevelLabel(result?.level || savedLevel)}
                      </Badge>
                    )}
                  </div>
                </div>
              </div>
              <RiskMatrix
                likelihood={form.likelihoodScore}
                effect={form.severityScore}
                onSelect={(l, e) => {
                  updateField('likelihoodScore', l);
                  updateField('severityScore', e);
                }}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Hazards &amp; Controls</CardTitle>
              <CardDescription>Describe identified risks and control measures.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField id="ra-hazard" label="Hazard Description" error={fieldErrors.hazardDescription} required>
                <Textarea
                  id="ra-hazard"
                  value={form.hazardDescription}
                  onChange={(e) => updateField('hazardDescription', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="ra-existing" label="Existing Control Measures" error={fieldErrors.existingControls} required>
                <Textarea
                  id="ra-existing"
                  value={form.existingControls}
                  onChange={(e) => updateField('existingControls', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="ra-additional" label="Additional Controls (Optional)" error={fieldErrors.additionalControls}>
                <Textarea
                  id="ra-additional"
                  value={form.additionalControls}
                  onChange={(e) => updateField('additionalControls', e.target.value)}
                />
              </FormField>

              {isEdit && (
                <FormField id="ra-reason" label="Reason for Change" error={fieldErrors.changeReason} required>
                  <Input
                    id="ra-reason"
                    value={form.changeReason}
                    onChange={(e) => updateField('changeReason', e.target.value)}
                    placeholder="Reason recorded in version history..."
                    required
                  />
                </FormField>
              )}

              <PendingFilePicker
                id="ra-pending-files"
                label={isEdit ? 'Add pictures & documents' : 'Pictures & documents'}
                multiple
                files={pendingFiles}
                onChange={setPendingFiles}
                disabled={submitting || isDemoMode}
                helperText="Optional. Uploaded when you save. JPG, PNG, WEBP, PDF, or DOCX."
              />
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={isDemoMode || submitting}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Saving...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>{isDemoMode ? 'Read-Only in Demo Mode' : isEdit ? 'Save New Version' : 'Create Assessment'}</span>
                </>
              )}
            </Button>
            <Link to={isEdit ? `/risk-assessments/${id}` : '/risk-assessments'}>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

