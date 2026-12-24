import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Save } from 'lucide-react';
import {
  createComplianceRecord,
  fetchComplianceById,
  updateComplianceRecord,
} from '@/services/complianceService';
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
import { MEETING_GROUPS, listPathForCategory, nounForCategory } from './complianceCategories';

const COMPLIANCE_REF_REGEX = /^[A-Z0-9-]{3,32}$/;
const FIXED_COMPLIANCE_CATEGORIES = [
  'Complaints',
  'Compliments',
  'Meeting Minutes',
  'Organisational Framework',
];

export function ComplianceFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const presetCategory = searchParams.get('category') || '';
  const initialCategory = FIXED_COMPLIANCE_CATEGORIES.includes(presetCategory)
    ? presetCategory
    : 'Complaints';
  const presetGroup = searchParams.get('meetingGroup') || '';
  const { user, hasPermission, isDemoMode } = useAuth();

  const [categoryMode, setCategoryMode] = useState(initialCategory);
  const [form, setForm] = useState({
    complianceRef: '',
    scope: 'ORGANIZATION',
    category: initialCategory,
    meetingGroup: MEETING_GROUPS.some((g) => g.value === presetGroup) ? presetGroup : '',
    title: '',
    description: '',
    status: 'COMPLIANT',
    dueDate: '',
    ownerUserId: user?.id || '',
    staffId: '',
    serviceUserId: '',
    markChecked: false,
  });

  const [owners, setOwners] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);
  const [serviceUserOptions, setServiceUserOptions] = useState([]);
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

        const [existing, staffRes, linkable, suRes] = await Promise.all([
          isEdit ? fetchComplianceById(id) : Promise.resolve(null),
          canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
          canManageStaff ? fetchLinkableUsers() : Promise.resolve([]),
          canViewClients ? fetchServiceUsers({ page: 1, limit: 50 }) : Promise.resolve(null),
        ]);

        if (!active) return;

        const ownerMap = new Map();
        if (user?.id) {
          ownerMap.set(user.id, { id: user.id, firstName: user.firstName, lastName: user.lastName });
        }
        for (const s of staffRes?.items || []) {
          if (s.user?.id && s.user.isActive !== false) ownerMap.set(s.user.id, s.user);
        }
        for (const u of linkable || []) ownerMap.set(u.id, u);
        if (existing?.ownerUser?.id) ownerMap.set(existing.ownerUser.id, existing.ownerUser);

        setOwners(Array.from(ownerMap.values()));
        setStaffOptions(staffRes?.items || []);
        setServiceUserOptions(suRes?.items || []);

        if (existing) {
          setExpectedUpdatedAt(existing.updatedAt || null);
          const existingCat = existing.category || '';
          setCategoryMode(FIXED_COMPLIANCE_CATEGORIES.includes(existingCat) ? existingCat : 'Other');
          setForm({
            complianceRef: existing.complianceRef || '',
            scope: existing.scope || 'ORGANIZATION',
            category: existingCat,
            meetingGroup: existing.meetingGroup || '',
            title: existing.title || '',
            description: existing.description || '',
            status: existing.status || 'COMPLIANT',
            dueDate: existing.dueDate ? String(existing.dueDate).slice(0, 10) : '',
            ownerUserId: existing.ownerUserId || user?.id || '',
            staffId: existing.staffId || '',
            serviceUserId: existing.serviceUserId || '',
            markChecked: false,
          });
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load compliance form.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

  const handleScopeChange = (e) => {
    const nextScope = e.target.value;
    setForm((prev) => ({
      ...prev,
      scope: nextScope,
      staffId: nextScope === 'STAFF' ? prev.staffId : '',
      serviceUserId: nextScope === 'SERVICE_USER' ? prev.serviceUserId : '',
    }));
    setFieldErrors((prev) => ({ ...prev, scope: undefined, staffId: undefined, serviceUserId: undefined }));
  };

  const validateClient = () => {
    const errs = {};
    if (!isEdit && !COMPLIANCE_REF_REGEX.test(form.complianceRef.trim().toUpperCase())) {
      errs.complianceRef = 'Compliance ref must be 3–32 characters (letters, numbers, hyphens).';
    }
    if (!form.category.trim() || form.category.trim().length < 2) {
      errs.category = 'Category must be at least 2 characters.';
    }
    if (!form.title.trim() || form.title.trim().length < 3) {
      errs.title = 'Title must be at least 3 characters.';
    }
    if (form.category === 'Meeting Minutes' && !form.meetingGroup) {
      errs.meetingGroup = 'Choose staff or service users.';
    }
    if (!form.dueDate) errs.dueDate = 'Due date is required.';
    if (!form.ownerUserId) errs.ownerUserId = 'Owner is required.';
    if (form.scope === 'STAFF' && !form.staffId) {
      errs.staffId = 'Staff profile is required for STAFF scope.';
    }
    if (form.scope === 'SERVICE_USER' && !form.serviceUserId) {
      errs.serviceUserId = 'Service user is required for SERVICE_USER scope.';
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
      const basePayload = {
        scope: form.scope,
        category: form.category.trim(),
        meetingGroup: form.category === 'Meeting Minutes' ? form.meetingGroup : null,
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: form.status,
        dueDate: form.dueDate,
        ownerUserId: form.ownerUserId,
        staffId: form.scope === 'STAFF' ? form.staffId : null,
        serviceUserId: form.scope === 'SERVICE_USER' ? form.serviceUserId : null,
      };

      const saved = isEdit
        ? await updateComplianceRecord(id, {
            ...basePayload,
            ...(form.markChecked ? { markChecked: true } : {}),
            ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
          })
        : await createComplianceRecord({
            complianceRef: form.complianceRef.trim().toUpperCase(),
            ...basePayload,
          });

      navigate(`/compliance/${saved.id}`, {
        state: {
          successMessage: `${nounForCategory(form.category)} ${isEdit ? 'updated' : 'created'}.`,
        },
      });
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
      setError(err.message || 'Unable to save compliance record.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${isEdit ? 'Edit' : 'Add'} ${nounForCategory(form.category)}`}
        description="Configure scope, target entity, due date, and compliance status."
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={isEdit ? `/compliance/${id}` : listPathForCategory(presetCategory)}>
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
          <CardTitle>Compliance Details</CardTitle>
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
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField
                  id="complianceRef"
                  label="Compliance Reference"
                  required
                  error={fieldErrors.complianceRef}
                >
                  <Input
                    id="complianceRef"
                    value={form.complianceRef}
                    onChange={(e) => setForm((p) => ({ ...p, complianceRef: e.target.value }))}
                    disabled={isEdit || submitting}
                    placeholder="CMP-001"
                  />
                </FormField>

                <FormField id="scope" label="Scope" required error={fieldErrors.scope}>
                  <Select
                    id="scope"
                    value={form.scope}
                    onChange={handleScopeChange}
                    disabled={submitting}
                  >
                    <option value="ORGANIZATION">ORGANIZATION</option>
                    <option value="STAFF">STAFF</option>
                    <option value="SERVICE_USER">SERVICE_USER</option>
                  </Select>
                </FormField>

                {form.scope === 'STAFF' && (
                  <FormField id="staffId" label="Staff Member" required error={fieldErrors.staffId}>
                    <Select
                      id="staffId"
                      value={form.staffId}
                      onChange={(e) => setForm((p) => ({ ...p, staffId: e.target.value }))}
                      disabled={submitting}
                    >
                      <option value="">Select staff member...</option>
                      {staffOptions.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.firstName} {s.lastName} ({s.employeeCode})
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}

                {form.scope === 'SERVICE_USER' && (
                  <FormField
                    id="serviceUserId"
                    label="Service User"
                    required
                    error={fieldErrors.serviceUserId}
                  >
                    <Select
                      id="serviceUserId"
                      value={form.serviceUserId}
                      onChange={(e) => setForm((p) => ({ ...p, serviceUserId: e.target.value }))}
                      disabled={submitting}
                    >
                      <option value="">Select service user...</option>
                      {serviceUserOptions.map((su) => (
                        <option key={su.id} value={su.id}>
                          {su.firstName} {su.lastName} ({su.referenceCode})
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}

                <FormField id="category" label="Category" required error={fieldErrors.category}>
                  <div className="space-y-2">
                    <Select
                      id="category"
                      value={categoryMode}
                      onChange={(e) => {
                        const mode = e.target.value;
                        setCategoryMode(mode);
                        setForm((p) => ({
                          ...p,
                          category: mode === 'Other' ? (FIXED_COMPLIANCE_CATEGORIES.includes(p.category) ? '' : p.category) : mode,
                        }));
                      }}
                      disabled={submitting}
                    >
                      {FIXED_COMPLIANCE_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                      <option value="Other">Other</option>
                    </Select>
                    {categoryMode === 'Other' && (
                      <Input
                        id="category-other"
                        aria-label="Custom category"
                        value={form.category}
                        onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                        disabled={submitting}
                        placeholder="Enter custom category (e.g. Fire Safety)"
                      />
                    )}
                  </div>
                </FormField>

                {form.category === 'Meeting Minutes' && (
                  <FormField id="meetingGroup" label="Meeting For" required error={fieldErrors.meetingGroup}>
                    <Select
                      id="meetingGroup"
                      value={form.meetingGroup}
                      onChange={(e) => setForm((p) => ({ ...p, meetingGroup: e.target.value }))}
                      disabled={submitting}
                    >
                      <option value="">Select...</option>
                      {MEETING_GROUPS.map((g) => (
                        <option key={g.value} value={g.value}>
                          {g.label}
                        </option>
                      ))}
                    </Select>
                  </FormField>
                )}

                <FormField id="title" label="Title" required error={fieldErrors.title}>
                  <Input
                    id="title"
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="status" label="Status" required error={fieldErrors.status}>
                  <Select
                    id="status"
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    disabled={submitting}
                  >
                    <option value="COMPLIANT">COMPLIANT</option>
                    <option value="DUE_SOON">DUE_SOON</option>
                    <option value="OVERDUE">OVERDUE</option>
                    <option value="NON_COMPLIANT">NON_COMPLIANT</option>
                    <option value="ARCHIVED">ARCHIVED</option>
                  </Select>
                </FormField>

                <FormField id="dueDate" label="Due Date" required error={fieldErrors.dueDate}>
                  <Input
                    id="dueDate"
                    type="date"
                    value={form.dueDate}
                    onChange={(e) => setForm((p) => ({ ...p, dueDate: e.target.value }))}
                    disabled={submitting}
                  />
                </FormField>

                <FormField
                  id="ownerUserId"
                  label="Responsible Owner"
                  required
                  error={fieldErrors.ownerUserId}
                >
                  <Select
                    id="ownerUserId"
                    value={form.ownerUserId}
                    onChange={(e) => setForm((p) => ({ ...p, ownerUserId: e.target.value }))}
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
              </div>

              <FormField id="description" label="Description" error={fieldErrors.description}>
                <Textarea
                  id="description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  disabled={submitting}
                />
              </FormField>

              {isEdit && (
                <label className="flex items-center gap-2 text-sm text-navy-900">
                  <input
                    type="checkbox"
                    checked={form.markChecked}
                    onChange={(e) => setForm((p) => ({ ...p, markChecked: e.target.checked }))}
                  />
                  Update lastCheckedAt timestamp to now
                </label>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button variant="outline" type="button" asChild>
                  <Link to={isEdit ? `/compliance/${id}` : listPathForCategory(presetCategory)}>Cancel</Link>
                </Button>
                <Button type="submit" disabled={submitting || isDemoMode}>
                  <Save className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Record'}</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

