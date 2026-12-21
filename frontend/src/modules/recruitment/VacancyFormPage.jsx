import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Save } from 'lucide-react';
import { createVacancy, fetchVacancyById, updateVacancy } from '@/services/recruitmentService';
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

const VACANCY_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

export function VacancyFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { user, hasPermission, isDemoMode } = useAuth();

  const [form, setForm] = useState({
    vacancyCode: '',
    title: '',
    department: '',
    description: '',
    payType: '',
    payMin: '',
    payMax: '',
    requirements: '',
    status: 'DRAFT',
    closingDate: '',
    hiringManagerId: user?.id || '',
  });
  const [managers, setManagers] = useState([]);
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
          isEdit ? fetchVacancyById(id) : Promise.resolve(null),
          canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
          canManageStaff ? fetchLinkableUsers() : Promise.resolve([]),
        ]);

        if (!active) return;

        const map = new Map();
        if (user?.id) {
          map.set(user.id, { id: user.id, firstName: user.firstName, lastName: user.lastName });
        }
        for (const s of staffRes?.items || []) {
          if (s.user?.id && s.user.isActive !== false) {
            map.set(s.user.id, s.user);
          }
        }
        for (const u of linkable || []) {
          map.set(u.id, u);
        }
        if (existing?.hiringManager?.id) {
          map.set(existing.hiringManager.id, existing.hiringManager);
        }
        setManagers(Array.from(map.values()));

        if (existing) {
          setForm({
            vacancyCode: existing.vacancyCode || '',
            title: existing.title || '',
            department: existing.department || '',
            description: existing.description || '',
            payType: existing.payType || '',
            payMin: existing.payMin != null ? String(existing.payMin) : '',
            payMax: existing.payMax != null ? String(existing.payMax) : '',
            requirements: existing.requirements || '',
            status: existing.status || 'DRAFT',
            closingDate: existing.closingDate ? String(existing.closingDate).slice(0, 10) : '',
            hiringManagerId: existing.hiringManagerId || user?.id || '',
          });
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load vacancy form.');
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
    if (!isEdit && !VACANCY_CODE_REGEX.test(form.vacancyCode.trim().toUpperCase())) {
      errs.vacancyCode = 'Vacancy code must be 3–32 characters (letters, numbers, hyphens).';
    }
    if (!form.title.trim() || form.title.trim().length < 2) {
      errs.title = 'Title must be at least 2 characters.';
    }
    if (!form.description.trim() || form.description.trim().length < 5) {
      errs.description = 'Description must be at least 5 characters.';
    }
    if (!form.hiringManagerId) {
      errs.hiringManagerId = 'Hiring manager is required.';
    }
    const hasMin = form.payMin !== '' && form.payMin !== null;
    const hasMax = form.payMax !== '' && form.payMax !== null;
    if ((hasMin || hasMax) && !form.payType) {
      errs.payType = 'Please select Salary or Hourly.';
    }
    if (hasMin && hasMax && Number(form.payMax) < Number(form.payMin)) {
      errs.payMax = 'Maximum pay must be greater than or equal to minimum pay.';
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
        title: form.title.trim(),
        department: form.department.trim() || null,
        description: form.description.trim(),
        payType: form.payType || null,
        payMin: form.payMin !== '' ? Number(form.payMin) : null,
        payMax: form.payMax !== '' ? Number(form.payMax) : null,
        requirements: form.requirements.trim() || null,
        status: form.status,
        closingDate: form.closingDate || null,
        hiringManagerId: form.hiringManagerId,
      };

      const saved = isEdit
        ? await updateVacancy(id, basePayload)
        : await createVacancy({
            vacancyCode: form.vacancyCode.trim().toUpperCase(),
            ...basePayload,
          });

      navigate(`/recruitment/${saved.id}`, {
        state: { successMessage: isEdit ? 'Vacancy updated.' : 'Vacancy created.' },
      });
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
      setError(err.message || 'Unable to save vacancy.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Vacancy' : 'Create Vacancy'}
        description={
          isEdit
            ? 'Update vacancy details, closing date, and status.'
            : 'Publish or draft a new recruitment vacancy.'
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={isEdit ? `/recruitment/${id}` : '/recruitment'}>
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
          <CardTitle>Vacancy Details</CardTitle>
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
                  id="vacancyCode"
                  label="Vacancy Code"
                  required
                  error={fieldErrors.vacancyCode}
                >
                  <Input
                    id="vacancyCode"
                    value={form.vacancyCode}
                    onChange={handleChange('vacancyCode')}
                    disabled={isEdit || submitting}
                    placeholder="VAC-001"
                  />
                </FormField>

                <FormField id="title" label="Job Title" required error={fieldErrors.title}>
                  <Input
                    id="title"
                    value={form.title}
                    onChange={handleChange('title')}
                    disabled={submitting}
                    placeholder="Support Worker"
                  />
                </FormField>

                <FormField id="department" label="Department" error={fieldErrors.department}>
                  <Input
                    id="department"
                    value={form.department}
                    onChange={handleChange('department')}
                    disabled={submitting}
                    placeholder="Care Delivery"
                  />
                </FormField>

                <FormField
                  id="hiringManagerId"
                  label="Hiring Manager"
                  required
                  error={fieldErrors.hiringManagerId}
                >
                  <Select
                    id="hiringManagerId"
                    value={form.hiringManagerId}
                    onChange={handleChange('hiringManagerId')}
                    disabled={submitting}
                  >
                    <option value="">Select hiring manager...</option>
                    {managers.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.firstName} {m.lastName}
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
                    <option value="DRAFT">DRAFT</option>
                    <option value="OPEN">OPEN</option>
                    <option value="ON_HOLD">ON_HOLD</option>
                    <option value="CLOSED">CLOSED</option>
                  </Select>
                </FormField>

                <FormField id="closingDate" label="Closing Date" error={fieldErrors.closingDate}>
                  <Input
                    id="closingDate"
                    type="date"
                    value={form.closingDate}
                    onChange={handleChange('closingDate')}
                    disabled={submitting}
                  />
                </FormField>
              </div>

              <FormField
                id="description"
                label="Role Description"
                required
                error={fieldErrors.description}
              >
                <Textarea
                  id="description"
                  rows={4}
                  value={form.description}
                  onChange={handleChange('description')}
                  disabled={submitting}
                  placeholder="Describe responsibilities, shifts, and requirements..."
                />
              </FormField>

              <div className="space-y-4 border-t border-slate-200 pt-4">
                <div>
                  <h3 className="text-sm font-semibold text-navy-900">
                    Pay &amp; Requirements (Optional)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Specify salary or hourly pay range and key candidate requirements.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <FormField id="payType" label="Pay Type" error={fieldErrors.payType}>
                    <Select
                      id="payType"
                      value={form.payType}
                      onChange={handleChange('payType')}
                      disabled={submitting}
                    >
                      <option value="">Not specified</option>
                      <option value="SALARY">Salary (per year)</option>
                      <option value="HOURLY">Hourly (per hour)</option>
                    </Select>
                  </FormField>
                  <FormField id="payMin" label="Min Pay (£)" error={fieldErrors.payMin}>
                    <Input
                      id="payMin"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.payMin}
                      onChange={handleChange('payMin')}
                      disabled={submitting}
                      placeholder={form.payType === 'HOURLY' ? '12.50' : '25000'}
                    />
                  </FormField>
                  <FormField id="payMax" label="Max Pay (£)" error={fieldErrors.payMax}>
                    <Input
                      id="payMax"
                      type="number"
                      step="0.01"
                      min="0"
                      value={form.payMax}
                      onChange={handleChange('payMax')}
                      disabled={submitting}
                      placeholder={form.payType === 'HOURLY' ? '15.00' : '28000'}
                    />
                  </FormField>
                </div>
                <FormField id="requirements" label="Requirements" error={fieldErrors.requirements}>
                  <Textarea
                    id="requirements"
                    rows={3}
                    value={form.requirements}
                    onChange={handleChange('requirements')}
                    disabled={submitting}
                    placeholder="Qualifications, experience, registration requirements..."
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button variant="outline" type="button" asChild>
                  <Link to={isEdit ? `/recruitment/${id}` : '/recruitment'}>Cancel</Link>
                </Button>
                <Button type="submit" disabled={submitting || isDemoMode}>
                  <Save className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Vacancy'}</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

