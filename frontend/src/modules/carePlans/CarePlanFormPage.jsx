import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, AlertCircle, Loader2 } from 'lucide-react';
import {
  createCarePlan,
  fetchCarePlanById,
  fetchCarePlanOwners,
  updateCarePlan,
} from '@/services/carePlanService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';

const INITIAL_FORM = {
  planReference: '',
  serviceUserId: '',
  title: '',
  domain: 'Personal Care',
  summary: '',
  goals: '',
  supportNeeds: '',
  preferences: '',
  startDate: new Date().toISOString().slice(0, 10),
  nextReviewDate: '',
  leadOwnerId: '',
  changeReason: '',
};

export function CarePlanFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, isDemoMode } = useAuth();

  const [form, setForm] = useState(INITIAL_FORM);
  const [expectedVersion, setExpectedVersion] = useState(1);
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
        const [ownersList, suData, existingPlan] = await Promise.all([
          fetchCarePlanOwners(),
          isEdit ? Promise.resolve({ items: [] }) : fetchServiceUsers({ status: 'ACTIVE', limit: 50 }),
          isEdit ? fetchCarePlanById(id) : Promise.resolve(null),
        ]);

        if (!active) return;

        setOwners(ownersList);
        setServiceUsers(suData.items || []);

        if (existingPlan) {
          setExpectedVersion(existingPlan.currentVersion);
          setForm({
            planReference: existingPlan.planReference,
            serviceUserId: existingPlan.serviceUserId,
            title: existingPlan.title,
            domain: existingPlan.domain,
            summary: existingPlan.summary,
            goals: existingPlan.goals,
            supportNeeds: existingPlan.supportNeeds,
            preferences: existingPlan.preferences || '',
            startDate: String(existingPlan.startDate).slice(0, 10),
            nextReviewDate: String(existingPlan.nextReviewDate).slice(0, 10),
            leadOwnerId: existingPlan.leadOwnerId,
            changeReason: '',
          });
        } else {
          setForm((prev) => ({
            ...prev,
            serviceUserId: suData.items?.[0]?.id || '',
            leadOwnerId: user?.id || ownersList[0]?.id || '',
          }));
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load care plan form.');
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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      let saved;
      if (isEdit) {
        saved = await updateCarePlan(id, {
          expectedVersion,
          changeReason: form.changeReason,
          title: form.title,
          domain: form.domain,
          summary: form.summary,
          goals: form.goals,
          supportNeeds: form.supportNeeds,
          preferences: form.preferences || null,
          nextReviewDate: form.nextReviewDate,
          leadOwnerId: form.leadOwnerId,
        });
      } else {
        saved = await createCarePlan({
          planReference: form.planReference,
          serviceUserId: form.serviceUserId,
          title: form.title,
          domain: form.domain,
          summary: form.summary,
          goals: form.goals,
          supportNeeds: form.supportNeeds,
          preferences: form.preferences || null,
          startDate: form.startDate,
          nextReviewDate: form.nextReviewDate,
          leadOwnerId: form.leadOwnerId,
        });
      }

      const upload = await uploadPendingFiles({
        files: pendingFiles,
        entityType: 'CARE_PLAN',
        entityId: saved.id,
        category: 'GENERAL',
      });
      const savedMsg = isEdit
        ? `Care plan updated to version ${saved.currentVersion}.`
        : 'Care plan created (Version 1).';
      navigate(`/care-plans/${saved.id}`, {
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
      setError(err.message || 'Failed to save care plan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? `Edit Care Plan (v${expectedVersion})` : 'Create Care Plan'}
        description={
          isEdit
            ? 'Saving creates a new immutable version snapshot and preserves previous versions.'
            : 'Create a person-centred care plan linked to an active service user.'
        }
        actions={
          <Link to={isEdit ? `/care-plans/${id}` : '/care-plans'}>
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
        <p className="text-sm text-slate-500">Loading care plan form...</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Plan Overview &amp; Ownership</CardTitle>
              <CardDescription>Reference, service user link, domain, and responsible lead.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField id="cp-ref" label="Plan Reference" error={fieldErrors.planReference} required>
                <Input
                  id="cp-ref"
                  value={form.planReference}
                  onChange={(e) => updateField('planReference', e.target.value.toUpperCase())}
                  placeholder="CP-1001"
                  disabled={isEdit}
                  required
                />
              </FormField>

              {!isEdit && (
                <FormField id="cp-su" label="Service User" error={fieldErrors.serviceUserId} required>
                  <Select
                    id="cp-su"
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

              <FormField id="cp-owner" label="Lead Owner" error={fieldErrors.leadOwnerId} required>
                <Select
                  id="cp-owner"
                  value={form.leadOwnerId}
                  onChange={(e) => updateField('leadOwnerId', e.target.value)}
                  required
                >
                  {owners.map((owner) => (
                    <option key={owner.id} value={owner.id}>
                      {owner.firstName} {owner.lastName} ({owner.role?.name})
                    </option>
                  ))}
                </Select>
              </FormField>

              <FormField id="cp-title" label="Plan Title" error={fieldErrors.title} required>
                <Input
                  id="cp-title"
                  value={form.title}
                  onChange={(e) => updateField('title', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="cp-domain" label="Care Domain" error={fieldErrors.domain} required>
                <Input
                  id="cp-domain"
                  value={form.domain}
                  onChange={(e) => updateField('domain', e.target.value)}
                  placeholder="e.g. Personal Care, Mobility, Nutrition"
                  required
                />
              </FormField>

              {!isEdit && (
                <FormField id="cp-start" label="Start Date" error={fieldErrors.startDate} required>
                  <Input
                    id="cp-start"
                    type="date"
                    value={form.startDate}
                    onChange={(e) => updateField('startDate', e.target.value)}
                    required
                  />
                </FormField>
              )}

              <FormField id="cp-review" label="Next Review Date" error={fieldErrors.nextReviewDate} required>
                <Input
                  id="cp-review"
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
              <CardTitle>Care Details</CardTitle>
              <CardDescription>Summary, goals, support needs, and personal preferences.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField id="cp-summary" label="Summary" error={fieldErrors.summary} required>
                <Textarea
                  id="cp-summary"
                  value={form.summary}
                  onChange={(e) => updateField('summary', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="cp-goals" label="Goals &amp; Outcomes" error={fieldErrors.goals} required>
                <Textarea
                  id="cp-goals"
                  value={form.goals}
                  onChange={(e) => updateField('goals', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="cp-needs" label="Support Needs" error={fieldErrors.supportNeeds} required>
                <Textarea
                  id="cp-needs"
                  value={form.supportNeeds}
                  onChange={(e) => updateField('supportNeeds', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="cp-prefs" label="Personal Preferences (Optional)" error={fieldErrors.preferences}>
                <Textarea
                  id="cp-prefs"
                  value={form.preferences}
                  onChange={(e) => updateField('preferences', e.target.value)}
                />
              </FormField>

              {isEdit && (
                <FormField
                  id="cp-reason"
                  label="Reason for Change"
                  hint="Recorded permanently in the Care Plan version history."
                  error={fieldErrors.changeReason}
                  required
                >
                  <Input
                    id="cp-reason"
                    value={form.changeReason}
                    onChange={(e) => updateField('changeReason', e.target.value)}
                    placeholder="e.g. Updated mobility support following physiotherapy review"
                    required
                  />
                </FormField>
              )}

              <PendingFilePicker
                id="cp-pending-files"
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
                  <span>{isDemoMode ? 'Read-Only in Demo Mode' : isEdit ? 'Save New Version' : 'Create Care Plan'}</span>
                </>
              )}
            </Button>
            <Link to={isEdit ? `/care-plans/${id}` : '/care-plans'}>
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

