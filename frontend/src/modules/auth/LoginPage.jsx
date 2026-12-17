import React, { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Lock, Mail, Loader2, Eye, HeartHandshake } from 'lucide-react';
import { familyDemoLogin, familyLogin, fetchFamilyDemoStatus } from '@/services/familyPortalService';
import { BeaumontLogo } from '@/components/common/BeaumontLogo';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';
import { FormField } from '@/components/forms/FormField';

const DEMO_OPTIONS = [
  { role: 'ADMIN', label: 'Explore Admin Demo' },
  { role: 'CARE_MANAGER', label: 'Explore Care Manager Demo' },
  { role: 'NURSE', label: 'Explore Nurse Demo' },
  { role: 'CARE_WORKER', label: 'Explore Care Worker Demo' },
];

export function LoginPage() {
  const { isAuthenticated, login, loginDemo } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoSubmittingRole, setDemoSubmittingRole] = useState(null);
  const [familyDemoEnabled, setFamilyDemoEnabled] = useState(() => {
    try {
      return sessionStorage.getItem('br_family_demo_enabled') === 'true';
    } catch {
      return false;
    }
  });
  const [demoStatusLoading, setDemoStatusLoading] = useState(() => {
    try {
      return sessionStorage.getItem('br_family_demo_enabled') === null;
    } catch {
      return true;
    }
  });

  useEffect(() => {
    let active = true;
    fetchFamilyDemoStatus()
      .then((res) => {
        const enabled = Boolean(res?.data?.demoLoginEnabled);
        try {
          sessionStorage.setItem('br_family_demo_enabled', String(enabled));
        } catch {
          // Ignore storage restrictions
        }
        if (active) setFamilyDemoEnabled(enabled);
      })
      .catch(() => {
        if (active) setFamilyDemoEnabled(false);
      })
      .finally(() => {
        if (active) setDemoStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const validate = () => {
    const errors = {};
    if (!email.trim()) {
      errors.email = 'Email address is required.';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Please enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validate()) return;

    setSubmitting(true);
    try {
      await login({ email: email.trim(), password });
      navigate('/', { replace: true });
    } catch (err) {
      // One sign-in page for everyone: if no staff account matches, try the family portal account.
      if (err.status === 401 && err.code === 'INVALID_CREDENTIALS') {
        try {
          await familyLogin({ email: email.trim(), password });
          navigate('/family', { replace: true });
          return;
        } catch (famErr) {
          if (famErr.status && famErr.status !== 401) {
            setServerError(famErr.message || 'Unable to sign in.');
            return;
          }
        }
      }
      setServerError(err.message || 'Unable to sign in. Please check your credentials.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (role) => {
    setServerError('');
    setFieldErrors({});
    setDemoSubmittingRole(role);
    try {
      await loginDemo(role);
      navigate('/', { replace: true });
    } catch (err) {
      setServerError(
        err.message || 'Demo account is not configured on this server.'
      );
    } finally {
      setDemoSubmittingRole(null);
    }
  };

  const handleFamilyDemoLogin = async () => {
    setServerError('');
    setFieldErrors({});
    setDemoSubmittingRole('FAMILY');
    try {
      await familyDemoLogin();
      navigate('/family', { replace: true });
    } catch (err) {
      setServerError(err.message || 'Family demo account is not configured on this server.');
    } finally {
      setDemoSubmittingRole(null);
    }
  };

  const isBusy = submitting || Boolean(demoSubmittingRole);

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center space-y-2">
          <BeaumontLogo size={56} variant="light" className="drop-shadow-xs" />
          <h1 className="text-2xl font-bold tracking-wider text-navy-900 uppercase">
            Beaumont Ridge
          </h1>
          <p className="text-xs font-medium tracking-[0.22em] text-slate-600 uppercase">
            Care Group
          </p>
        </div>

        <Card className="shadow-md border-slate-200">
          <CardHeader>
            <CardTitle>Sign in to your account</CardTitle>
            <CardDescription>
              Staff and family members sign in here with their email and password.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {serverError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-xs sm:text-sm text-red-700"
                >
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                  <span className="break-words">{serverError}</span>
                </div>
              )}

              <FormField id="login-email" label="Email Address" error={fieldErrors.email} required>
                <div className="relative">
                  <Mail
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <Input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    placeholder="name@beaumontridge.org"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="pl-9"
                    disabled={submitting}
                  />
                </div>
              </FormField>

              <FormField id="login-password" label="Password" error={fieldErrors.password} required>
                <div className="relative">
                  <Lock
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <PasswordInput
                    id="login-password"
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pl-9"
                    disabled={submitting}
                  />
                </div>
              </FormField>

              <div className="space-y-2.5 pt-1">
                <Button type="submit" className="w-full" disabled={isBusy}>
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Signing in...</span>
                    </>
                  ) : (
                    <span>Sign In</span>
                  )}
                </Button>

                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center" aria-hidden="true">
                    <span className="w-full border-t border-slate-200" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-slate-400">or explore a role demo</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DEMO_OPTIONS.map((opt) => {
                    const loadingThis = demoSubmittingRole === opt.role;
                    return (
                      <Button
                        key={opt.role}
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-full justify-center"
                        onClick={() => handleDemoLogin(opt.role)}
                        disabled={isBusy}
                      >
                        {loadingThis ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            <span>Signing in...</span>
                          </>
                        ) : (
                          <>
                            <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            <span className="truncate">{opt.label}</span>
                          </>
                        )}
                      </Button>
                    );
                  })}
                  {demoStatusLoading && !familyDemoEnabled && (
                    <div
                      aria-hidden="true"
                      className="h-9 w-full animate-pulse rounded-md border border-teal-100 bg-teal-50/60 sm:col-span-2"
                    />
                  )}
                  {familyDemoEnabled && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-center border-teal-200 bg-teal-50/70 text-teal-800 hover:bg-teal-100 sm:col-span-2"
                      onClick={handleFamilyDemoLogin}
                      disabled={isBusy}
                    >
                      {demoSubmittingRole === 'FAMILY' ? (
                        <>
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          <span>Signing in...</span>
                        </>
                      ) : (
                        <>
                          <HeartHandshake className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>Explore Family Portal Demo</span>
                        </>
                      )}
                    </Button>
                  )}
                </div>
              </div>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-xs text-slate-500">
          Account access is managed by the care team. Forgot your password? Please ask the care team for a reset link.
        </p>
      </div>
    </div>
  );
}

