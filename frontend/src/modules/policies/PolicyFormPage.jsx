import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Save } from 'lucide-react';
import { createPolicy, fetchPolicyById, updatePolicy } from '@/services/policyService';
import { fetchLinkableUsers, fetchStaffList } from '@/services/staffService';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';

const POLICY_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

export function PolicyFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [searchParams] = useSearchParams();
  const isGuidanceParam = searchParams.get('tab') === 'guidance';
  const navigate = useNavigate();
  const { user, hasPermission, isDemoMode } = useAuth();

  const [form, setForm] = useState({
    policyCode: '',
    title: '',
    category: isGuidanceParam ? 'Guidance & Toolkit' : '',
    status: 'DRAFT',
    effectiveDate: '',
    reviewDate: '',
    ownerId: user?.id || '',
    contentText: '',
    externalDocumentUrl: '',
    changeReason: isEdit ? '' : 'Initial policy creation',
    expectedVersion: 1,
  });

  const [pendingDocs, setPendingDocs] = useState([]);
  const [owners, setOwners] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const canViewStaff = hasPermission('staff_records:view') || hasPermission('hr:view');
        const canManageStaff = hasPermission('staff_records:manage');

        const [existing, staffRes, linkable] = await Promise.all([
          isEdit ? fetchPolicyById(id) : Promise.resolve(null),
          canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
          canManageStaff ? fetchLinkableUsers() : Promise.resolve([]),
        ]);

        if (!active) return;

        const map = new Map();
        if (user?.id) {
          map.set(user.id, { id: user.id, firstName: user.firstName, lastName: user.lastName });
        }
        for (const s of staffRes?.items || []) {
          if (s.user?.id && s.user.isActive !== false) map.set(s.user.id, s.user);
        }
        for (const u of linkable || []) map.set(u.id, u);
        if (existing?.owner?.id) map.set(existing.owner.id, existing.owner);
        setOwners(Array.from(map.values()));

        if (existing) {
          const latestVersion = existing.versions?.[0];
          setForm({
            policyCode: existing.policyCode || '',
            title: existing.title || '',
            category: existing.category || '',
            status: existing.status || 'DRAFT',
            effectiveDate: existing.effectiveDate ? String(existing.effectiveDate).slice(0, 10) : '',
            reviewDate: existing.reviewDate ? String(existing.reviewDate).slice(0, 10) : '',
            ownerId: existing.ownerId || user?.id || '',
            contentText: latestVersion?.contentText || '',
            externalDocumentUrl: latestVersion?.externalDocumentUrl || '',
            changeReason: '',
            expectedVersion: existing.currentVersion || 1,
          });
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load policy form.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const isGuidance = isGuidanceParam || form.category === 'Guidance & Toolkit';

  const validateClient = () => {
    const errs = {};
    if (!isEdit && !POLICY_CODE_REGEX.test(form.policyCode.trim().toUpperCase())) {
      errs.policyCode = 'Policy code must be 3–32 characters (letters, numbers, hyphens).';
    }
    if (!form.title.trim() || form.title.trim().length < 3) {
      errs.title = 'Title must be at least 3 characters.';
    }
    if (!form.category.trim() || form.category.trim().length < 2) {
      errs.category = 'Category must be at least 2 characters.';
    }
    if (!form.reviewDate) errs.reviewDate = 'Review date is required.';
    if (!form.ownerId) errs.ownerId = 'Policy owner is required.';
    if (!isEdit) {
      if (isGuidance && pendingDocs.length === 0) {
        errs.policyDocument = 'Please attach a PDF or DOCX document for Guidance & Toolkit.';
      } else if (!isGuidance && pendingDocs.length === 0 && form.contentText.trim().length < 10) {
        errs.policyDocument = 'Please attach a policy document or enter a summary of at least 10 characters.';
      }
    }
    if (isEdit && (!form.changeReason.trim() || form.changeReason.trim().length < 5)) {
      errs.changeReason = 'Change reason (at least 5 characters) is required.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || isDemoMode) return;
    setError('');
    if (!validateClient()) return;

    setSubmitting(true);
    try {
      let saved;
      if (isEdit) {
        saved = await updatePolicy(id, {
          expectedVersion: form.expectedVersion,
          changeReason: form.changeReason.trim(),
          title: form.title.trim(),
          category: form.category.trim(),
          effectiveDate: form.effectiveDate || null,
          reviewDate: form.reviewDate,
          ownerId: form.ownerId,
          contentText: form.contentText.trim(),
          externalDocumentUrl: form.externalDocumentUrl.trim() || null,
        });
      } else {
        saved = await createPolicy({
          policyCode: form.policyCode.trim().toUpperCase(),
          title: form.title.trim(),
          category: form.category.trim(),
          status: form.status,
          effectiveDate: form.effectiveDate || null,
          reviewDate: form.reviewDate,
          ownerId: form.ownerId,
          contentText: form.contentText.trim(),
          externalDocumentUrl: form.externalDocumentUrl.trim() || null,
          changeReason: form.changeReason.trim() || 'Initial policy creation',
        });
      }

      let uploadWarning = '';
      if (pendingDocs.length > 0) {
        const res = await uploadPendingFiles({
          files: pendingDocs,
          entityType: 'POLICY',
          entityId: saved.id,
          category: 'POLICY_DOCUMENT',
          titlePrefix: saved.title,
        });
        if (!res.ok) {
          uploadWarning = `Saved, but the photo/file could not be uploaded: ${res.error}. You can add it on this page.`;
        }
      }

      navigate(`/policies/${saved.id}`, {
        state: {
          successMessage: isEdit
            ? `Policy updated to version v${saved.currentVersion}.`
            : isGuidance
              ? 'Guidance & Toolkit item created.'
              : 'Policy created.',
          ...(uploadWarning ? { warningMessage: uploadWarning } : {}),
        },
      });
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
      setError(err.message || 'Unable to save policy.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isEdit
            ? `Edit ${isGuidance ? 'Guidance' : 'Policy'} (v${form.expectedVersion})`
            : isGuidance
              ? 'Add Guidance & Toolkit'
              : 'Create Policy'
        }
        description={
          isEdit
            ? 'Saving changes creates a new immutable policy version and increments currentVersion.'
            : isGuidance
              ? 'Upload a guidance or toolkit document (PDF or DOCX).'
              : 'Create a new controlled policy document with initial version v1.'
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={isEdit ? `/policies/${id}` : '/policies'}>
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Link>
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Policy Specification</CardTitle>
          <CardDescription>Fields marked with * are required.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-10 animate-pulse rounded bg-slate-100" />
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField id="policyCode" label="Policy Code" required error={fieldErrors.policyCode}>
                  <Input
                    id="policyCode"
                    value={form.policyCode}
                    onChange={handleChange('policyCode')}
                    disabled={isEdit || submitting}
                    placeholder="POL-001"
                  />
                </FormField>

                <FormField id="title" label="Title" required error={fieldErrors.title}>
                  <Input
                    id="title"
                    value={form.title}
                    onChange={handleChange('title')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="category" label="Category" required error={fieldErrors.category}>
                  <Input
                    id="category"
                    value={form.category}
                    onChange={handleChange('category')}
                    disabled={submitting || isGuidanceParam}
                    placeholder="Clinical Governance"
                  />
                </FormField>

                <FormField id="ownerId" label="Policy Owner" required error={fieldErrors.ownerId}>
                  <Select
                    id="ownerId"
                    value={form.ownerId}
                    onChange={handleChange('ownerId')}
                    disabled={submitting}
                  >
                    <option value="">Select owner...</option>
                    {owners.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.firstName} {o.lastName}
                      </option>
                    ))}
                  </Select>
                </FormField>

                {!isEdit && (
                  <FormField id="status" label="Initial Status" error={fieldErrors.status}>
                    <Select
                      id="status"
                      value={form.status}
                      onChange={handleChange('status')}
                      disabled={submitting}
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="ACTIVE">ACTIVE</option>
                      <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                    </Select>
                  </FormField>
                )}

                <FormField
                  id="effectiveDate"
                  label="Effective Date"
                  error={fieldErrors.effectiveDate}
                >
                  <Input
                    id="effectiveDate"
                    type="date"
                    value={form.effectiveDate}
                    onChange={handleChange('effectiveDate')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="reviewDate" label="Review Date" required error={fieldErrors.reviewDate}>
                  <Input
                    id="reviewDate"
                    type="date"
                    value={form.reviewDate}
                    onChange={handleChange('reviewDate')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField
                  id="externalDocumentUrl"
                  label="External Reference URL (Optional)"
                  error={fieldErrors.externalDocumentUrl}
                >
                  <Input
                    id="externalDocumentUrl"
                    value={form.externalDocumentUrl}
                    onChange={handleChange('externalDocumentUrl')}
                    disabled={submitting}
                    placeholder="https://..."
                  />
                </FormField>
              </div>

              <PendingFilePicker
                id="policyDocument"
                label="Policy document"
                accept="documents"
                files={pendingDocs}
                onChange={(next) => {
                  setPendingDocs(next);
                  setFieldErrors((prev) => ({ ...prev, policyDocument: undefined }));
                }}
                disabled={submitting}
                required={!isEdit && isGuidance}
                error={fieldErrors.policyDocument}
                helperText="Upload a PDF or DOCX document."
              />

              <FormField
                id="contentText"
                label="Summary (Optional)"
                error={fieldErrors.contentText}
              >
                <Textarea
                  id="contentText"
                  rows={3}
                  value={form.contentText}
                  onChange={handleChange('contentText')}
                  disabled={submitting}
                  placeholder="Optional short summary of this policy or guidance..."
                />
              </FormField>

              <FormField
                id="changeReason"
                label={isEdit ? 'Change Reason (New Version)' : 'Initial Version Note'}
                required={isEdit}
                error={fieldErrors.changeReason}
              >
                <Input
                  id="changeReason"
                  value={form.changeReason}
                  onChange={handleChange('changeReason')}
                  disabled={submitting}
                  placeholder={isEdit ? 'Describe what changed in this version...' : 'Initial policy creation'}
                />
              </FormField>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button variant="outline" type="button" asChild>
                  <Link to={isEdit ? `/policies/${id}` : '/policies'}>Cancel</Link>
                </Button>
                <Button type="submit" disabled={submitting || isDemoMode}>
                  <Save className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : isEdit ? 'Publish New Version' : 'Create Policy'}</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

