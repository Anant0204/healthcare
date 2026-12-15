import React, { useState } from 'react';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import { changePassword } from '@/services/authService';
import { extractFieldErrors } from '@/utils/formErrors';
import { isStrongPassword, PASSWORD_HINT } from '@/utils/password';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { PasswordInput } from '@/components/ui/password-input';

const EMPTY_FORM = { currentPassword: '', newPassword: '', confirmPassword: '' };

export function ChangePasswordPage() {
  const { user, isDemoMode } = useAuth();
  const [form, setForm] = useState(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (field) => (e) => {
    setForm((prev) => ({ ...prev, [field]: e.target.value }));
    setFieldErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);

    const errs = {};
    if (!form.currentPassword) errs.currentPassword = 'Current password is required.';
    if (!isStrongPassword(form.newPassword)) errs.newPassword = PASSWORD_HINT;
    else if (form.newPassword === form.currentPassword) {
      errs.newPassword = 'New password must be different from the current password.';
    }
    if (form.confirmPassword !== form.newPassword) errs.confirmPassword = 'Passwords do not match.';
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSubmitting(true);
    try {
      await changePassword({ currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm(EMPTY_FORM);
      setSuccess(true);
    } catch (err) {
      if (err.code === 'INVALID_CURRENT_PASSWORD') {
        setFieldErrors({ currentPassword: err.message });
      } else {
        setFieldErrors(extractFieldErrors(err));
        setError(err.message || 'Unable to change password.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const fields = [
    { id: 'currentPassword', label: 'Current Password', autoComplete: 'current-password' },
    { id: 'newPassword', label: 'New Password', autoComplete: 'new-password', hint: PASSWORD_HINT },
    { id: 'confirmPassword', label: 'Confirm New Password', autoComplete: 'new-password' },
  ];

  return (
    <div className="max-w-xl space-y-6">
      <PageHeader title="Change Password" description={`Signed in as ${user?.email}`} />

      {isDemoMode && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          Demo mode is read-only. Changing the password is disabled.
        </div>
      )}
      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
          <span>Password changed. Your other devices will need to sign in again.</span>
        </div>
      )}

      <Card>
        <CardContent className="pt-4 sm:pt-6">
          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {fields.map(({ id, label, autoComplete, hint }) => (
              <FormField key={id} id={id} label={label} hint={hint} error={fieldErrors[id]} required>
                <PasswordInput
                  id={id}
                  value={form[id]}
                  onChange={handleChange(id)}
                  autoComplete={autoComplete}
                  disabled={submitting || isDemoMode}
                />
              </FormField>
            ))}
            <div className="flex justify-end">
              <Button type="submit" disabled={submitting || isDemoMode}>
                {submitting ? 'Saving...' : 'Change Password'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
