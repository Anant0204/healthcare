import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Save } from 'lucide-react';
import {
  createStaffProfile,
  fetchLinkableUsers,
  fetchStaffById,
  updateStaffProfile,
} from '@/services/staffService';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

const EMPLOYEE_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

const STAFF_DOC_CATEGORIES = [
  { value: 'GENERAL', label: 'General' },
  { value: 'EVIDENCE', label: 'Evidence' },
  { value: 'CERTIFICATE', label: 'Certificate' },
  { value: 'POLICY_DOCUMENT', label: 'Policy Document' },
  { value: 'RISK_ASSESSMENT', label: 'Risk Assessment' },
];

export function StaffFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { isDemoMode } = useAuth();

  const [form, setForm] = useState({
    employeeCode: '',
    userId: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    jobTitle: '',
    department: '',
    employmentType: '',
    employmentStatus: 'ACTIVE',
    startDate: '',
    endDate: '',
    nextOfKinName: '',
    nextOfKinRelationship: '',
    nextOfKinPhone: '',
    nextOfKinEmail: '',
    nextOfKinAddress: '',
    disabilityNotes: '',
    allergies: '',
    reasonableAdjustments: '',
  });

  const [linkableUsers, setLinkableUsers] = useState([]);
  const [currentlyLinkedUser, setCurrentlyLinkedUser] = useState(null);
  const [expectedUpdatedAt, setExpectedUpdatedAt] = useState(null);
  const [loading, setLoading] = useState(true);
  const [savedStatus, setSavedStatus] = useState('');
  const [confirmingTermination, setConfirmingTermination] = useState(false);
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [pendingDocs, setPendingDocs] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [usersList, existingStaff] = await Promise.all([
          fetchLinkableUsers(),
          isEdit ? fetchStaffById(id) : Promise.resolve(null),
        ]);
        if (!active) return;
        setLinkableUsers(usersList || []);

        if (existingStaff) {
          setCurrentlyLinkedUser(existingStaff.user || null);
          setSavedStatus(existingStaff.employmentStatus || '');
          setExpectedUpdatedAt(existingStaff.updatedAt || null);
          setForm({
            employeeCode: existingStaff.employeeCode || '',
            userId: existingStaff.userId || '',
            firstName: existingStaff.firstName || '',
            lastName: existingStaff.lastName || '',
            email: existingStaff.email || '',
            phone: existingStaff.phone || '',
            jobTitle: existingStaff.jobTitle || '',
            department: existingStaff.department || '',
            employmentType: existingStaff.employmentType || '',
            employmentStatus: existingStaff.employmentStatus || 'ACTIVE',
            startDate: toDateInput(existingStaff.startDate),
            endDate: toDateInput(existingStaff.endDate),
            nextOfKinName: existingStaff.nextOfKinName || '',
            nextOfKinRelationship: existingStaff.nextOfKinRelationship || '',
            nextOfKinPhone: existingStaff.nextOfKinPhone || '',
            nextOfKinEmail: existingStaff.nextOfKinEmail || '',
            nextOfKinAddress: existingStaff.nextOfKinAddress || '',
            disabilityNotes: existingStaff.disabilityNotes || '',
            allergies: existingStaff.allergies || '',
            reasonableAdjustments: existingStaff.reasonableAdjustments || '',
          });
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load staff form data.');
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
    const val = e.target.value;
    setForm((prev) => {
      const next = { ...prev, [field]: val };
      if (field === 'userId' && val) {
        const selected =
          linkableUsers.find((u) => u.id === val) ||
          (currentlyLinkedUser?.id === val ? currentlyLinkedUser : null);
        // Staff email must match the login email to link, so take the login's email.
        if (selected) {
          next.email = selected.email;
        }
      }
      return next;
    });
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateClient = () => {
    const errs = {};
    if (!isEdit) {
      const code = form.employeeCode.trim().toUpperCase();
      if (!EMPLOYEE_CODE_REGEX.test(code)) {
        errs.employeeCode = 'Employee code must be 3–32 characters (letters, numbers, hyphens).';
      }
    }
    if (!form.firstName.trim()) errs.firstName = 'First name is required.';
    if (!form.lastName.trim()) errs.lastName = 'Last name is required.';
    if (!form.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (!form.jobTitle.trim() || form.jobTitle.trim().length < 2) {
      errs.jobTitle = 'Job title must be at least 2 characters.';
    }
    if (!form.startDate) errs.startDate = 'Start date is required.';
    if (form.endDate && form.startDate && form.endDate < form.startDate) {
      errs.endDate = 'End date must be on or after start date.';
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const userOptions = [
    ...(currentlyLinkedUser ? [currentlyLinkedUser] : []),
    ...linkableUsers.filter((u) => u.id !== currentlyLinkedUser?.id),
  ];

  // The server deactivates the linked login when a termination or a link is new.
  const loginToDeactivate =
    form.employmentStatus === 'TERMINATED' &&
    (savedStatus !== 'TERMINATED' || form.userId !== (currentlyLinkedUser?.id || ''))
      ? userOptions.find((u) => u.id === form.userId && u.isActive)
      : undefined;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (submitting || isDemoMode) return;
    setError('');
    if (!validateClient()) return;
    if (loginToDeactivate) {
      setConfirmingTermination(true);
      return;
    }
    save();
  };

  const save = async () => {
    setSubmitting(true);
    try {
      const basePayload = {
        userId: form.userId ? form.userId : null,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() || null,
        jobTitle: form.jobTitle.trim(),
        department: form.department.trim() || null,
        employmentType: form.employmentType.trim() || null,
        employmentStatus: form.employmentStatus,
        startDate: form.startDate,
        endDate: form.endDate || null,
        nextOfKinName: form.nextOfKinName.trim() || null,
        nextOfKinRelationship: form.nextOfKinRelationship.trim() || null,
        nextOfKinPhone: form.nextOfKinPhone.trim() || null,
        nextOfKinEmail: form.nextOfKinEmail.trim() || null,
        nextOfKinAddress: form.nextOfKinAddress.trim() || null,
        disabilityNotes: form.disabilityNotes.trim() || null,
        allergies: form.allergies.trim() || null,
        reasonableAdjustments: form.reasonableAdjustments.trim() || null,
      };

      let saved;
      if (isEdit) {
        saved = await updateStaffProfile(id, {
          ...basePayload,
          ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
        });
      } else {
        saved = await createStaffProfile({
          employeeCode: form.employeeCode.trim().toUpperCase(),
          ...basePayload,
        });
      }
      let uploadWarning = '';
      const photoRes = await uploadPendingFiles({
        files: pendingPhotos,
        entityType: 'STAFF_PROFILE',
        entityId: saved.id,
        category: 'PROFILE_PHOTO',
        titlePrefix: `${saved.firstName} ${saved.lastName} Photo`,
      });
      const docRes = await uploadPendingFiles({
        files: pendingDocs,
        entityType: 'STAFF_PROFILE',
        entityId: saved.id,
        category: 'GENERAL',
      });
      const uploadError = (!photoRes.ok && photoRes.error) || (!docRes.ok && docRes.error);
      if (uploadError) {
        uploadWarning = `Saved, but the photo/file could not be uploaded: ${uploadError}. You can add it on this page.`;
      }
      navigate(`/staff-records/${saved.id}`, {
        state: {
          successMessage: isEdit ? 'Staff profile updated.' : 'Staff profile created.',
          ...(uploadWarning ? { warningMessage: uploadWarning } : {}),
        },
      });
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) {
        setFieldErrors(mapped);
      }
      setError(err.message || 'Unable to save staff profile.');
    } finally {
      setSubmitting(false);
      setConfirmingTermination(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Staff Profile' : 'Add Staff Profile'}
        description={
          isEdit
            ? 'Update employee details, employment status, and linked login account.'
            : 'Create a new staff profile with optional login account linking.'
        }
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link to={isEdit ? `/staff-records/${id}` : '/staff-records'}>
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Link>
          </Button>
        }
      />

      {isDemoMode && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Demo mode is read-only. Creating or editing staff profiles is disabled.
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

      <Card>
        <CardHeader>
          <CardTitle>Employee Information</CardTitle>
          <CardDescription>
            Fields marked with * are required. Linking a login user synchronizes email and policy
            acknowledgements.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map((n) => (
                <div key={n} className="h-10 animate-pulse rounded bg-slate-100" />
              ))}
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <FormField
                  id="employeeCode"
                  label="Employee Code"
                  required
                  error={fieldErrors.employeeCode}
                  hint={isEdit ? 'Employee code cannot be changed after creation.' : '3–32 uppercase letters, numbers, or hyphens'}
                >
                  <Input
                    id="employeeCode"
                    value={form.employeeCode}
                    onChange={handleChange('employeeCode')}
                    disabled={isEdit || submitting}
                    placeholder="EMP-001"
                  />
                </FormField>

                <FormField
                  id="userId"
                  label="Linked System User (Optional)"
                  error={fieldErrors.userId}
                  hint="Link a login so this employee can sign in and see My Supervisions, policies, etc. Their email is set to the login email."
                >
                  <Select
                    id="userId"
                    value={form.userId}
                    onChange={handleChange('userId')}
                    disabled={submitting}
                  >
                    <option value="">No linked login account</option>
                    {userOptions.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.firstName} {u.lastName} ({u.email}) — {u.role?.name || 'User'}
                      </option>
                    ))}
                  </Select>
                </FormField>

                <FormField id="firstName" label="First Name" required error={fieldErrors.firstName}>
                  <Input
                    id="firstName"
                    value={form.firstName}
                    onChange={handleChange('firstName')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="lastName" label="Last Name" required error={fieldErrors.lastName}>
                  <Input
                    id="lastName"
                    value={form.lastName}
                    onChange={handleChange('lastName')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField
                  id="email"
                  label="Email Address"
                  required
                  error={fieldErrors.email}
                  hint="Case-insensitively unique across staff and user accounts"
                >
                  <Input
                    id="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange('email')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="phone" label="Phone Number" error={fieldErrors.phone}>
                  <Input
                    id="phone"
                    value={form.phone}
                    onChange={handleChange('phone')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="jobTitle" label="Job Title" required error={fieldErrors.jobTitle}>
                  <Input
                    id="jobTitle"
                    value={form.jobTitle}
                    onChange={handleChange('jobTitle')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="department" label="Department" error={fieldErrors.department}>
                  <Input
                    id="department"
                    value={form.department}
                    onChange={handleChange('department')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField
                  id="employmentType"
                  label="Employment Type"
                  error={fieldErrors.employmentType}
                  hint="e.g. Full-Time, Part-Time, Bank"
                >
                  <Input
                    id="employmentType"
                    value={form.employmentType}
                    onChange={handleChange('employmentType')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField
                  id="employmentStatus"
                  label="Employment Status"
                  required
                  error={fieldErrors.employmentStatus}
                >
                  <Select
                    id="employmentStatus"
                    value={form.employmentStatus}
                    onChange={handleChange('employmentStatus')}
                    disabled={submitting}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="ON_LEAVE">ON_LEAVE</option>
                    <option value="SUSPENDED">SUSPENDED</option>
                    <option value="TERMINATED">TERMINATED</option>
                  </Select>
                </FormField>

                <FormField id="startDate" label="Start Date" required error={fieldErrors.startDate}>
                  <Input
                    id="startDate"
                    type="date"
                    value={form.startDate}
                    onChange={handleChange('startDate')}
                    disabled={submitting}
                  />
                </FormField>

                <FormField id="endDate" label="End Date" error={fieldErrors.endDate}>
                  <Input
                    id="endDate"
                    type="date"
                    value={form.endDate}
                    onChange={handleChange('endDate')}
                    disabled={submitting}
                  />
                </FormField>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <PendingFilePicker
                  id="staff-pending-photo"
                  label={isEdit ? 'Change photo' : 'Add photo'}
                  accept="images"
                  files={pendingPhotos}
                  onChange={setPendingPhotos}
                  disabled={submitting || isDemoMode}
                  helperText="Optional. JPG, PNG, or WEBP."
                />
                <PendingFilePicker
                  id="staff-pending-docs"
                  label={isEdit ? 'Add documents' : 'Documents'}
                  multiple
                  maxFiles={10}
                  files={pendingDocs}
                  onChange={setPendingDocs}
                  categories={STAFF_DOC_CATEGORIES}
                  disabled={submitting || isDemoMode}
                  helperText="Optional. Pick one or more files (up to 10) and choose a category for each. JPG, PNG, WEBP, PDF, or DOCX."
                />
              </div>

              <div className="space-y-4 border-t border-slate-200 pt-4">
                <div>
                  <h3 className="text-sm font-semibold text-navy-900">Next of Kin</h3>
                  <p className="text-xs text-slate-500">Optional emergency family contact details.</p>
                </div>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <FormField id="nextOfKinName" label="Name" error={fieldErrors.nextOfKinName}>
                    <Input
                      id="nextOfKinName"
                      value={form.nextOfKinName}
                      onChange={handleChange('nextOfKinName')}
                      disabled={submitting}
                    />
                  </FormField>
                  <FormField
                    id="nextOfKinRelationship"
                    label="Relationship"
                    error={fieldErrors.nextOfKinRelationship}
                  >
                    <Input
                      id="nextOfKinRelationship"
                      value={form.nextOfKinRelationship}
                      onChange={handleChange('nextOfKinRelationship')}
                      disabled={submitting}
                      placeholder="e.g. Spouse, Parent"
                    />
                  </FormField>
                  <FormField id="nextOfKinPhone" label="Phone" error={fieldErrors.nextOfKinPhone}>
                    <Input
                      id="nextOfKinPhone"
                      value={form.nextOfKinPhone}
                      onChange={handleChange('nextOfKinPhone')}
                      disabled={submitting}
                    />
                  </FormField>
                  <FormField id="nextOfKinEmail" label="Email" error={fieldErrors.nextOfKinEmail}>
                    <Input
                      id="nextOfKinEmail"
                      type="email"
                      value={form.nextOfKinEmail}
                      onChange={handleChange('nextOfKinEmail')}
                      disabled={submitting}
                    />
                  </FormField>
                </div>
                <FormField id="nextOfKinAddress" label="Address" error={fieldErrors.nextOfKinAddress}>
                  <Textarea
                    id="nextOfKinAddress"
                    rows={2}
                    value={form.nextOfKinAddress}
                    onChange={handleChange('nextOfKinAddress')}
                    disabled={submitting}
                  />
                </FormField>
              </div>

              <div className="space-y-4 border-t border-slate-200 pt-4">
                <div>
                  <h3 className="text-sm font-semibold text-navy-900">
                    Health, Disability &amp; Allergies
                  </h3>
                  <p className="text-xs text-amber-700">
                    Sensitive personal data — visible only to staff administrators with manage permissions.
                  </p>
                </div>
                <FormField
                  id="disabilityNotes"
                  label="Disability / Health Notes"
                  error={fieldErrors.disabilityNotes}
                >
                  <Textarea
                    id="disabilityNotes"
                    rows={2}
                    value={form.disabilityNotes}
                    onChange={handleChange('disabilityNotes')}
                    disabled={submitting}
                  />
                </FormField>
                <FormField id="allergies" label="Allergies" error={fieldErrors.allergies}>
                  <Textarea
                    id="allergies"
                    rows={2}
                    value={form.allergies}
                    onChange={handleChange('allergies')}
                    disabled={submitting}
                  />
                </FormField>
                <FormField
                  id="reasonableAdjustments"
                  label="Reasonable Adjustments"
                  error={fieldErrors.reasonableAdjustments}
                >
                  <Textarea
                    id="reasonableAdjustments"
                    rows={2}
                    value={form.reasonableAdjustments}
                    onChange={handleChange('reasonableAdjustments')}
                    disabled={submitting}
                  />
                </FormField>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
                <Button variant="outline" type="button" asChild>
                  <Link to={isEdit ? `/staff-records/${id}` : '/staff-records'}>Cancel</Link>
                </Button>
                <Button type="submit" disabled={submitting || isDemoMode}>
                  <Save className="h-4 w-4" />
                  <span>{submitting ? 'Saving...' : isEdit ? 'Save Changes' : 'Create Staff Profile'}</span>
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmingTermination}
        title="Terminate and deactivate login?"
        description={`Saving as TERMINATED also deactivates the login ${loginToDeactivate?.email || ''}. They will be signed out and unable to sign in again.`}
        confirmLabel="Terminate Employee"
        loadingLabel="Saving..."
        loading={submitting}
        onConfirm={save}
        onCancel={() => setConfirmingTermination(false)}
      />
    </div>
  );
}

