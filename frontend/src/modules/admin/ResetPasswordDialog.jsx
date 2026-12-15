import React, { useEffect, useState } from 'react';
import { resetUserPassword } from '@/services/adminService';
import { isStrongPassword, PASSWORD_HINT } from '@/utils/password';
import { FormField } from '@/components/forms/FormField';
import { Button } from '@/components/ui/button';
import { PasswordInput } from '@/components/ui/password-input';

export function ResetPasswordDialog({ user, onClose, onDone }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [submitting, onClose]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isStrongPassword(password)) {
      setError(PASSWORD_HINT);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await resetUserPassword(user.id, password);
      onDone();
    } catch (err) {
      const detailMessage = Array.isArray(err?.details) && err.details.length > 0
        ? err.details.map((d) => d.message).filter(Boolean).join(' ')
        : '';
      setError(detailMessage || err.message || 'Unable to reset password.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="reset-password-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xl"
        noValidate
      >
        <div>
          <h3 id="reset-password-title" className="text-base font-semibold text-navy-900">
            Reset password for {user.firstName} {user.lastName}
          </h3>
          <p className="mt-1 break-words text-sm text-slate-600">
            {user.email} will be signed out on all devices and must use this new password. Ask them
            to change it after signing in.
          </p>
        </div>
        <FormField id="reset-password" label="Temporary Password" hint={PASSWORD_HINT} error={error} required>
          <PasswordInput
            id="reset-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="new-password"
            disabled={submitting}
            autoFocus
          />
        </FormField>
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" size="sm" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" size="sm" disabled={submitting || !password}>
            {submitting ? 'Saving...' : 'Reset Password'}
          </Button>
        </div>
      </form>
    </div>
  );
}
