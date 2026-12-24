import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Pencil, Archive, RotateCcw, AlertCircle, CheckCircle2 } from 'lucide-react';
import {
  archiveServiceUserDiagnosis,
  createServiceUserDiagnosis,
  fetchServiceUserById,
  fetchServiceUserDiagnoses,
  fetchServiceUserOverview,
  updateServiceUserDiagnosis,
  updateServiceUserStatus,
} from '@/services/serviceUserService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';
import { ProfilePhoto } from '@/components/attachments/ProfilePhoto';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { ServiceUserAssignmentsCard } from './ServiceUserAssignmentsCard';
import { ServiceUserFamilySection } from './ServiceUserFamilySection';

function getStatusVariant(status) {
  if (status === 'ACTIVE') return 'teal';
  if (status === 'INACTIVE') return 'warning';
  return 'neutral';
}

function formatNhsNumber(value) {
  return value ? value.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3') : null;
}

function joinContact(name, phone) {
  return [name, phone].filter(Boolean).join(' · ');
}

function DetailRow({ label, value }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs font-medium text-slate-500">{label}</p>
      <p className="text-sm text-navy-900 break-words">{value || '--'}</p>
    </div>
  );
}

export function ServiceUserDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const { user, hasPermission, isDemoMode } = useAuth();

  const canEdit = hasPermission('service_users:edit');
  const isCareWorker = user?.role?.name === 'CARE_WORKER';
  const canArchive = hasPermission('service_users:archive');
  const canManageAssignments = hasPermission('assignments:manage');

  const [serviceUser, setServiceUser] = useState(null);
  const [diagnoses, setDiagnoses] = useState([]);
  const [overview, setOverview] = useState({ activeMedications: [], recentIncidents: [], recentNotes: [] });
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const [error, setError] = useState(location.state?.warningMessage || '');
  const [success, setSuccess] = useState(location.state?.flash || '');

  const [diagFormOpen, setDiagFormOpen] = useState(false);
  const [editingDiagId, setEditingDiagId] = useState(null);
  const [diagForm, setDiagForm] = useState({ condition: '', diagnosedOn: '', status: 'ACTIVE', notes: '' });
  const [diagSaving, setDiagSaving] = useState(false);
  const [diagPendingFiles, setDiagPendingFiles] = useState([]);
  const [diagFilesVersion, setDiagFilesVersion] = useState(0);

  const loadClinicalSections = async () => {
    const [diagList, ovData] = await Promise.all([
      fetchServiceUserDiagnoses(id).catch(() => []),
      fetchServiceUserOverview(id).catch(() => ({ activeMedications: [], recentIncidents: [], recentNotes: [] })),
    ]);
    setDiagnoses(diagList || []);
    setOverview(ovData || { activeMedications: [], recentIncidents: [], recentNotes: [] });
  };

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      setError('');
      try {
        const [data, diagList, ovData] = await Promise.all([
          fetchServiceUserById(id),
          fetchServiceUserDiagnoses(id).catch(() => []),
          fetchServiceUserOverview(id).catch(() => ({ activeMedications: [], recentIncidents: [], recentNotes: [] })),
        ]);
        if (active) {
          setServiceUser(data);
          setDiagnoses(diagList || []);
          setOverview(ovData || { activeMedications: [], recentIncidents: [], recentNotes: [] });
        }
      } catch (err) {
        if (active) setError(err.message || 'Unable to load service user.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [id]);

  const handleSaveDiagnosis = async (e) => {
    e.preventDefault();
    if (!canEdit || isDemoMode || diagSaving) return;
    setDiagSaving(true);
    setError('');
    setSuccess('');
    try {
      const payload = {
        condition: diagForm.condition,
        diagnosedOn: diagForm.diagnosedOn || null,
        status: diagForm.status,
        notes: diagForm.notes || null,
      };
      const saved = editingDiagId
        ? await updateServiceUserDiagnosis(id, editingDiagId, payload)
        : await createServiceUserDiagnosis(id, payload);
      setSuccess(editingDiagId ? 'Diagnosis updated.' : 'Diagnosis added.');
      const upload = await uploadPendingFiles({
        files: diagPendingFiles,
        entityType: 'DIAGNOSIS',
        entityId: saved?.id || editingDiagId,
        category: 'GENERAL',
      });
      if (!upload.ok) {
        setError(`Diagnosis saved, but the file could not be uploaded: ${upload.error}`);
      }
      setDiagPendingFiles([]);
      setDiagFilesVersion((v) => v + 1);
      setDiagFormOpen(false);
      setEditingDiagId(null);
      setDiagForm({ condition: '', diagnosedOn: '', status: 'ACTIVE', notes: '' });
      await loadClinicalSections();
    } catch (err) {
      setError(err.message || 'Unable to save diagnosis.');
    } finally {
      setDiagSaving(false);
    }
  };

  const handleResolveDiagnosis = async (diag) => {
    if (!canEdit || isDemoMode) return;
    try {
      await updateServiceUserDiagnosis(id, diag.id, {
        status: diag.status === 'ACTIVE' ? 'RESOLVED' : 'ACTIVE',
      });
      await loadClinicalSections();
    } catch (err) {
      setError(err.message || 'Unable to update diagnosis.');
    }
  };

  const handleArchiveDiagnosis = async (diag) => {
    if (!canEdit || isDemoMode) return;
    try {
      await archiveServiceUserDiagnosis(id, diag.id);
      await loadClinicalSections();
    } catch (err) {
      setError(err.message || 'Unable to archive diagnosis.');
    }
  };

  const handleStatusChange = async (nextStatus) => {
    setError('');
    setSuccess('');
    setUpdatingStatus(true);
    try {
      const updated = await updateServiceUserStatus(id, nextStatus);
      setServiceUser(updated);
      setSuccess(`Service user status updated to ${updated.status}.`);
    } catch (err) {
      setError(err.message || 'Unable to update status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  if (loading) {
    return <p className="text-sm text-slate-500">Loading service user profile...</p>;
  }

  if (!serviceUser) {
    return (
      <div className="space-y-4">
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {error || 'Service user not found.'}
        </div>
        <Link to="/service-users">
          <Button variant="outline" size="sm">
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Service Users</span>
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {serviceUser && (
        <ProfilePhoto
          entityType="SERVICE_USER"
          entityId={serviceUser.id}
          name={`${serviceUser.firstName} ${serviceUser.lastName}`}
          canEdit={canEdit && !isDemoMode}
        />
      )}
      <PageHeader
        title={`${serviceUser.firstName} ${serviceUser.lastName}`}
        description={`Reference: ${serviceUser.referenceCode}`}
        badge={<Badge variant={getStatusVariant(serviceUser.status)}>{serviceUser.status}</Badge>}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/service-users">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
            </Link>
            {canEdit && (
              <Link
                to={isDemoMode ? '#' : `/service-users/${serviceUser.id}/edit`}
                onClick={(e) => isDemoMode && e.preventDefault()}
              >
                <Button variant="default" size="sm" disabled={isDemoMode}>
                  <Pencil className="h-4 w-4" />
                  <span>Edit</span>
                </Button>
              </Link>
            )}
            {canArchive && (
              serviceUser.status === 'ARCHIVED' ? (
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={isDemoMode || updatingStatus}
                  onClick={() => handleStatusChange('ACTIVE')}
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Restore Active</span>
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  disabled={isDemoMode || updatingStatus}
                  onClick={() => handleStatusChange('ARCHIVED')}
                >
                  <Archive className="h-4 w-4" />
                  <span>Archive</span>
                </Button>
              )
            )}
          </div>
        }
      />

      {error && (
        <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{success}</span>
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>NHS &amp; Care Contacts</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <DetailRow label="NHS Number" value={formatNhsNumber(serviceUser.nhsNumber)} />
          <DetailRow label="Doctor (GP)" value={joinContact(serviceUser.doctorName, serviceUser.doctorPhone)} />
          <DetailRow label="Dentist" value={joinContact(serviceUser.dentistName, serviceUser.dentistPhone)} />
          <DetailRow label="Optician" value={joinContact(serviceUser.opticianName, serviceUser.opticianPhone)} />
          <DetailRow label="Local Authority" value={joinContact(serviceUser.localAuthorityName, serviceUser.localAuthorityPhone)} />
          <DetailRow label="Social Worker" value={joinContact(serviceUser.socialWorkerName, serviceUser.socialWorkerPhone)} />
        </CardContent>
      </Card>

      {/* Diagnoses */}
      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Diagnoses ({diagnoses.length})</CardTitle>
            <CardDescription>Recorded clinical conditions and supporting documents.</CardDescription>
          </div>
          {canEdit && !isDemoMode && (
            <Button
              type="button"
              size="sm"
              onClick={() => {
                setEditingDiagId(null);
                setDiagForm({ condition: '', diagnosedOn: '', status: 'ACTIVE', notes: '' });
                setDiagPendingFiles([]);
                setError('');
                setDiagFormOpen(true);
              }}
            >
              + Add Diagnosis
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <Drawer
            open={diagFormOpen && canEdit && !isDemoMode}
            onClose={() => { setDiagFormOpen(false); setEditingDiagId(null); }}
            busy={diagSaving}
            title={editingDiagId ? 'Update Diagnosis' : 'Add Diagnosis'}
          >
            {error && (
              <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
            {diagFormOpen && canEdit && !isDemoMode && (
            <form onSubmit={handleSaveDiagnosis} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <FormField id="diag-condition" label="Condition" required>
                  <Input
                    id="diag-condition"
                    value={diagForm.condition}
                    onChange={(e) => setDiagForm((p) => ({ ...p, condition: e.target.value }))}
                    minLength={2}
                    maxLength={200}
                    required
                    placeholder="e.g. Type 2 Diabetes"
                  />
                </FormField>
                <FormField id="diag-date" label="Diagnosed On">
                  <Input
                    id="diag-date"
                    type="date"
                    value={diagForm.diagnosedOn}
                    onChange={(e) => setDiagForm((p) => ({ ...p, diagnosedOn: e.target.value }))}
                  />
                </FormField>
                <FormField id="diag-status" label="Status">
                  <Select
                    id="diag-status"
                    value={diagForm.status}
                    onChange={(e) => setDiagForm((p) => ({ ...p, status: e.target.value }))}
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="RESOLVED">RESOLVED</option>
                  </Select>
                </FormField>
              </div>
              <FormField id="diag-notes" label="Notes">
                <Textarea
                  id="diag-notes"
                  value={diagForm.notes}
                  onChange={(e) => setDiagForm((p) => ({ ...p, notes: e.target.value }))}
                  maxLength={2000}
                  placeholder="Clinical summary or management notes..."
                />
              </FormField>
              <PendingFilePicker
                id="diag-pending-files"
                label={editingDiagId ? 'Add documents' : 'Documents'}
                multiple
                files={diagPendingFiles}
                onChange={setDiagPendingFiles}
                disabled={diagSaving}
                helperText="Optional. Clinical letters, test results, or reports. Uploaded when you save."
              />
              <div className="flex flex-wrap gap-2">
                <Button type="submit" size="sm" disabled={diagSaving}>
                  {diagSaving ? 'Saving...' : editingDiagId ? 'Update Diagnosis' : 'Save Diagnosis'}
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => {
                    setDiagFormOpen(false);
                    setEditingDiagId(null);
                  }}
                >
                  Cancel
                </Button>
              </div>
            </form>
            )}
          </Drawer>

          {diagnoses.length === 0 ? (
            <p className="text-sm text-slate-500">No diagnoses recorded yet.</p>
          ) : (
            <div className="space-y-4">
              {diagnoses.map((d) => (
                <div key={d.id} className="rounded-lg border border-slate-200 p-4 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-navy-900">{d.condition}</p>
                        <Badge variant={d.status === 'ACTIVE' ? 'warning' : 'teal'}>{d.status}</Badge>
                      </div>
                      <p className="text-xs text-slate-500">
                        {d.diagnosedOn ? `Diagnosed: ${String(d.diagnosedOn).slice(0, 10)}` : 'Date not recorded'}
                      </p>
                      {d.notes && <p className="mt-1 text-sm text-slate-700">{d.notes}</p>}
                    </div>
                    {canEdit && !isDemoMode && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setEditingDiagId(d.id);
                            setDiagForm({
                              condition: d.condition || '',
                              diagnosedOn: d.diagnosedOn ? String(d.diagnosedOn).slice(0, 10) : '',
                              status: d.status || 'ACTIVE',
                              notes: d.notes || '',
                            });
                            setDiagPendingFiles([]);
                            setDiagFormOpen(true);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleResolveDiagnosis(d)}
                        >
                          {d.status === 'ACTIVE' ? 'Resolve' : 'Reactivate'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => handleArchiveDiagnosis(d)}
                        >
                          Archive
                        </Button>
                      </div>
                    )}
                  </div>
                  <AttachmentsPanel
                    key={`${d.id}-${diagFilesVersion}`}
                    entityType="DIAGNOSIS"
                    entityId={d.id}
                    canEdit={canEdit}
                    isDemoMode={isDemoMode}
                    title={`Documents for ${d.condition}`}
                    description="Clinical letters, test results, or diagnostic reports."
                  />
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Current Medications, Recent Incidents & Recent Notes */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Current Medications</CardTitle>
              <CardDescription>Active prescriptions</CardDescription>
            </div>
            {hasPermission('medication_records:view') && (
              <Link
                to={`/medication-records?serviceUserId=${id}`}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Open MAR
              </Link>
            )}
          </CardHeader>
          <CardContent>
            {overview.activeMedications.length === 0 ? (
              <p className="text-sm text-slate-500">No active medications.</p>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {overview.activeMedications.map((m) => (
                  <li key={m.id} className="rounded-md border border-slate-100 bg-slate-50/70 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-medium text-navy-900">{m.medicationName}</span>
                      {m.isPrn && <Badge variant="warning">PRN</Badge>}
                    </div>
                    <p className="text-xs text-slate-600">
                      {m.dose} • {m.route} • {m.frequency}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Recent Incidents</CardTitle>
              <CardDescription>Last 5 reported incidents</CardDescription>
            </div>
            <Link to="/care/incidents" className="text-xs font-medium text-teal-700 hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {overview.recentIncidents.length === 0 ? (
              <p className="text-sm text-slate-500">No recent incidents.</p>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {overview.recentIncidents.map((inc) => (
                  <li key={inc.id} className="rounded-md border border-slate-100 bg-slate-50/70 p-2.5">
                    <p className="font-medium text-navy-900">{inc.title}</p>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                      <span>{String(inc.occurredAt).slice(0, 10)}</span>
                      <Badge variant={inc.severity === 'HIGH' || inc.severity === 'CRITICAL' ? 'danger' : 'neutral'}>
                        {inc.severity}
                      </Badge>
                      <Badge variant={inc.status === 'CLOSED' ? 'teal' : 'neutral'}>{inc.status}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle className="text-base">Recent Notes</CardTitle>
              <CardDescription>Last 5 daily care notes</CardDescription>
            </div>
            <Link to="/daily-care-notes" className="text-xs font-medium text-teal-700 hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent>
            {overview.recentNotes.length === 0 ? (
              <p className="text-sm text-slate-500">No recent care notes.</p>
            ) : (
              <ul className="space-y-2.5 text-sm">
                {overview.recentNotes.map((note) => (
                  <li key={note.id} className="rounded-md border border-slate-100 bg-slate-50/70 p-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-slate-500">
                      <span className="font-medium text-navy-900">{note.category}</span>
                      <span>{String(note.activityAt).slice(0, 10)}</span>
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-700">{note.noteText}</p>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Personal Details</CardTitle>
            <CardDescription>Core identity information.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DetailRow label="Reference Code" value={serviceUser.referenceCode} />
            <DetailRow label="Preferred Name" value={serviceUser.preferredName} />
            <DetailRow
              label="Date of Birth"
              value={serviceUser.dateOfBirth ? String(serviceUser.dateOfBirth).slice(0, 10) : '--'}
            />
            <DetailRow label="Gender" value={serviceUser.gender} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contact &amp; Address</CardTitle>
            <CardDescription>Residential address and contact channels.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DetailRow label="Phone" value={serviceUser.phone} />
            <DetailRow label="Email" value={serviceUser.email} />
            <DetailRow
              label="Address"
              value={[
                serviceUser.addressLine1,
                serviceUser.addressLine2,
                serviceUser.city,
                serviceUser.county,
                serviceUser.postcode,
              ]
                .filter(Boolean)
                .join(', ')}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Emergency Contact</CardTitle>
            <CardDescription>Primary emergency contact details.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <DetailRow label="Name" value={serviceUser.emergencyContactName} />
            <DetailRow label="Phone" value={serviceUser.emergencyContactPhone} />
            <DetailRow label="Relationship" value={serviceUser.emergencyContactRel} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Record Accountability</CardTitle>
            <CardDescription>Creation and last-modified metadata.</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DetailRow
              label="Created By"
              value={
                serviceUser.createdBy
                  ? `${serviceUser.createdBy.firstName} ${serviceUser.createdBy.lastName}`
                  : '--'
              }
            />
            <DetailRow
              label="Created At"
              value={serviceUser.createdAt ? new Date(serviceUser.createdAt).toLocaleString() : '--'}
            />
            <DetailRow
              label="Last Updated By"
              value={
                serviceUser.updatedBy
                  ? `${serviceUser.updatedBy.firstName} ${serviceUser.updatedBy.lastName}`
                  : '--'
              }
            />
            <DetailRow
              label="Archived At"
              value={serviceUser.archivedAt ? new Date(serviceUser.archivedAt).toLocaleString() : '--'}
            />
          </CardContent>
        </Card>
      </div>

      {canManageAssignments && (
        <ServiceUserAssignmentsCard
          serviceUserId={serviceUser.id}
          serviceUserStatus={serviceUser.status}
        />
      )}

      {!isCareWorker && <ServiceUserFamilySection serviceUserId={serviceUser.id} />}

      <AttachmentsPanel
        entityType="SERVICE_USER"
        entityId={serviceUser.id}
        title="Documents"
        accept="documents"
        excludeCategories={['PROFILE_PHOTO', 'PHOTO', 'BODY_MAP', 'CONSENT_FORM']}
        canEdit={canEdit && !isDemoMode}
      />

      <AttachmentsPanel
        entityType="SERVICE_USER"
        entityId={serviceUser.id}
        title="Body Maps"
        defaultCategory="BODY_MAP"
        categories={[{ value: 'BODY_MAP', label: 'Body Map' }]}
        onlyCategories={['BODY_MAP']}
        canEdit={canEdit && !isDemoMode}
      />

      <AttachmentsPanel
        entityType="SERVICE_USER"
        entityId={serviceUser.id}
        title="Consent Forms"
        defaultCategory="CONSENT_FORM"
        categories={[{ value: 'CONSENT_FORM', label: 'Consent Form' }]}
        onlyCategories={['CONSENT_FORM']}
        canEdit={canEdit && !isDemoMode}
      />

      <AttachmentsPanel
        entityType="SERVICE_USER"
        entityId={serviceUser.id}
        title="Photos"
        accept="images"
        defaultCategory="PHOTO"
        categories={[{ value: 'PHOTO', label: 'Photo' }]}
        onlyCategories={['PHOTO']}
        canEdit={canEdit && !isDemoMode}
      />
    </div>
  );
}

