import React, { useEffect, useState } from 'react';
import { HeartHandshake, Plus, ShieldCheck, AlertCircle, CheckCircle2, RefreshCw, KeyRound, ExternalLink, Upload, Loader2 } from 'lucide-react';
import {
  staffCreateCareUpdate,
  staffCreateFamilyLink,
  staffCreateFamilyResetLink,
  staffFetchFamilyLinks,
  staffGetFamilyDocumentUrl,
  staffListFamilyDocuments,
  staffPublishFamilyDocument,
  staffRecordConsent,
  staffResendFamilyInvite,
  staffUpdatePermissions,
  staffUploadFamilyDocument,
  staffWithdrawFamilyDocument,
} from '@/services/familyPortalService';
import {
  FAMILY_RELATIONSHIP_OPTIONS,
  FamilyActionLinkBanner,
  formatFamilyRelationship,
} from '@/modules/family/FamilyActionLinkBanner';
import { useAuth } from '@/hooks/useAuth';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Drawer } from '@/components/common/Drawer';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { FamilyContactDetails } from '@/modules/family/FamilyContactDetails';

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
  const [inviteInfo, setInviteInfo] = useState(null);
  const [consentOpenFor, setConsentOpenFor] = useState(null);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const [docUploadOpen, setDocUploadOpen] = useState(false);
  const [consentForm, setConsentForm] = useState({
    consentStatus: 'GRANTED',
    capacityStatus: 'HAS_CAPACITY',
    legalAuthorityType: 'SERVICE_USER_CONSENT',
    evidenceNotes: '',
    verifyNow: true,
  });

  const [inviteForm, setInviteForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    relationshipType: 'NEXT_OF_KIN',
  });
  const [updateForm, setUpdateForm] = useState({ title: '', summaryText: '', wellbeingMood: '' });
  const [sharedDocs, setSharedDocs] = useState([]);
  const [docFile, setDocFile] = useState(null);
  const [docTitle, setDocTitle] = useState('');
  const [docCategory, setDocCategory] = useState('CARE_REPORT');
  const [docUploading, setDocUploading] = useState(false);
  const [docStorageDisabled, setDocStorageDisabled] = useState(false);

  const loadLinks = async () => {
    try {
      const res = await staffFetchFamilyLinks(serviceUserId);
      setLinks(res.data?.items || []);
    } catch {
      // Ignore if Family tables not yet migrated in older env
    }
  };

  const loadSharedDocs = async () => {
    try {
      const res = await staffListFamilyDocuments(serviceUserId);
      setSharedDocs(res.data?.items || []);
    } catch {
      // Ignore if not available
    }
  };

  useEffect(() => {
    if (serviceUserId) {
      loadLinks();
      loadSharedDocs();
    }
  }, [serviceUserId]);

  const handleInvite = async (e) => {
    e.preventDefault();
    if (!canEdit || isDemoMode) return;
    setError('');
    setSuccess('');
    setInviteInfo(null);
    try {
      const res = await staffCreateFamilyLink(serviceUserId, inviteForm);
      setSuccess('Family link created.');
      if (res.data?.inviteToken) {
        setInviteInfo({
          url: `${window.location.origin}/family/accept-invite?token=${encodeURIComponent(res.data.inviteToken)}`,
          expiresAt: res.data.expiresAt,
        });
      }
      setInviteForm({ firstName: '', lastName: '', email: '', relationshipType: 'NEXT_OF_KIN' });
      setInviteOpen(false);
      await loadLinks();
    } catch (err) {
      setError(err.message || 'Could not create family link.');
    }
  };

  const handleResendInvite = async (linkId) => {
    if (!canEdit || isDemoMode) return;
    setError('');
    setSuccess('');
    try {
      const res = await staffResendFamilyInvite(linkId);
      setInviteInfo({
        label: 'Invitation Link',
        url: `${window.location.origin}/family/accept-invite?token=${encodeURIComponent(res.data.inviteToken)}`,
        expiresAt: res.data.expiresAt,
      });
      setSuccess('New invitation link generated (valid for 72 hours).');
      await loadLinks();
    } catch (err) {
      setError(err.message || 'Could not regenerate invitation link.');
    }
  };

  const handleCreateResetLink = async (linkId) => {
    if (!canEdit || isDemoMode) return;
    setError('');
    setSuccess('');
    try {
      const res = await staffCreateFamilyResetLink(linkId);
      setInviteInfo({
        label: 'Password Reset Link',
        url: `${window.location.origin}/family/reset-password?token=${encodeURIComponent(res.data.resetToken)}`,
        expiresAt: res.data.expiresAt,
      });
      setSuccess('Password reset link generated (valid for 72 hours).');
    } catch (err) {
      setError(err.message || 'Could not generate password reset link.');
    }
  };

  const openConsentForm = (link) => {
    const existing = link.consentRecords?.[0];
    setConsentOpenFor(link.id);
    setConsentForm({
      consentStatus: existing?.consentStatus && existing.consentStatus !== 'PENDING' ? existing.consentStatus : 'GRANTED',
      capacityStatus: existing?.capacityStatus && existing.capacityStatus !== 'ASSESSMENT_PENDING' ? existing.capacityStatus : 'HAS_CAPACITY',
      legalAuthorityType: existing?.legalAuthorityType && existing.legalAuthorityType !== 'NONE' ? existing.legalAuthorityType : 'SERVICE_USER_CONSENT',
      evidenceNotes: existing?.evidenceNotes || '',
      verifyNow: true,
    });
  };

  const handleSubmitConsent = async (e, linkId) => {
    e.preventDefault();
    if (!canEdit || isDemoMode) return;
    setError('');
    try {
      await staffRecordConsent(linkId, {
        consentStatus: consentForm.consentStatus,
        capacityStatus: consentForm.capacityStatus,
        legalAuthorityType: consentForm.legalAuthorityType,
        evidenceNotes: consentForm.evidenceNotes.trim() || null,
        verifyNow: consentForm.verifyNow,
      });
      setSuccess(`Consent recorded as ${consentForm.consentStatus}.`);
      setConsentOpenFor(null);
      await loadLinks();
    } catch (err) {
      const detailMsg = Array.isArray(err.details) && err.details.length ? err.details.map((d) => d.message).join(' ') : '';
      setError(detailMsg || err.message || 'Could not record consent.');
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
      setUpdateOpen(false);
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
        {canEdit && !isDemoMode && (
          <div className="flex flex-wrap gap-2 pt-2">
            <Button size="sm" onClick={() => { setError(''); setInviteOpen(true); }}>
              <Plus className="h-4 w-4" />
              <span>Invite Family</span>
            </Button>
            <Button size="sm" variant="outline" onClick={() => { setError(''); setUpdateOpen(true); }}>
              <span>Publish Family Update</span>
            </Button>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-6">
        {error && <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"><AlertCircle className="h-4 w-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
        {success && <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800"><CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /><span>{success}</span></div>}
        <FamilyActionLinkBanner linkInfo={inviteInfo} onDismiss={() => setInviteInfo(null)} />

        <Drawer
          open={inviteOpen && canEdit}
          onClose={() => setInviteOpen(false)}
          busy={false}
          title={'Invite Family Member'}
        >
          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {inviteOpen && canEdit && (
          <form onSubmit={handleInvite} className="grid grid-cols-1 gap-3 sm:grid-cols-2 items-end">
            <FormField id="fl-fn" label="First Name" required><Input id="fl-fn" value={inviteForm.firstName} onChange={(e) => setInviteForm({ ...inviteForm, firstName: e.target.value })} required /></FormField>
            <FormField id="fl-ln" label="Last Name" required><Input id="fl-ln" value={inviteForm.lastName} onChange={(e) => setInviteForm({ ...inviteForm, lastName: e.target.value })} required /></FormField>
            <FormField id="fl-em" label="Email" required><Input id="fl-em" type="email" value={inviteForm.email} onChange={(e) => setInviteForm({ ...inviteForm, email: e.target.value })} required /></FormField>
            <FormField id="fl-rel" label="Relationship">
              <Select id="fl-rel" value={inviteForm.relationshipType} onChange={(e) => setInviteForm({ ...inviteForm, relationshipType: e.target.value })}>
                {FAMILY_RELATIONSHIP_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </Select>
            </FormField>
            <Button type="submit" disabled={isDemoMode}><Plus className="h-4 w-4" /><span>Invite Family</span></Button>
          </form>
          )}
        </Drawer>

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
                      <p className="text-xs text-slate-500">{formatFamilyRelationship(l.relationshipType)} · Link: {l.status}</p>
                      <FamilyContactDetails account={l.familyAccount} />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant={consent?.consentStatus === 'GRANTED' ? 'teal' : 'danger'}>
                        Consent: {consent?.consentStatus || 'PENDING'}
                      </Badge>
                      {canEdit && !isDemoMode && l.status === 'PENDING_INVITE' && (
                        <Button size="sm" variant="outline" onClick={() => handleResendInvite(l.id)}>
                          <RefreshCw className="h-3.5 w-3.5" /><span>Resend Invite</span>
                        </Button>
                      )}
                      {canEdit && !isDemoMode && l.familyAccount?.status === 'ACTIVE' && (
                        <Button size="sm" variant="outline" onClick={() => handleCreateResetLink(l.id)}>
                          <KeyRound className="h-3.5 w-3.5" /><span>Password reset link</span>
                        </Button>
                      )}
                      {canEdit && !isDemoMode && (
                        <Button size="sm" variant="outline" onClick={() => { setError(''); openConsentForm(l); }}>
                          <ShieldCheck className="h-3.5 w-3.5" /><span>Record Consent</span>
                        </Button>
                      )}
                    </div>
                  </div>
                  {consent && consent.consentStatus !== 'PENDING' && (
                    <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600 space-y-0.5">
                      <p>
                        <strong>Capacity:</strong> {consent.capacityStatus.replace(/_/g, ' ')} ·{' '}
                        <strong>Legal Basis:</strong> {consent.legalAuthorityType.replace(/_/g, ' ')}
                        {consent.verifiedAt && ' · Verified'}
                      </p>
                      <p>
                        Recorded by {consent.recordedBy ? `${consent.recordedBy.firstName} ${consent.recordedBy.lastName}` : 'Staff'} on{' '}
                        {new Date(consent.createdAt).toLocaleString()}
                        {consent.evidenceNotes ? ` — "${consent.evidenceNotes}"` : ''}
                      </p>
                    </div>
                  )}
                  <Drawer
                    open={consentOpenFor === l.id && canEdit && !isDemoMode}
                    onClose={() => setConsentOpenFor(null)}
                    busy={false}
                    title={`Record Consent: ${l.familyAccount.firstName} ${l.familyAccount.lastName}`}
                  >
                    {error && (
                      <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                        <span>{error}</span>
                      </div>
                    )}
                    {consentOpenFor === l.id && canEdit && !isDemoMode && (
                    <form onSubmit={(e) => handleSubmitConsent(e, l.id)} className="space-y-3">
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <FormField id={`cs-status-${l.id}`} label="Consent Status">
                          <Select id={`cs-status-${l.id}`} value={consentForm.consentStatus} onChange={(e) => setConsentForm({ ...consentForm, consentStatus: e.target.value })}>
                            <option value="GRANTED">Granted</option>
                            <option value="PENDING">Pending</option>
                            <option value="DECLINED">Declined</option>
                            <option value="WITHDRAWN">Withdrawn</option>
                          </Select>
                        </FormField>
                        <FormField id={`cs-cap-${l.id}`} label="Capacity Status">
                          <Select id={`cs-cap-${l.id}`} value={consentForm.capacityStatus} onChange={(e) => setConsentForm({ ...consentForm, capacityStatus: e.target.value })}>
                            <option value="HAS_CAPACITY">Has Capacity</option>
                            <option value="LACKS_CAPACITY_BEST_INTERESTS">Lacks Capacity (Best Interests)</option>
                            <option value="ASSESSMENT_PENDING">Assessment Pending</option>
                          </Select>
                        </FormField>
                        <FormField id={`cs-auth-${l.id}`} label="Legal Basis / Authority">
                          <Select id={`cs-auth-${l.id}`} value={consentForm.legalAuthorityType} onChange={(e) => setConsentForm({ ...consentForm, legalAuthorityType: e.target.value })}>
                            <option value="SERVICE_USER_CONSENT">Service User Consent</option>
                            <option value="LPA_HEALTH_AND_WELFARE">Lasting Power of Attorney (H&amp;W)</option>
                            <option value="COURT_APPOINTED_DEPUTY">Court-Appointed Deputy</option>
                            <option value="BEST_INTERESTS_DECISION">Best-Interests Decision</option>
                            <option value="NONE">None</option>
                          </Select>
                        </FormField>
                      </div>
                      <FormField id={`cs-note-${l.id}`} label="Evidence / Decision Note (Optional)">
                        <Input id={`cs-note-${l.id}`} value={consentForm.evidenceNotes} onChange={(e) => setConsentForm({ ...consentForm, evidenceNotes: e.target.value })} placeholder="e.g. Verified signed consent form or LPA document ref" />
                      </FormField>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input type="checkbox" checked={consentForm.verifyNow} onChange={(e) => setConsentForm({ ...consentForm, verifyNow: e.target.checked })} className="rounded border-slate-300" />
                          <span>Mark consent as verified (required for Care Plans)</span>
                        </label>
                        <Button type="submit" size="sm">Save Consent</Button>
                      </div>
                    </form>
                    )}
                  </Drawer>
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

        <Drawer
          open={updateOpen && canEdit}
          onClose={() => setUpdateOpen(false)}
          busy={false}
          title={'Publish Curated Family Care Update'}
        >
          {error && (
            <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
          {updateOpen && canEdit && (
          <form onSubmit={handlePublishUpdate} className="space-y-3">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <FormField id="fu-title" label="Update Title" required><Input id="fu-title" value={updateForm.title} onChange={(e) => setUpdateForm({ ...updateForm, title: e.target.value })} required /></FormField>
              <FormField id="fu-mood" label="Wellbeing Summary"><Input id="fu-mood" value={updateForm.wellbeingMood} onChange={(e) => setUpdateForm({ ...updateForm, wellbeingMood: e.target.value })} placeholder="e.g. Settled & cheerful" /></FormField>
            </div>
            <FormField id="fu-text" label="Approved Family Summary" required><Textarea id="fu-text" rows={2} value={updateForm.summaryText} onChange={(e) => setUpdateForm({ ...updateForm, summaryText: e.target.value })} required /></FormField>
            <Button type="submit" variant="secondary" disabled={isDemoMode}>Publish Family Update</Button>
          </form>
          )}
        </Drawer>

        <div className="space-y-3 border-t border-slate-200 pt-4">
          <p className="text-sm font-semibold text-navy-900">Documents shared with family</p>
          {docStorageDisabled && (
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
              File uploads are not set up yet.
            </p>
          )}
          {canEdit && !docStorageDisabled && !isDemoMode && (
            <div>
              <Button size="sm" variant="outline" onClick={() => { setError(''); setDocUploadOpen(true); }}>
                <Upload className="h-4 w-4" />
                <span>Upload Document</span>
              </Button>
            </div>
          )}
          <Drawer
            open={docUploadOpen && canEdit && !docStorageDisabled}
            onClose={() => setDocUploadOpen(false)}
            busy={docUploading}
            title={'Upload Document for Family'}
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {docUploadOpen && canEdit && !docStorageDisabled && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!docFile || isDemoMode || docUploading) return;
                setDocUploading(true);
                setError('');
                setSuccess('');
                try {
                  const fd = new FormData();
                  fd.append('file', docFile);
                  fd.append('title', (docTitle || docFile.name).trim());
                  fd.append('category', docCategory);
                  await staffUploadFamilyDocument(serviceUserId, fd);
                  setDocFile(null);
                  setDocTitle('');
                  setDocUploadOpen(false);
                  setSuccess('Document uploaded as DRAFT. Publish it when ready for family.');
                  await loadSharedDocs();
                } catch (err) {
                  if (err?.code === 'STORAGE_NOT_CONFIGURED') {
                    setDocStorageDisabled(true);
                  } else {
                    setError(err.message || 'Unable to upload family document.');
                  }
                } finally {
                  setDocUploading(false);
                }
              }}
              className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3 sm:grid-cols-4 sm:items-end"
            >
              <FormField id="fdoc-file" label="Document (PDF, DOCX, Image)" required>
                <Input
                  id="fdoc-file"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf,.docx"
                  onChange={(e) => {
                    const f = e.target.files?.[0] || null;
                    setDocFile(f);
                    if (f && !docTitle) setDocTitle(f.name.replace(/\.[^/.]+$/, ''));
                  }}
                  disabled={isDemoMode || docUploading}
                />
              </FormField>
              <FormField id="fdoc-title" label="Title" required>
                <Input
                  id="fdoc-title"
                  value={docTitle}
                  onChange={(e) => setDocTitle(e.target.value)}
                  placeholder="Document title"
                  disabled={isDemoMode || docUploading}
                  required
                />
              </FormField>
              <FormField id="fdoc-cat" label="Category">
                <Select
                  id="fdoc-cat"
                  value={docCategory}
                  onChange={(e) => setDocCategory(e.target.value)}
                  disabled={isDemoMode || docUploading}
                >
                  <option value="CARE_REPORT">Care Report</option>
                  <option value="LETTER">Letter</option>
                  <option value="CONSENT">Consent Form</option>
                  <option value="GENERAL">General</option>
                </Select>
              </FormField>
              <Button type="submit" size="sm" disabled={!docFile || isDemoMode || docUploading}>
                {docUploading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Uploading...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-4 w-4" />
                    <span>Upload Draft</span>
                  </>
                )}
              </Button>
            </form>
            )}
          </Drawer>

          {sharedDocs.length === 0 ? (
            <p className="text-sm text-slate-500">No family documents uploaded yet.</p>
          ) : (
            <div className="space-y-2">
              {sharedDocs.map((doc) => (
                <div
                  key={doc.id}
                  className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-medium text-navy-900">{doc.title}</p>
                      <Badge
                        variant={
                          doc.status === 'PUBLISHED'
                            ? 'teal'
                            : doc.status === 'WITHDRAWN'
                              ? 'danger'
                              : 'neutral'
                        }
                      >
                        {doc.status}
                      </Badge>
                    </div>
                    <p className="text-xs text-slate-500">
                      {doc.category} · {doc.originalFilename}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={async () => {
                        // No 'noopener' here: with it, window.open returns null and the tab can't be
                        // pointed at the file. Detach the opener manually instead.
                        const tab = window.open('', '_blank');
                        if (tab) tab.opener = null;
                        try {
                          const res = await staffGetFamilyDocumentUrl(doc.id);
                          const url = res?.data?.url;
                          if (url && tab) tab.location.href = url;
                          else if (tab) tab.close();
                        } catch (err) {
                          if (tab) tab.close();
                          setError(err.message || 'Unable to open document.');
                        }
                      }}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>View</span>
                    </Button>
                    {canEdit && !isDemoMode && doc.status === 'DRAFT' && (
                      <Button
                        type="button"
                        size="sm"
                        onClick={async () => {
                          setError('');
                          try {
                            await staffPublishFamilyDocument(doc.id);
                            setSuccess('Document published to family portal.');
                            await loadSharedDocs();
                          } catch (err) {
                            setError(err.message || 'Unable to publish document.');
                          }
                        }}
                      >
                        Publish
                      </Button>
                    )}
                    {canEdit && !isDemoMode && doc.status === 'PUBLISHED' && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                        onClick={async () => {
                          setError('');
                          try {
                            await staffWithdrawFamilyDocument(doc.id);
                            setSuccess('Document withdrawn from family portal.');
                            await loadSharedDocs();
                          } catch (err) {
                            setError(err.message || 'Unable to withdraw document.');
                          }
                        }}
                      >
                        Withdraw
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
