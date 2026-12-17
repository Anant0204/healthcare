import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { HeartHandshake, AlertCircle, Lock, Mail, Loader2 } from 'lucide-react';
import {
  familyAcceptInvite,
  familyDemoLogin,
  familyLogin,
  fetchFamilyDemoStatus,
} from '@/services/familyPortalService';
import { BeaumontLogo } from '@/components/common/BeaumontLogo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { FormField } from '@/components/forms/FormField';

export function FamilyLoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();

  const isInviteRoute = location.pathname.includes('/family/accept-invite');
  const inviteToken = (searchParams.get('token') || '').trim();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [familyDemoEnabled, setFamilyDemoEnabled] = useState(false);

  useEffect(() => {
    if (isInviteRoute) return;
    let active = true;
    fetchFamilyDemoStatus()
      .then((res) => {
        if (active) setFamilyDemoEnabled(Boolean(res?.data?.demoLoginEnabled));
      })
      .catch(() => {
        if (active) setFamilyDemoEnabled(false);
      });
    return () => {
      active = false;
    };
  }, [isInviteRoute]);

  const handleDemoLogin = async () => {
    setError('');
    setDemoLoading(true);
    try {
      await familyDemoLogin();
      navigate('/family', { replace: true });
    } catch (err) {
      setError(err.message || 'Family demo login is not enabled on this server.');
    } finally {
      setDemoLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (isInviteRoute) {
      if (!inviteToken) {
        setError('Please use the invitation link sent to you by the care team.');
        return;
      }
      if (password.length < 12) {
        setError('Your password must be at least 12 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Both passwords must match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isInviteRoute) {
        await familyAcceptInvite({ token: inviteToken, password });
      } else {
        await familyLogin({ email: email.trim(), password });
      }
      navigate('/family', { replace: true });
    } catch (err) {
      setError(err.message || 'Unable to sign in to Family Portal.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-b from-teal-50/70 to-slate-50 px-4 py-8 text-base">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <BeaumontLogo size={52} variant="light" />
          <h1 className="text-2xl font-bold text-navy-900">Beaumont Connect</h1>
          <p className="text-sm text-slate-600">Family &amp; Next-of-Kin Portal</p>
        </div>

        <Card className="border-slate-200 shadow-md">
          <CardHeader>
            <CardTitle>{isInviteRoute ? 'Activate your account' : 'Welcome Back'}</CardTitle>
            <CardDescription className="text-sm text-slate-600">
              {isInviteRoute
                ? 'Choose a strong password (12+ characters with uppercase, lowercase, and a number) to activate your Family Portal.'
                : 'Sign in with your family email address and password.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            {isInviteRoute && !inviteToken ? (
              <div className="space-y-4">
                <div role="alert" className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>Please use the invitation link sent to you by the care team.</span>
                </div>
                <Link to="/family/login" className="block">
                  <Button variant="outline" className="w-full min-h-[44px]">
                    Go to Family Sign In
                  </Button>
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

                {!isInviteRoute && (
                  <FormField id="fam-email" label="Email Address" required>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <Input
                        id="fam-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="pl-9 min-h-[44px] text-base sm:text-sm"
                        required
                      />
                    </div>
                  </FormField>
                )}

                <FormField id="fam-pass" label={isInviteRoute ? 'New Password' : 'Password'} required>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
                    <PasswordInput
                      id="fam-pass"
                      autoComplete={isInviteRoute ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="pl-9 min-h-[44px] text-base sm:text-sm"
                      required
                    />
                  </div>
                </FormField>

                {isInviteRoute && (
                  <FormField id="fam-pass-confirm" label="Confirm Password" required>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
                      <PasswordInput
                        id="fam-pass-confirm"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        className="pl-9 min-h-[44px] text-base sm:text-sm"
                        required
                      />
                    </div>
                  </FormField>
                )}

                <Button type="submit" className="w-full min-h-[44px]" disabled={submitting || demoLoading}>
                  {submitting
                    ? 'Please wait...'
                    : isInviteRoute
                      ? 'Activate & Sign In'
                      : 'Sign In to Family Portal'}
                </Button>

                {!isInviteRoute && (
                  <p className="text-center text-xs text-slate-600 pt-1">
                    Forgot your password? Please contact the care team and ask for a reset link.
                  </p>
                )}

                {!isInviteRoute && familyDemoEnabled && (
                  <>
                    <div className="relative py-1">
                      <div className="absolute inset-0 flex items-center" aria-hidden="true">
                        <span className="w-full border-t border-slate-200" />
                      </div>
                      <div className="relative flex justify-center text-xs uppercase">
                        <span className="bg-white px-2 text-slate-400">or try demo</span>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      className="w-full min-h-[44px] border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100"
                      onClick={handleDemoLogin}
                      disabled={submitting || demoLoading}
                    >
                      {demoLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          <span>Opening Family Portal Demo...</span>
                        </>
                      ) : (
                        <>
                          <HeartHandshake className="mr-2 h-4 w-4" />
                          <span>Explore Family Portal Demo</span>
                        </>
                      )}
                    </Button>
                  </>
                )}
              </form>
            )}
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500">
          Are you a care staff member?{' '}
          <Link to="/login" className="font-medium text-teal-700 hover:underline">
            Go to Staff Login
          </Link>
        </p>
      </div>
    </div>
  );
}
