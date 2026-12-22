import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  FileText,
  Link2,
  Plus,
  Archive,
  Trash2,
} from 'lucide-react';
import {
  createStaffDocument,
  deleteStaffDocument,
  deleteStaffProfile,
  fetchLinkableUsers,
  fetchStaffById,
  updateStaffDocument,
  updateStaffProfile,
} from '@/services/staffService';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { ProfilePhoto } from '@/components/attachments/ProfilePhoto';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';
import { listAttachments } from '@/services/attachmentService';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function formatDate(v) {
  return v ? String(v).slice(0, 10) : '--';
}

function getDocBadgeVariant(status) {
  if (status === 'VALID') return 'teal';
  if (status === 'EXPIRING_SOON') return 'warning';
  if (status === 'EXPIRED') return 'danger';
  return 'neutral';
}

const EMPTY_DOC_FORM = {
  documentType: '',
  title: '',
  referenceNumber: '',
  issuedDate: '',
  expiryDate: '',
  status: 'VALID',
  notes: '',
};

export function StaffDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('staff_records:manage');

  const [staff, setStaff] = useState(null);
  const [linkableUsers, setLinkableUsers] = useState([]);
  const [selectedLinkUserId, setSelectedLinkUserId] = useState('');
  const [linkingUser, setLinkingUser] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(location.state?.warningMessage || '');
  const [successMsg, setSuccessMsg] = useState(location.state?.successMessage || '');

  const [showDocForm, setShowDocForm] = useState(false);
  const [editingDocId, setEditingDocId] = useState(null);
  const [docForm, setDocForm] = useState(EMPTY_DOC_FORM);
  const [docFieldErrors, setDocFieldErrors] = useState({});
  const [docSubmitting, setDocSubmitting] = useState(false);
  const [docPendingFiles, setDocPendingFiles] = useState([]);
  const [docFileCounts, setDocFileCounts] = useState({});
  const [archiveConfirmDoc, setArchiveConfirmDoc] = useState(null);
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedDocForFiles, setSelectedDocForFiles] = useState(null);

  const loadData = async () => {
    setLoading(true);
    setError((prev) => prev);
    try {
      const [staffData, linkable] = await Promise.all([
        fetchStaffById(id),
        canManage ? fetchLinkableUsers() : Promise.resolve([]),
      ]);
      setStaff(staffData);
      setLinkableUsers(linkable || []);
      if (staffData?.documents?.length) {
        const countEntries = await Promise.all(
          staffData.documents.map(async (d) => {
            try {
              const list = await listAttachments('STAFF_DOCUMENT', d.id);
              return [d.id, list.length];
            } catch {
              return [d.id, 0];
            }
          })
        );
        setDocFileCounts(Object.fromEntries(countEntries));
      } else {
        setDocFileCounts({});
      }
    } catch (err) {
      setError(err.message || 'Unable to load staff profile.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [id]);

  const handleLinkUser = async (e) => {
    e.preventDefault();
    if (!selectedLinkUserId || linkingUser || isDemoMode) return;
    setLinkingUser(true);
    setError('');
    setSuccessMsg('');
    try {
      const targetUser = linkableUsers.find((u) => u.id === selectedLinkUserId);
      const updated = await updateStaffProfile(id, {
        userId: selectedLinkUserId,
        ...(targetUser?.email ? { email: targetUser.email } : {}),
        ...(staff?.updatedAt ? { expectedUpdatedAt: staff.updatedAt } : {}),
      });
      setSelectedLinkUserId('');
      setSuccessMsg(
        updated.user?.isActive === false
          ? 'Login account linked and deactivated, because this employee is TERMINATED.'
          : 'Login account linked and policy acknowledgements synchronized.'
      );
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to link user account.');
    } finally {
      setLinkingUser(false);
    }
  };

  const openAddDocument = () => {
    setEditingDocId(null);
    setDocForm(EMPTY_DOC_FORM);
    setDocFieldErrors({});
    setSelectedDocForFiles(null);
    setShowDocForm(true);
  };

  const closeDocDrawer = () => {
    setShowDocForm(false);
    setSelectedDocForFiles(null);
  };

  const openEditDocument = (doc) => {
    setEditingDocId(doc.id);
    setDocForm({
      documentType: doc.documentType || '',
      title: doc.title || '',
      referenceNumber: doc.referenceNumber || '',
      issuedDate: doc.issuedDate ? String(doc.issuedDate).slice(0, 10) : '',
      expiryDate: doc.expiryDate ? String(doc.expiryDate).slice(0, 10) : '',
      status: doc.status || 'VALID',
      notes: doc.notes || '',
    });
    setDocFieldErrors({});
    setSelectedDocForFiles(doc);
    setShowDocForm(true);
  };

  const handleDocSubmit = async (e) => {
    e.preventDefault();
    if (docSubmitting || isDemoMode) return;

    const errs = {};
    if (!docForm.documentType.trim() || docForm.documentType.trim().length < 2) {
      errs.documentType = 'Document type must be at least 2 characters.';
    }
    if (!docForm.title.trim() || docForm.title.trim().length < 2) {
      errs.title = 'Document title must be at least 2 characters.';
    }
    if (docForm.issuedDate && docForm.expiryDate && docForm.expiryDate < docForm.issuedDate) {
      errs.expiryDate = 'Expiry date must be on or after issued date.';
    }
    if (Object.keys(errs).length > 0) {
      setDocFieldErrors(errs);
      return;
    }

    setDocSubmitting(true);
    setError('');
    setSuccessMsg('');
    try {
      const payload = {
        documentType: docForm.documentType.trim(),
        title: docForm.title.trim(),
        referenceNumber: docForm.referenceNumber.trim() || null,
        issuedDate: docForm.issuedDate || null,
        expiryDate: docForm.expiryDate || null,
        status: docForm.status,
        notes: docForm.notes.trim() || null,
      };
      if (editingDocId) {
        await updateStaffDocument(id, editingDocId, payload);
        setSuccessMsg('Staff document updated.');
      } else {
        const createdDoc = await createStaffDocument(id, payload);
        const docId = createdDoc?.id || createdDoc?.document?.id;
        if (docId && docPendingFiles.length > 0) {
          const res = await uploadPendingFiles({
            files: docPendingFiles,
            entityType: 'STAFF_DOCUMENT',
            entityId: docId,
            category: 'GENERAL',
            titlePrefix: payload.title,
          });
          if (!res.ok) {
            setError(
              `Saved, but the photo/file could not be uploaded: ${res.error}. You can add it on this page.`
            );
          }
        }
        setSuccessMsg('Staff document added.');
      }
      closeDocDrawer();
      setEditingDocId(null);
      setDocForm(EMPTY_DOC_FORM);
      setDocPendingFiles([]);
      await loadData();
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setDocFieldErrors(mapped);
      setError(err.message || 'Unable to save staff document.');
    } finally {
      setDocSubmitting(false);
    }
  };

  const handleConfirmArchiveDoc = async () => {
    if (!archiveConfirmDoc || docSubmitting || isDemoMode) return;
    setDocSubmitting(true);
    setError('');
    try {
      await updateStaffDocument(id, archiveConfirmDoc.id, { status: 'ARCHIVED' });
      setArchiveConfirmDoc(null);
      setSuccessMsg('Staff document archived.');
      await loadData();
    } catch (err) {
      setError(err.message || 'Unable to archive document.');
    } finally {
      setDocSubmitting(false);
    }
  };

  const documentColumns = [
    {
      key: 'title',
      header: 'Document',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">
            {row.documentType}
            {row.referenceNumber ? ` • Ref: ${row.referenceNumber}` : ''}
          </p>
        </div>
      ),
    },
    { key: 'issuedDate', header: 'Issued', render: (row) => formatDate(row.issuedDate) },
    { key: 'expiryDate', header: 'Expiry', render: (row) => formatDate(row.expiryDate) },
    {
      key: 'status',
      header: 'Status',
      render: (row) => <Badge variant={getDocBadgeVariant(row.status)}>{row.status}</Badge>,
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setSelectedDocForFiles(row)}>
            <FileText className="h-3.5 w-3.5" />
            <span>
              Files{(docFileCounts[row.id] || 0) > 0 ? ` (${docFileCounts[row.id]})` : ''}
            </span>
          </Button>
          {canManage && !isDemoMode ? (
            <>
              <Button variant="outline" size="sm" onClick={() => openEditDocument(row)}>
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
              {row.status !== 'ARCHIVED' && (
                <Button variant="ghost" size="sm" onClick={() => setArchiveConfirmDoc(row)}>
                  <Archive className="h-3.5 w-3.5" />
                  <span>Archive</span>
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() =>
                  setDeleteDialog({
                    title: 'Delete Staff Document',
                    description: `Permanently delete "${row.title}"? This action cannot be undone.`,
                    onConfirm: async () => {
                      setDeleting(true);
                      setError('');
                      try {
                        await deleteStaffDocument(id, row.id);
                        setDeleteDialog(null);
                        setSuccessMsg('Staff document deleted.');
                        await loadStaff();
                      } catch (err) {
                        setDeleteDialog(null);
                        setError(err.message || 'Unable to delete document.');
                      } finally {
                        setDeleting(false);
                      }
                    },
                  })
                }
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Delete</span>
              </Button>
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      {staff && (
        <ProfilePhoto
          entityType="STAFF_PROFILE"
          entityId={staff.id}
          name={`${staff.firstName} ${staff.lastName}`}
          canEdit={canManage && !isDemoMode}
        />
      )}
      <PageHeader
        title={staff ? `${staff.firstName} ${staff.lastName}` : 'Staff Profile'}
        description={staff ? `${staff.employeeCode} • ${staff.jobTitle}` : 'Employee details and compliance documents'}
        badge={staff && <Badge variant="teal">{staff.employmentStatus}</Badge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/staff-records">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Directory</span>
              </Link>
            </Button>
            {canManage && staff && (
              <Button variant="outline" size="sm" asChild>
                <Link to={`/staff-records/${staff.id}/supervisions`}>
                  <FileText className="h-4 w-4" />
                  <span>Supervisions</span>
                </Link>
              </Button>
            )}
            {canManage && !isDemoMode && staff && (
              <>
                <Button size="sm" asChild>
                  <Link to={`/staff-records/${staff.id}/edit`}>
                    <Edit3 className="h-4 w-4" />
                    <span>Edit Profile</span>
                  </Link>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() =>
                    setDeleteDialog({
                      title: 'Delete Staff Profile',
                      description: `Delete staff profile "${staff.firstName} ${staff.lastName}"? Profiles with training, compliance, or policy history cannot be deleted.`,
                      onConfirm: async () => {
                        setDeleting(true);
                        setError('');
                        try {
                          await deleteStaffProfile(staff.id);
                          setDeleteDialog(null);
                          navigate('/staff-records', {
                            state: { successMessage: `Staff profile ${staff.employeeCode} deleted.` },
                          });
                        } catch (err) {
                          setDeleteDialog(null);
                          setError(err.message || 'Unable to delete staff profile.');
                        } finally {
                          setDeleting(false);
                        }
                      },
                    })
                  }
                >
                  <Trash2 className="h-4 w-4" />
                  <span>Delete</span>
                </Button>
              </>
            )}
          </div>
        }
      />

      {successMsg && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="space-y-4">
          <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
          <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
        </div>
      ) : staff ? (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Employment Details</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Email</p>
                  <p className="text-navy-900">{staff.email}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Phone</p>
                  <p className="text-navy-900">{staff.phone || '--'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Department</p>
                  <p className="text-navy-900">{staff.department || '--'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Employment Type</p>
                  <p className="text-navy-900">{staff.employmentType || '--'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Start Date</p>
                  <p className="text-navy-900">{formatDate(staff.startDate)}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">End Date</p>
                  <p className="text-navy-900">{formatDate(staff.endDate)}</p>
                </div>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Next of Kin</CardTitle>
                <CardDescription>Emergency family contact details.</CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm">
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Name</p>
                  <p className="text-navy-900">{staff.nextOfKinName || '--'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Relationship</p>
                  <p className="text-navy-900">{staff.nextOfKinRelationship || '--'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Phone</p>
                  <p className="text-navy-900">{staff.nextOfKinPhone || '--'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Email</p>
                  <p className="text-navy-900">{staff.nextOfKinEmail || '--'}</p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-xs font-medium uppercase text-slate-500">Address</p>
                  <p className="text-navy-900 whitespace-pre-line">{staff.nextOfKinAddress || '--'}</p>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Health, Disability &amp; Allergies</CardTitle>
                <CardDescription>Sensitive personal data.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {!canManage || staff.healthRestricted ? (
                  <Badge variant="neutral">Restricted</Badge>
                ) : (
                  <>
                    <div>
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Disability / Health Notes
                      </p>
                      <p className="text-navy-900 whitespace-pre-line">
                        {staff.disabilityNotes || '--'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase text-slate-500">Allergies</p>
                      <p className="text-navy-900 whitespace-pre-line">{staff.allergies || '--'}</p>
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase text-slate-500">
                        Reasonable Adjustments
                      </p>
                      <p className="text-navy-900 whitespace-pre-line">
                        {staff.reasonableAdjustments || '--'}
                      </p>
                    </div>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-teal-700" />
                  <span>System Login Link</span>
                </CardTitle>
                <CardDescription>
                  Link an active system user account for self-service access
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {staff.user ? (
                  <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3 space-y-1">
                    <p className="font-semibold text-navy-900">
                      {staff.user.firstName} {staff.user.lastName}
                    </p>
                    <p className="text-xs text-slate-600">{staff.user.email}</p>
                    <Badge variant="teal">{staff.user.role?.name || 'User'}</Badge>
                  </div>
                ) : (
                  <>
                    <Badge variant="neutral">No Linked Login Account</Badge>
                    {canManage && !isDemoMode && (
                      <form onSubmit={handleLinkUser} className="space-y-2 pt-2">
                        <Select
                          value={selectedLinkUserId}
                          onChange={(e) => setSelectedLinkUserId(e.target.value)}
                          aria-label="Select user to link"
                        >
                          <option value="">Select unlinked user...</option>
                          {linkableUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.firstName} {u.lastName} ({u.email})
                            </option>
                          ))}
                        </Select>
                        <Button
                          type="submit"
                          size="sm"
                          className="w-full"
                          disabled={!selectedLinkUserId || linkingUser}
                        >
                          {linkingUser ? 'Linking...' : 'Link User Account'}
                        </Button>
                      </form>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Staff Documents */}
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <FileText className="h-4 w-4 text-teal-700" />
                  <span>Compliance & HR Documents</span>
                </CardTitle>
                <CardDescription>
                  Track DBS checks, right-to-work, registrations, and expiry dates.
                </CardDescription>
              </div>
              {canManage && !isDemoMode && (
                <Button size="sm" onClick={openAddDocument}>
                  <Plus className="h-4 w-4" />
                  <span>Add Document</span>
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <Drawer
                open={showDocForm || Boolean(selectedDocForFiles)}
                onClose={closeDocDrawer}
                busy={docSubmitting}
                title={showDocForm ? (editingDocId ? 'Update Staff Document' : 'Add Staff Document') : `Files: ${selectedDocForFiles?.title || ''}`}
              >
                {error && (
                  <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {showDocForm && (
                <form
                  onSubmit={handleDocSubmit}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      id="docType"
                      label="Document Type"
                      required
                      error={docFieldErrors.documentType}
                    >
                      <Input
                        id="docType"
                        value={docForm.documentType}
                        onChange={(e) => setDocForm((p) => ({ ...p, documentType: e.target.value }))}
                        placeholder="e.g. DBS_CHECK, NMC_PIN"
                      />
                    </FormField>
                    <FormField id="docTitle" label="Title" required error={docFieldErrors.title}>
                      <Input
                        id="docTitle"
                        value={docForm.title}
                        onChange={(e) => setDocForm((p) => ({ ...p, title: e.target.value }))}
                        placeholder="Enhanced DBS Certificate"
                      />
                    </FormField>
                    <FormField id="docRef" label="Reference Number" error={docFieldErrors.referenceNumber}>
                      <Input
                        id="docRef"
                        value={docForm.referenceNumber}
                        onChange={(e) => setDocForm((p) => ({ ...p, referenceNumber: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="docIssued" label="Issued Date" error={docFieldErrors.issuedDate}>
                      <Input
                        id="docIssued"
                        type="date"
                        value={docForm.issuedDate}
                        onChange={(e) => setDocForm((p) => ({ ...p, issuedDate: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="docExpiry" label="Expiry Date" error={docFieldErrors.expiryDate}>
                      <Input
                        id="docExpiry"
                        type="date"
                        value={docForm.expiryDate}
                        onChange={(e) => setDocForm((p) => ({ ...p, expiryDate: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="docStatus" label="Status" error={docFieldErrors.status}>
                      <Select
                        id="docStatus"
                        value={docForm.status}
                        onChange={(e) => setDocForm((p) => ({ ...p, status: e.target.value }))}
                      >
                        <option value="VALID">VALID</option>
                        <option value="EXPIRING_SOON">EXPIRING_SOON</option>
                        <option value="EXPIRED">EXPIRED</option>
                        <option value="ARCHIVED">ARCHIVED</option>
                      </Select>
                    </FormField>
                  </div>
                  <FormField id="docNotes" label="Notes" error={docFieldErrors.notes}>
                    <Textarea
                      id="docNotes"
                      rows={2}
                      value={docForm.notes}
                      onChange={(e) => setDocForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </FormField>
                  {!editingDocId && (
                    <PendingFilePicker
                      id="docPendingFile"
                      label="Attach Document (Optional)"
                      accept="all"
                      files={docPendingFiles}
                      onChange={setDocPendingFiles}
                      disabled={docSubmitting}
                      helperText="Optional. JPG, PNG, WEBP, PDF, or DOCX."
                    />
                  )}
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={closeDocDrawer}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={docSubmitting}>
                      {docSubmitting ? 'Saving...' : editingDocId ? 'Save Document' : 'Add Document'}
                    </Button>
                  </div>
                </form>
                )}
                {selectedDocForFiles && (
                  <div className="mt-6">
                    <AttachmentsPanel
                      key={selectedDocForFiles.id}
                      entityType="STAFF_DOCUMENT"
                      entityId={selectedDocForFiles.id}
                      title={showDocForm ? 'Existing files' : `Files: ${selectedDocForFiles.title}`}
                      canEdit={canManage && !isDemoMode}
                    />
                  </div>
                )}
              </Drawer>

              {archiveConfirmDoc && (
                <div
                  role="dialog"
                  aria-modal="true"
                  className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <p className="text-sm text-amber-900">
                    Archive document <strong>{archiveConfirmDoc.title}</strong>? Historical records are preserved.
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setArchiveConfirmDoc(null)}
                    >
                      Cancel
                    </Button>
                    <Button size="sm" onClick={handleConfirmArchiveDoc} disabled={docSubmitting}>
                      Confirm Archive
                    </Button>
                  </div>
                </div>
              )}

              {staff.documents?.length ? (
                <ResponsiveTable columns={documentColumns} data={staff.documents} />
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                  No documents recorded for this staff profile yet.
                </div>
              )}
            </CardContent>
          </Card>


          <AttachmentsPanel
            entityType="STAFF_PROFILE"
            entityId={staff.id}
            title="Documents & Evidence"
            excludeCategories={['PROFILE_PHOTO', 'RISK_ASSESSMENT']}
            canEdit={canManage && !isDemoMode}
          />

          <AttachmentsPanel
            entityType="STAFF_PROFILE"
            entityId={staff.id}
            title="Risk Assessments"
            defaultCategory="RISK_ASSESSMENT"
            categories={[{ value: 'RISK_ASSESSMENT', label: 'Risk Assessment' }]}
            onlyCategories={['RISK_ASSESSMENT']}
            canEdit={canManage && !isDemoMode}
          />
        </>
      ) : null}

      <ConfirmDialog
        open={Boolean(deleteDialog)}
        title={deleteDialog?.title}
        description={deleteDialog?.description}
        loading={deleting}
        onConfirm={() => deleteDialog?.onConfirm?.()}
        onCancel={() => setDeleteDialog(null)}
      />
    </div>
  );
}

