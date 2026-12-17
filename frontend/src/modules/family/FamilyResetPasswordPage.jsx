import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, KeyRound, Lock } from 'lucide-react';
import { familyResetPassword } from '@/services/familyPortalService';
import { BeaumontLogo } from '@/components/common/BeaumontLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { FormField } from '@/components/forms/FormField';

export function FamilyResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const qToken = searchParams.get('token');
    if (qToken) setToken(qToken);
  }, [searchParams]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (!token.trim()) {
      setError('Please enter your password reset token.');
      return;
    }
    if (password.length < 12) {
      setError('Your new password must be at least 12 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Both passwords must match.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await familyResetPassword({ token: token.trim(), password });
      setSuccess(res?.data?.message || 'Your password has been updated. You can now sign in.');
      setPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err.message || 'Could not reset your password. Please ask the care team for a new link.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-b from-teal-50/70 to-slate-50 px-4 py-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <BeaumontLogo size={52} variant="light" />
          <h1 className="text-2xl font-bold text-navy-900">Beaumont Connect</h1>
          <p className="text-sm text-slate-600">Reset Your Family Portal Password</p>
        </div>

        <Card className="border-slate-200 shadow-md">
          <CardHeader>
            <CardTitle>Choose a New Password</CardTitle>
            <CardDescription>
              Use at least 12 characters, including an uppercase letter, a lowercase letter, and a number.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {success ? (
              <div className="space-y-4">
                <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{success}</span>
                </div>
                <Link to="/family/login" className="block">
                  <Button className="w-full min-h-[44px]">Go to Family Portal Sign In</Button>
                </Link>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {error && (
                  <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}

                <FormField id="frp-token" label="Reset Token" required>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input id="frp-token" value={token} onChange={(e) => setToken(e.target.value)} className="pl-9" required />
                  </div>
                </FormField>

                <FormField id="frp-pass" label="New Password" required>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
                    <PasswordInput id="frp-pass" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9" required />
                  </div>
                </FormField>

                <FormField id="frp-pass2" label="Confirm New Password" required>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
                    <PasswordInput id="frp-pass2" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="pl-9" required />
                  </div>
                </FormField>

                <Button type="submit" className="w-full min-h-[44px]" disabled={submitting}>
                  {submitting ? 'Updating Password...' : 'Save New Password'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500">
          Remembered your password?{' '}
          <Link to="/family/login" className="font-medium text-teal-700 hover:underline">
            Back to Family Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
