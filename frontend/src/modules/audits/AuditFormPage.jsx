import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Save } from 'lucide-react';
import { createAudit, fetchAuditById, fetchAuditTemplates, updateAudit } from '@/services/auditService';
import { fetchLinkableUsers, fetchStaffList } from '@/services/staffService';
import { fetchServiceUsers } from '@/services/serviceUserService';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

const AUDIT_REF_REGEX = /^[A-Z0-9-]{3,32}$/;

export function AuditFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTemplateId = searchParams.get('templateId') || '';
  const { user, hasPermission, isDemoMode } = useAuth();

  const [templates, setTemplates] = useState([]);
  const [form, setForm] = useState({
    auditRef: '',
    title: '',
    auditType: '',
    scopeSummary: '',
    auditDate: '',
    status: 'PLANNED',
    auditorId: user?.id || '',
    serviceUserId: '',
    templateId: initialTemplateId,
    frequency: '',
  });
  const [auditors, setAuditors] = useState([]);
  const [serviceUsers, setServiceUsers] = useState([]);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(null);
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
        const canViewClients = hasPermission('service_users:view');

        const [existing, staffRes, linkable, suRes, tplList] = await Promise.all([
          isEdit ? fetchAuditById(id) : Promise.resolve(null),
          canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
          canManageStaff ? fetchLinkableUsers() : Promise.resolve([]),
          canViewClients ? fetchServiceUsers({ page: 1, limit: 50 }) : Promise.resolve(null),
          !isEdit ? fetchAuditTemplates().catch(() => []) : Promise.resolve([]),
        ]);

        if (!active) return;

        const activeTemplates = (tplList || []).filter((t) => t.isActive !== false);
        setTemplates(activeTemplates);

        const map = new Map();
        if (user?.id) {
          map.set(user.id, { id: user.id, firstName: user.firstName, lastName: user.lastName });
        }
        for (const s of staffRes?.items || []) {
          if (s.user?.id && s.user.isActive !== false) map.set(s.user.id, s.user);
        }
        for (const u of linkable || []) map.set(u.id, u);
        if (existing?.auditor?.id) map.set(existing.auditor.id, existing.auditor);

        setAuditors(Array.from(map.values()));
        setServiceUsers(suRes?.items || []);

        if (existing) {
          setExpectedUpdatedAt(existing.updatedAt || null);
          setForm({
            auditRef: existing.auditRef || '',
            title: existing.title || '',
            auditType: existing.auditType || '',
            scopeSummary: existing.scopeSummary || '',
            auditDate: existing.auditDate ? String(existing.auditDate).slice(0, 10) : '',
            status: existing.status || 'PLANNED',
            auditorId: existing.auditorId || user?.id || '',
            serviceUserId: existing.serviceUserId || '',
            templateId: existing.templateId || '',
            frequency: existing.frequency || '',
          });
        } else if (initialTemplateId) {
          const matched = activeTemplates.find((t) => t.id === initialTemplateId);
          if (matched) {
            setForm((p) => ({
              ...p,
              templateId: matched.id,
              title: p.title || matched.title,
              auditType: p.auditType || matched.auditType,
              frequency: matched.frequency || '',
            }));
          }
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load audit form.');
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

  const validateClient = () => {
    const errs = {};
    if (!isEdit && !AUDIT_REF_REGEX.test(form.auditRef.trim().toUpperCase())) {
      errs.auditRef = 'Audit ref must be 3–32 characters (letters, numbers, hyphens).';
    }
    if (!form.title.trim() || form.title.trim().length < 3) {
      errs.title = 'Title must be at least 3 characters.';
    }
    if (!form.auditType.trim() || form.auditType.trim().length < 2) {
      errs.auditType = 'Audit type must be at least 2 characters.';
    }
    if (!form.auditDate) errs.auditDate = 'Audit date is required.';
    if (!form.auditorId) errs.auditorId = 'Auditor is required.';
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
      const basePayload = {
        title: form.title.trim(),
        auditType: form.auditType.trim(),
        scopeSummary: form.scopeSummary.trim() || null,
        auditDate: form.auditDate,
        status: form.status,
        auditorId: form.auditorId,
        serviceUserId: form.serviceUserId || null,
        ...(!isEdit && form.templateId ? { templateId: form.templateId } : {}),
        ...(!isEdit && form.frequency ? { frequency: form.frequency } : {}),
      };

      const saved = isEdit
        ? await updateAudit(id, {
            ...basePayload,
            ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
          })
        : await createAudit({
            auditRef: form.auditRef.trim().toUpperCase(),
            ...basePayload,
          });

      navigate(`/audits/${saved.id}`, {
        state: { successMessage: isEdit ? 'Audit record updated.' : 'Audit record created.' },
      });
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
      setError(err.message || 'Unable to save audit record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Audit Record' : 'Create Audit Record'}
        description="Schedule an audit, assign an auditor, and optionally scope to a service user."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={isEdit ? `/audits/${id}` : '/audits'}>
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
          <CardTitle>Audit Details</CardTitle>
          <CardDescription>Fields marked with * are required.</CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-10 animate-pulse rounded bg-slate-100" />
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4" noValidate>
              {!isEdit && (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField id="templateId" label="Use Template (Optional)">
                    <Select
                      id="templateId"
                      value={form.templateId}
                      onChange={(e) => {
                        const tid = e.target.value;
                        const tpl = templates.find((t) => t.id === tid);
                        setForm((p) => ({
                          ...p,
                          templateId: tid,
                          ...(tpl
                            ? {
                                title: p.title || tpl.title,
                                auditType: tpl.auditType,
                                frequency: tpl.frequency,
                              }
                            : {}),
                        }));
                      }}
                      disabled={submitting}
                    >
                      <option value="">No template (custom / ad-hoc)</option>
                      {templates.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.title} ({t.frequency})
                        </option>
                      ))}
                    </Select>
                  </FormField>

                  <FormField id="frequency" label="Audit Frequency">
                    <Select
                      id="frequency"
                      value={form.frequency}
                      onChange={handleChange('frequency')}
                      disabled={submitting}
                    >
                      <option value="">One-off / Not scheduled</option>
                      <option value="WEEKLY">Weekly</option>
                      <option value="MONTHLY">Monthly</option>
                      <option value="QUARTERLY">3 Monthly (Quarterly)</option>
                      <option value="SIX_MONTHLY">6 Monthly</option>
                      <option value="YEARLY">Yearly</option>
                    </Select>
                  </FormField>
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField id="auditRef" label="Audit Reference" required error={fieldErrors.auditRef}>
                  <Input
                    id="auditRef"
                    value={form.auditRef}
                    onChange={handleChange('auditRef')}
                    disabled={isEdit || submitting}
                    placeholder="AUD-001"
                  />
                </FormField>

                <FormField id="title" label="Audit Title" required error={fieldErrors.title}>
                  <Input
                    id="title"
                    value={form.title}
                    onChange={handleChange('title')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="auditType" label="Audit Type" required error={fieldErrors.auditType}>
                  <Input
                    id="auditType"
                    value={form.auditType}
                    onChange={handleChange('auditType')}
                    disabled={submitting}
                    placeholder="Internal Quality / Medication / CQC"
                  />
                </FormField>

                <FormField id="auditDate" label="Audit Date" required error={fieldErrors.auditDate}>
                  <Input
                    id="auditDate"
                    type="date"
                    value={form.auditDate}
                    onChange={handleChange('auditDate')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="auditorId" label="Lead Auditor" required error={fieldErrors.auditorId}>
                  <Select
                    id="auditorId"
                    value={form.auditorId}
                    onChange={handleChange('auditorId')}
                    disabled={submitting}
                  >
                    <option value="">Select auditor...</option>
                    {auditors.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.firstName} {a.lastName}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="status" label="Status" required error={fieldErrors.status}>
                  <Select
                    id="status"
                    value={form.status}
                    onChange={handleChange('status')}
                    disabled={submitting}
                  >
                    <option value="PLANNED">PLANNED</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="COMPLETED">COMPLETED</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </Select>
                </FormField>

                <FormField
                  id="serviceUserId"
                  label="Service User (Optional)"
                  error={fieldErrors.serviceUserId}
                  hint="Leave blank for organization-wide audits"
                >
                  <Select
                    id="serviceUserId"
                    value={form.serviceUserId}
                    onChange={handleChange('serviceUserId')}
                    disabled={submitting}
                  >
                    <option value="">Organization-wide (No specific service user)</option>
                    {serviceUsers.map((su) => (
                      <option key={su.id} value={su.id}>
                        {su.firstName} {su.lastName} ({su.referenceCode})
                      </option>
                    ))}
                  </Select>
                </FormField>
              </div>

              <FormField id="scopeSummary" label="Scope Summary" error={fieldErrors.scopeSummary}>
                <Textarea
                  id="scopeSummary"
                  rows={3}
                  value={form.scopeSummary}
                  onChange={handleChange('scopeSummary')}
                  disabled={submitting}
                />
              </FormField>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button variant="outline" type="button" asChild>
                  <Link to={isEdit ? `/audits/${id}` : '/audits'}>Cancel</Link>
                </Button>
                <Button type="submit" disabled={submitting || isDemoMode}>
                  <Save className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Audit'}</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

