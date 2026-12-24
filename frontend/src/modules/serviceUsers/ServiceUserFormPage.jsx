import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Save, AlertCircle, Loader2 } from 'lucide-react';
import {
  createServiceUser,
  fetchServiceUserById,
  updateServiceUser,
} from '@/services/serviceUserService';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormField } from '@/components/forms/FormField';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';

// Each contact is stored as <key>Name and <key>Phone.
const CARE_CONTACTS = [
  { key: 'doctor', label: 'Doctor (GP)' },
  { key: 'dentist', label: 'Dentist' },
  { key: 'optician', label: 'Optician' },
  { key: 'localAuthority', label: 'Local Authority' },
  { key: 'socialWorker', label: 'Social Worker' },
];
const HEALTH_FIELDS = ['nhsNumber', ...CARE_CONTACTS.flatMap((c) => [`${c.key}Name`, `${c.key}Phone`])];

const INITIAL_FORM = {
  referenceCode: '',
  firstName: '',
  lastName: '',
  preferredName: '',
  dateOfBirth: '',
  gender: '',
  phone: '',
  email: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  county: '',
  postcode: '',
  emergencyContactName: '',
  emergencyContactPhone: '',
  emergencyContactRel: '',
  ...Object.fromEntries(HEALTH_FIELDS.map((f) => [f, ''])),
};

export function ServiceUserFormPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { isDemoMode } = useAuth();

  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [pendingPhotos, setPendingPhotos] = useState([]);
  const [pendingDocs, setPendingDocs] = useState([]);

  useEffect(() => {
    if (!isEdit) return;
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const su = await fetchServiceUserById(id);
        if (active) {
          setForm({
            referenceCode: su.referenceCode || '',
            firstName: su.firstName || '',
            lastName: su.lastName || '',
            preferredName: su.preferredName || '',
            dateOfBirth: su.dateOfBirth ? String(su.dateOfBirth).slice(0, 10) : '',
            gender: su.gender || '',
            phone: su.phone || '',
            email: su.email || '',
            addressLine1: su.addressLine1 || '',
            addressLine2: su.addressLine2 || '',
            city: su.city || '',
            county: su.county || '',
            postcode: su.postcode || '',
            emergencyContactName: su.emergencyContactName || '',
            emergencyContactPhone: su.emergencyContactPhone || '',
            emergencyContactRel: su.emergencyContactRel || '',
            ...Object.fromEntries(HEALTH_FIELDS.map((f) => [f, su[f] || ''])),
          });
        }
      } catch (err) {
        if (active) {
          setError(err.message || 'Unable to load service user.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id, isEdit]);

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
      const payload = {
        ...form,
        preferredName: form.preferredName || null,
        gender: form.gender || null,
        phone: form.phone || null,
        email: form.email || null,
        addressLine2: form.addressLine2 || null,
        county: form.county || null,
      };

      const saved = isEdit
        ? await updateServiceUser(id, payload)
        : await createServiceUser(payload);

      let uploadWarning = '';
      const photoRes = await uploadPendingFiles({
        files: pendingPhotos,
        entityType: 'SERVICE_USER',
        entityId: saved.id,
        category: 'PROFILE_PHOTO',
        titlePrefix: `${saved.firstName} ${saved.lastName} Photo`,
      });
      const docRes = await uploadPendingFiles({
        files: pendingDocs,
        entityType: 'SERVICE_USER',
        entityId: saved.id,
        category: 'GENERAL',
      });
      const uploadError = (!photoRes.ok && photoRes.error) || (!docRes.ok && docRes.error);
      if (uploadError) {
        uploadWarning = `Saved, but the photo/file could not be uploaded: ${uploadError}. You can add it on this page.`;
      }

      navigate(`/service-users/${saved.id}`, {
        replace: true,
        state: {
          flash: isEdit
            ? 'Service user details updated successfully.'
            : 'Service user created successfully.',
          ...(uploadWarning ? { warningMessage: uploadWarning } : {}),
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
      setError(err.message || 'Failed to save service user.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEdit ? 'Edit Service User' : 'Add Service User'}
        description={
          isEdit
            ? 'Update personal, contact, address, and emergency contact details.'
            : 'Register a new service user record.'
        }
        actions={
          <Link to={isEdit ? `/service-users/${id}` : '/service-users'}>
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </Button>
          </Link>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading service user details...</p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal Details</CardTitle>
              <CardDescription>Identity and demographic details (non-clinical).</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <FormField
                id="su-ref"
                label="Reference Code"
                hint="3–32 chars (letters, numbers, hyphens)"
                error={fieldErrors.referenceCode}
                required
              >
                <Input
                  id="su-ref"
                  value={form.referenceCode}
                  onChange={(e) => updateField('referenceCode', e.target.value.toUpperCase())}
                  placeholder="SU-1001"
                  required
                />
              </FormField>

              <FormField id="su-first" label="First Name" error={fieldErrors.firstName} required>
                <Input
                  id="su-first"
                  value={form.firstName}
                  onChange={(e) => updateField('firstName', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="su-last" label="Last Name" error={fieldErrors.lastName} required>
                <Input
                  id="su-last"
                  value={form.lastName}
                  onChange={(e) => updateField('lastName', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="su-pref" label="Preferred Name" error={fieldErrors.preferredName}>
                <Input
                  id="su-pref"
                  value={form.preferredName}
                  onChange={(e) => updateField('preferredName', e.target.value)}
                />
              </FormField>

              <FormField id="su-dob" label="Date of Birth" error={fieldErrors.dateOfBirth} required>
                <Input
                  id="su-dob"
                  type="date"
                  value={form.dateOfBirth}
                  onChange={(e) => updateField('dateOfBirth', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="su-gender" label="Gender" error={fieldErrors.gender}>
                <Input
                  id="su-gender"
                  value={form.gender}
                  onChange={(e) => updateField('gender', e.target.value)}
                  placeholder="Optional"
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>NHS &amp; Care Contacts</CardTitle>
              <CardDescription>NHS number, doctor, dentist, optician, local authority, and social worker.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="su-nhs" label="NHS Number" hint="10 digits" error={fieldErrors.nhsNumber} className="sm:col-span-2">
                <Input
                  id="su-nhs"
                  value={form.nhsNumber}
                  onChange={(e) => updateField('nhsNumber', e.target.value)}
                  placeholder="943 476 5919"
                  inputMode="numeric"
                />
              </FormField>
              {CARE_CONTACTS.map(({ key, label }) => (
                <React.Fragment key={key}>
                  <FormField id={`su-${key}-name`} label={`${label} Name`} error={fieldErrors[`${key}Name`]}>
                    <Input
                      id={`su-${key}-name`}
                      value={form[`${key}Name`]}
                      onChange={(e) => updateField(`${key}Name`, e.target.value)}
                    />
                  </FormField>
                  <FormField id={`su-${key}-phone`} label={`${label} Phone`} error={fieldErrors[`${key}Phone`]}>
                    <Input
                      id={`su-${key}-phone`}
                      value={form[`${key}Phone`]}
                      onChange={(e) => updateField(`${key}Phone`, e.target.value)}
                    />
                  </FormField>
                </React.Fragment>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Contact &amp; Address</CardTitle>
              <CardDescription>Primary contact details and UK residential address.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FormField id="su-phone" label="Phone Number" error={fieldErrors.phone}>
                <Input
                  id="su-phone"
                  value={form.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                  placeholder="+44 20 7946 0000"
                />
              </FormField>

              <FormField id="su-email" label="Email Address" error={fieldErrors.email}>
                <Input
                  id="su-email"
                  type="email"
                  value={form.email}
                  onChange={(e) => updateField('email', e.target.value)}
                />
              </FormField>

              <FormField id="su-addr1" label="Address Line 1" error={fieldErrors.addressLine1} required>
                <Input
                  id="su-addr1"
                  value={form.addressLine1}
                  onChange={(e) => updateField('addressLine1', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="su-addr2" label="Address Line 2" error={fieldErrors.addressLine2}>
                <Input
                  id="su-addr2"
                  value={form.addressLine2}
                  onChange={(e) => updateField('addressLine2', e.target.value)}
                />
              </FormField>

              <FormField id="su-city" label="City / Town" error={fieldErrors.city} required>
                <Input
                  id="su-city"
                  value={form.city}
                  onChange={(e) => updateField('city', e.target.value)}
                  required
                />
              </FormField>

              <FormField id="su-county" label="County" error={fieldErrors.county}>
                <Input
                  id="su-county"
                  value={form.county}
                  onChange={(e) => updateField('county', e.target.value)}
                />
              </FormField>

              <FormField id="su-postcode" label="UK Postcode" error={fieldErrors.postcode} required>
                <Input
                  id="su-postcode"
                  value={form.postcode}
                  onChange={(e) => updateField('postcode', e.target.value.toUpperCase())}
                  placeholder="SW1A 1AA"
                  required
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Emergency Contact</CardTitle>
              <CardDescription>Primary next-of-kin or emergency contact.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField
                id="su-ec-name"
                label="Contact Name"
                error={fieldErrors.emergencyContactName}
                required
              >
                <Input
                  id="su-ec-name"
                  value={form.emergencyContactName}
                  onChange={(e) => updateField('emergencyContactName', e.target.value)}
                  required
                />
              </FormField>

              <FormField
                id="su-ec-phone"
                label="Contact Phone"
                error={fieldErrors.emergencyContactPhone}
                required
              >
                <Input
                  id="su-ec-phone"
                  value={form.emergencyContactPhone}
                  onChange={(e) => updateField('emergencyContactPhone', e.target.value)}
                  required
                />
              </FormField>

              <FormField
                id="su-ec-rel"
                label="Relationship"
                error={fieldErrors.emergencyContactRel}
                required
              >
                <Input
                  id="su-ec-rel"
                  value={form.emergencyContactRel}
                  onChange={(e) => updateField('emergencyContactRel', e.target.value)}
                  placeholder="e.g. Daughter, Sibling"
                  required
                />
              </FormField>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Photo & Documents</CardTitle>
              <CardDescription>Optional. Files are uploaded when you save.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <PendingFilePicker
                id="su-pending-photo"
                label={isEdit ? 'Change photo' : 'Add photo'}
                accept="images"
                files={pendingPhotos}
                onChange={setPendingPhotos}
                disabled={isDemoMode || submitting}
                helperText="Optional. JPG, PNG, or WEBP."
              />
              <PendingFilePicker
                id="su-pending-docs"
                label={isEdit ? 'Add documents' : 'Documents'}
                accept="documents"
                multiple
                files={pendingDocs}
                onChange={setPendingDocs}
                disabled={isDemoMode || submitting}
                helperText="Optional. PDF or DOCX."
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
                  <span>{isDemoMode ? 'Read-Only in Demo Mode' : isEdit ? 'Save Changes' : 'Create Service User'}</span>
                </>
              )}
            </Button>
            <Link to={isEdit ? `/service-users/${id}` : '/service-users'}>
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

