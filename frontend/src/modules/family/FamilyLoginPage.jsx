import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { HeartHandshake, AlertCircle, Lock, Mail, KeyRound, Loader2 } from 'lucide-react';
import { familyAcceptInvite, familyDemoLogin, familyLogin, fetchFamilyDemoStatus } from '@/services/familyPortalService';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { FormField } from '@/components/forms/FormField';

export function FamilyLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialToken = searchParams.get('token') || '';

  const [mode, setMode] = useState(initialToken ? 'invite' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [token, setToken] = useState(initialToken);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [familyDemoEnabled, setFamilyDemoEnabled] = useState(false);

  useEffect(() => {
    const qToken = searchParams.get('token');
    if (qToken) {
      setToken(qToken);
      setMode('invite');
    }
  }, [searchParams]);

  useEffect(() => {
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
  }, []);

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
    setSubmitting(true);
    try {
      if (mode === 'invite') {
        await familyAcceptInvite({ token: token.trim(), password });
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
    <div className="flex min-h-screen flex-col justify-center bg-gradient-to-b from-teal-50/70 to-slate-50 px-4 py-8">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-600 text-white shadow-sm">
            <HeartHandshake className="h-7 w-7" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-navy-900">Beaumont Connect</h1>
          <p className="text-sm text-slate-600">Family &amp; Authorised Next-of-Kin Portal</p>
        </div>

        <Card className="border-slate-200 shadow-md">
          <CardHeader>
            <div className="flex gap-2 pb-2">
              <Button type="button" size="sm" variant={mode === 'login' ? 'default' : 'outline'} onClick={() => setMode('login')}>
                Sign In
              </Button>
              <Button type="button" size="sm" variant={mode === 'invite' ? 'default' : 'outline'} onClick={() => setMode('invite')}>
                Accept Invitation
              </Button>
            </div>
            <CardTitle>{mode === 'invite' ? 'Activate Your Family Account' : 'Welcome Back'}</CardTitle>
            <CardDescription>
              {mode === 'invite'
                ? 'Enter your invitation token and choose a 12+ character password.'
                : 'Sign in with your invited family email and password.'}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              {mode === 'invite' ? (
                <FormField id="fam-token" label="Invitation Token" required>
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input id="fam-token" value={token} onChange={(e) => setToken(e.target.value)} className="pl-9" required />
                  </div>
                </FormField>
              ) : (
                <FormField id="fam-email" label="Email Address" required>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <Input id="fam-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="pl-9" required />
                  </div>
                </FormField>
              )}

              <FormField id="fam-pass" label="Password" required>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 z-10" />
                  <PasswordInput id="fam-pass" value={password} onChange={(e) => setPassword(e.target.value)} className="pl-9" required />
                </div>
              </FormField>

              <Button type="submit" className="w-full" disabled={submitting || demoLoading}>
                {submitting ? 'Please wait...' : mode === 'invite' ? 'Activate & Sign In' : 'Sign In to Family Portal'}
              </Button>

              {familyDemoEnabled && (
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
                    className="w-full border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100"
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
