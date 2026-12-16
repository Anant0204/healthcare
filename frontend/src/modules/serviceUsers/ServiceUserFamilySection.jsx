import React, { useEffect, useState } from 'react';
import { HeartHandshake, Plus, ShieldCheck, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  staffCreateCareUpdate,
  staffCreateFamilyLink,
  staffFetchFamilyLinks,
  staffRecordConsent,
  staffUpdatePermissions,
} from '@/services/familyPortalService';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';

const FAMILY_MODULES = [
  'CARE_UPDATES',
  'APPOINTMENTS',
  'CARE_PLANS',
  'ACTIVITIES',
  'MESSAGES',
  'DOCUMENTS',
  'FEEDBACK',
  'CONCERNS',
  'NOTIFICATIONS',
];

export function ServiceUserFamilySection({ serviceUserId }) {
  const { hasPermission, isDemoMode } = useAuth();
  const canEdit = hasPermission('service_users:edit');

  const [links, setLinks] = useState([]);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [inviteTokenOutput, setInviteTokenOutput] = useState('');

  const [inviteForm, setInviteForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    relationshipType: 'NEXT_OF_KIN',
  });
  const [updateForm, setUpdateForm] = useState({ title: '', summaryText: '', wellbeingMood: '' });

  const loadLinks = async () => {
    try {
      const res = await staffFetchFamilyLinks(serviceUserId);
      setLinks(res.data?.items || []);
    } catch {
      // Ignore if Family tables not yet migrated in older env
    }
  };

  useEffect(() => {
    if (serviceUserId) loadLinks();
  }, [serviceUserId]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!canEdit || isDemoMode) return;
    setError('');
    setSuccess('');
    setInviteTokenOutput('');
    try {
      const res = await staffCreateFamilyLink(serviceUserId, inviteForm);
      setSuccess('Family link created.');
      if (res.data?.inviteToken) {
        setInviteTokenOutput(res.data.inviteToken);
      }
      setInviteForm({ firstName: '', lastName: '', email: '', relationshipType: 'NEXT_OF_KIN' });
      await loadLinks();
    } catch (err) {
      setError(err.message || 'Could not create family link.');
    }
  };

  const handleGrantConsent = async (linkId, status) => {
    if (!canEdit || isDemoMode) return;
    setError('');
    try {
      await staffRecordConsent(linkId, {
        consentStatus: status,
        capacityStatus: 'HAS_CAPACITY',
        legalAuthorityType: 'SERVICE_USER_CONSENT',
        verifyNow: true,
      });
      setSuccess(`Consent marked as ${status}.`);
      await loadLinks();
    } catch (err) {
      setError(err.message || 'Could not record consent.');
    }
  };

  const handleTogglePerm = async (link, mod) => {
    if (!canEdit || isDemoMode) return;
    setError('');
    const existing = link.modulePermissions?.find((p) => p.module === mod);
    const nextView = !existing?.canView;
    try {
      await staffUpdatePermissions(link.id, [{ module: mod, canView: nextView, canInteract: nextView }]);
      await loadLinks();
    } catch (err) {
      setError(err.message || 'Could not update permission.');
    }
  };

  const handlePublishUpdate = async (e) => {
    e.preventDefault();
    if (!canEdit || isDemoMode) return;
    setError('');
    try {
      await staffCreateCareUpdate(serviceUserId, { ...updateForm, publishNow: true });
      setSuccess('Family Care Update published.');
      setUpdateForm({ title: '', summaryText: '', wellbeingMood: '' });
    } catch (err) {
      setError(err.message || 'Could not publish family update.');
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HeartHandshake className="h-5 w-5 text-teal-600" />
          <span>Family Portal &amp; Consent Governance</span>
        </CardTitle>
        <CardDescription>
          Manage authorised family links, verify consent/legal authority, control per-module sharing (default deny), and publish curated updates.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
        {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}
        {inviteTokenOutput && (
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 break-all">
            <strong>Invitation Token (share securely with family member):</strong> {inviteTokenOutput}
          </div>
        )}

        {canEdit && (
          <form onSubmit={handleInvite} className="grid grid-cols-1 gap-3 sm:grid-cols-5 items-end border-b border-slate-200 pb-4">
            <FormField id="fl-fn" label="First Name" required><Input id="fl-fn" value={inviteForm.firstName} onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })} required /></FormField>
            <FormField id="fl-ln" label="Last Name" required><Input id="fl-ln" value={inviteForm.lastName} onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })} required /></FormField>
            <FormField id="fl-em" label="Email" required><Input id="fl-em" type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required /></FormField>
            <FormField id="fl-rel" label="Relationship">
              <Select id="fl-rel" value={inviteForm.relationshipType} onChange={(e) => setInviteForm({ ...inviteForm, relationshipType: e.target.value })}>
                <option value="NEXT_OF_KIN">Next of Kin</option>
                <option value="SPOUSE_PARTNER">Spouse / Partner</option>
                <option value="PARENT">Parent</option>
                <option value="CHILD">Child</option>
                <option value="LEGAL_GUARDIAN">Legal Guardian</option>
                <option value="LPA_ATTORNEY">LPA Attorney</option>
              </Select>
            </FormField>
            <Button type="submit" disabled={isDemoMode}><Plus className="h-4 w-4" /><span>Invite Family</span></Button>
          </form>
        )}

        <div className="space-y-3">
          {links.length === 0 ? (
            <p className="text-sm text-slate-500">No family members linked yet.</p>
          ) : (
            links.map((l) => {
              const consent = l.consentRecords?.[0];
              return (
                <div key={l.id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-navy-900">
                        {l.familyAccount.firstName} {l.familyAccount.lastName} ({l.familyAccount.email})
                      </p>
                      <p className="text-xs text-slate-500">{l.relationshipType.replace(/_/g, ' ')} · Link: {l.status}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={consent?.consentStatus === 'GRANTED' ? 'teal' : 'danger'}>
                        Consent: {consent?.consentStatus || 'PENDING'}
                      </Badge>
                      {canEdit && !isDemoMode && (
                        <>
                          <Button size="sm" variant="outline" onClick={() => handleGrantConsent(l.id, 'GRANTED')}>
                            <ShieldCheck className="h-3.5 w-3.5" /><span>Grant Consent</span>
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => handleGrantConsent(l.id, 'WITHDRAWN')}>
                            Withdraw
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {FAMILY_MODULES.map((mod) => {
                      const enabled = Boolean(l.modulePermissions?.find((p) => p.module === mod)?.canView);
                      return (
                        <Button
                          key={mod}
                          type="button"
                          size="sm"
                          variant={enabled ? 'default' : 'outline'}
                          disabled={!canEdit || isDemoMode}
                          onClick={() => handleTogglePerm(l, mod)}
                        >
                          {mod.replace(/_/g, ' ')}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {canEdit && (
          <form onSubmit={handlePublishUpdate} className="space-y-3 border-t border-slate-200 pt-4">
            <p className="text-sm font-semibold text-navy-900">Publish Curated Family Care Update</p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="fu-title" label="Update Title" required><Input id="fu-title" value={updateForm.title} onChange={(e) => setUpdateForm({ ...updateForm, title: e.target.value })} required /></FormField>
              <FormField id="fu-mood" label="Wellbeing Summary"><Input id="fu-mood" value={updateForm.wellbeingMood} onChange={(e) => setUpdateForm({ ...updateForm, wellbeingMood: e.target.value })} placeholder="e.g. Settled & cheerful" /></FormField>
            </div>
            <FormField id="fu-text" label="Approved Family Summary" required><Textarea id="fu-text" rows={2} value={updateForm.summaryText} onChange={(e) => setUpdateForm({ ...updateForm, summaryText: e.target.value })} required /></FormField>
            <Button type="submit" variant="secondary" disabled={isDemoMode}>Publish Family Update</Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}
