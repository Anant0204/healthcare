import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  FileCheck2,
  History,
  Trash2,
  UserCheck,
} from 'lucide-react';
import {
  acknowledgePolicy,
  deletePolicy,
  fetchPolicyById,
  fetchPolicyReadStatus,
  updatePolicyStatus,
} from '@/services/policyService';
import { fetchLinkableUsers, fetchStaffList } from '@/services/staffService';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { getAttachmentUrl, listAttachments } from '@/services/attachmentService';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function formatDate(v) {
  return v ? String(v).slice(0, 10) : '--';
}

export function PolicyDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('policies:manage');
  const canAcknowledge = hasPermission('policies:acknowledge') || canManage;

  const [policy, setPolicy] = useState(null);
  const [staffList, setStaffList] = useState([]);
  const [unlinkedUsers, setUnlinkedUsers] = useState([]);
  const [readStatus, setReadStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(location.state?.warningMessage || '');
  const [successMsg, setSuccessMsg] = useState(location.state?.successMessage || '');
  const [primaryDoc, setPrimaryDoc] = useState(null);

  // Status transition
  const [nextStatus, setNextStatus] = useState('');
  const [confirmArchive, setConfirmArchive] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // Self-service ack confirmation
  const [confirmSelfAck, setConfirmSelfAck] = useState(false);
  const [acknowledging, setAcknowledging] = useState(false);
  const [adminAckOpen, setAdminAckOpen] = useState(false);

  // Admin-recorded ack form
  const [adminSubjectType, setAdminSubjectType] = useState('STAFF');
  const [adminStaffId, setAdminStaffId] = useState('');
  const [adminUserId, setAdminUserId] = useState('');

  const loadPolicy = async () => {
    setLoading(true);
    setError((prev) => prev);
    try {
      const canViewStaff = hasPermission('staff_records:view') || hasPermission('hr:view');
      const canManageStaff = hasPermission('staff_records:manage');
      const [polData, staffRes, linkable, docList, readData] = await Promise.all([
        fetchPolicyById(id),
        canManage && canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
        canManage && canManageStaff ? fetchLinkableUsers() : Promise.resolve([]),
        listAttachments('POLICY', id).catch(() => []),
        canManage ? fetchPolicyReadStatus(id).catch(() => null) : Promise.resolve(null),
      ]);
      setPolicy(polData);
      setNextStatus(polData.status);
      setStaffList(staffRes?.items || []);
      setUnlinkedUsers(linkable || []);
      setPrimaryDoc(docList?.[0] || null);
      setReadStatus(readData);
    } catch (err) {
      setError(err.message || 'Unable to load policy details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPolicy();
  }, [id]);

  const applyStatusUpdate = async (targetStatus) => {
    setUpdatingStatus(true);
    setError('');
    setSuccessMsg('');
    try {
      await updatePolicyStatus(id, targetStatus);
      setConfirmArchive(false);
      setSuccessMsg(`Policy status updated to ${targetStatus}.`);
      await loadPolicy();
    } catch (err) {
      setError(err.message || 'Unable to update policy status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleStatusSubmit = (e) => {
    e.preventDefault();
    if (!nextStatus || nextStatus === policy?.status || updatingStatus || isDemoMode) return;
    if (nextStatus === 'ARCHIVED') {
      setConfirmArchive(true);
      return;
    }
    applyStatusUpdate(nextStatus);
  };

  const handleSelfAck = async () => {
    if (acknowledging || isDemoMode) return;
    setAcknowledging(true);
    setError('');
    setSuccessMsg('');
    try {
      await acknowledgePolicy(id, {
        policyVersionId: latestVersion?.id,
        acknowledgementMethod: 'SELF_SERVICE',
      });
      setConfirmSelfAck(false);
      setSuccessMsg(`Policy version v${policy.currentVersion} acknowledged.`);
      await loadPolicy();
    } catch (err) {
      setConfirmSelfAck(false);
      setError(err.message || 'Unable to record acknowledgement.');
    } finally {
      setAcknowledging(false);
    }
  };

  const handleAdminAck = async (e) => {
    e.preventDefault();
    if (acknowledging || isDemoMode) return;
    if (adminSubjectType === 'STAFF' && !adminStaffId) return;
    if (adminSubjectType === 'USER' && !adminUserId) return;

    setAcknowledging(true);
    setError('');
    setSuccessMsg('');
    try {
      await acknowledgePolicy(id, {
        policyVersionId: latestVersion?.id,
        acknowledgementMethod: 'ADMIN_RECORDED',
        ...(adminSubjectType === 'STAFF' ? { staffId: adminStaffId } : { userId: adminUserId }),
      });
      setAdminStaffId('');
      setAdminUserId('');
      setSuccessMsg('Administrator-recorded acknowledgement saved.');
      setAdminAckOpen(false);
      await loadPolicy();
    } catch (err) {
      setError(err.message || 'Unable to record acknowledgement.');
    } finally {
      setAcknowledging(false);
    }
  };

  const latestVersion = policy?.versions?.[0];
  const ackColumns = [
    {
      key: 'subject',
      header: 'Employee / User',
      render: (row) =>
        row.staff ? (
          <div>
            <p className="font-medium text-navy-900">
              {row.staff.firstName} {row.staff.lastName}
            </p>
            <p className="font-mono text-xs text-slate-500">{row.staff.employeeCode}</p>
          </div>
        ) : row.user ? (
          <p className="font-medium text-navy-900">
            {row.user.firstName} {row.user.lastName}
          </p>
        ) : (
          '--'
        ),
    },
    {
      key: 'acknowledgementMethod',
      header: 'Method',
      render: (row) => (
        <Badge variant={row.acknowledgementMethod === 'SELF_SERVICE' ? 'teal' : 'neutral'}>
          {row.acknowledgementMethod}
        </Badge>
      ),
    },
    {
      key: 'recordedBy',
      header: 'Recorded By',
      render: (row) =>
        row.recordedBy ? `${row.recordedBy.firstName} ${row.recordedBy.lastName}` : '--',
    },
    {
      key: 'acknowledgedAt',
      header: 'Acknowledged At',
      render: (row) => (row.acknowledgedAt ? new Date(row.acknowledgedAt).toLocaleString() : '--'),
    },
    {
      key: 'status',
      header: 'History Status',
      render: (row) =>
        row.supersededAt ? (
          <Badge variant="warning">Superseded ({row.supersededReason || 'Merged'})</Badge>
        ) : (
          <Badge variant="teal">Active</Badge>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={policy ? policy.title : 'Policy Details'}
        description={policy ? `${policy.policyCode} • ${policy.category}` : 'Policy document & versions'}
        badge={policy && <Badge variant="teal">{policy.status} • v{policy.currentVersion}</Badge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/policies">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Policies</span>
              </Link>
            </Button>
            {canManage && !isDemoMode && policy && policy.status !== 'ARCHIVED' && (
              <>
                <Button size="sm" asChild>
                  <Link to={`/policies/${policy.id}/edit`}>
                    <Edit3 className="h-4 w-4" />
                    <span>Edit / New Version</span>
                  </Link>
                </Button>
                {policy.status === 'DRAFT' && (
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setConfirmDelete(true)}
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Delete Draft</span>
                  </Button>
                )}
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
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : policy ? (
        <>
          <AttachmentsPanel
            entityType="POLICY"
            entityId={policy.id}
            title={policy.category === 'Guidance & Toolkit' ? 'Guidance Documents' : 'Policy Documents'}
            defaultCategory="POLICY_DOCUMENT"
            categories={[
              { value: 'POLICY_DOCUMENT', label: 'Policy Document' },
              { value: 'GENERAL', label: 'General' },
            ]}
            canEdit={canManage && !isDemoMode}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0">
                <div>
                  <CardTitle>
                    {policy.category === 'Guidance & Toolkit'
                      ? `Guidance Summary (v${policy.currentVersion})`
                      : `Current Policy Summary (v${policy.currentVersion})`}
                  </CardTitle>
                  <CardDescription>
                    Owner: {policy.owner ? `${policy.owner.firstName} ${policy.owner.lastName}` : '--'}{' '}
                    • Effective: {formatDate(policy.effectiveDate)} • Review:{' '}
                    {formatDate(policy.reviewDate)}
                  </CardDescription>
                </div>
                {primaryDoc && (
                  <Button
                    type="button"
                    size="sm"
                    onClick={async () => {
                      // No 'noopener' here: with it, window.open returns null and the tab can't be
                      // pointed at the file. Detach the opener manually instead.
                      const tab = window.open('', '_blank');
                      if (tab) tab.opener = null;
                      try {
                        const res = await getAttachmentUrl(primaryDoc.id);
                        if (res?.url && tab) {
                          tab.location.href = res.url;
                        } else if (tab) {
                          tab.close();
                        }
                      } catch (err) {
                        if (tab) tab.close();
                        setError(err?.message || 'Unable to open document.');
                      }
                    }}
                  >
                    Open document
                  </Button>
                )}
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-4 text-sm text-slate-800 whitespace-pre-wrap">
                  {latestVersion?.contentText || 'See attached document above.'}
                </div>
                {latestVersion?.externalDocumentUrl && (
                  <p className="text-xs text-slate-600">
                    External Reference:{' '}
                    <a
                      href={latestVersion.externalDocumentUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-teal-700 underline"
                    >
                      {latestVersion.externalDocumentUrl}
                    </a>
                  </p>
                )}
              </CardContent>
            </Card>

            <div className="space-y-4">
              {canManage && !isDemoMode && (
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Status Management</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <form onSubmit={handleStatusSubmit} className="space-y-3">
                      <Select
                        value={nextStatus}
                        onChange={(e) => setNextStatus(e.target.value)}
                        aria-label="Policy status"
                      >
                        <option value="DRAFT">DRAFT</option>
                        <option value="ACTIVE">ACTIVE</option>
                        <option value="UNDER_REVIEW">UNDER_REVIEW</option>
                        <option value="ARCHIVED">ARCHIVED</option>
                      </Select>
                      <Button
                        type="submit"
                        size="sm"
                        className="w-full"
                        disabled={nextStatus === policy.status || updatingStatus}
                      >
                        {updatingStatus ? 'Updating...' : 'Update Status'}
                      </Button>
                    </form>
                    {confirmArchive && (
                      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-2 text-xs text-amber-900">
                        <p>Archive this policy? Archived policies cannot be edited or acknowledged.</p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmArchive(false)}
                          >
                            Cancel
                          </Button>
                          <Button
                            size="sm"
                            onClick={() => applyStatusUpdate('ARCHIVED')}
                            disabled={updatingStatus}
                          >
                            Confirm Archive
                          </Button>
                        </div>
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}

              {canAcknowledge && policy.status === 'ACTIVE' && !isDemoMode && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <FileCheck2 className="h-4 w-4 text-teal-700" />
                      <span>Read &amp; Acknowledge</span>
                    </CardTitle>
                    <CardDescription>
                      Confirm you have read and understood v{policy.currentVersion}.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {policy.acknowledgedByMe ? (
                      <Badge variant="teal">You have read this version</Badge>
                    ) : confirmSelfAck ? (
                      <div className="space-y-2 rounded-lg border border-teal-200 bg-teal-50 p-3 text-xs text-teal-900">
                        <p>Record your personal acknowledgement for v{policy.currentVersion}?</p>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setConfirmSelfAck(false)}
                          >
                            Cancel
                          </Button>
                          <Button size="sm" onClick={handleSelfAck} disabled={acknowledging}>
                            {acknowledging ? 'Recording...' : 'Confirm'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => setConfirmSelfAck(true)}
                      >
                        I have read this policy
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>

          {canManage && readStatus && (
            <Card>
              <CardHeader>
                <CardTitle>
                  Read &amp; acknowledged (v{readStatus.versionNumber})
                </CardTitle>
                <CardDescription>
                  {readStatus.acknowledged.length} of {readStatus.totalStaffCount} active staff with login have read this version.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase text-teal-700">
                    Acknowledged ({readStatus.acknowledged.length})
                  </p>
                  {readStatus.acknowledged.length === 0 ? (
                    <p className="text-sm text-slate-500">No staff have acknowledged this version yet.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {readStatus.acknowledged.map((a) => (
                        <div
                          key={a.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-navy-900">
                            {a.name}
                            {a.employeeCode ? ` (${a.employeeCode})` : ''}
                          </span>
                          <span className="text-slate-500">
                            {new Date(a.acknowledgedAt).toLocaleString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase text-amber-700">
                    Not yet acknowledged ({readStatus.notYet.length})
                  </p>
                  {readStatus.notYet.length === 0 ? (
                    <p className="text-sm text-slate-500">All active staff have read this version.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {readStatus.notYet.map((s) => (
                        <div
                          key={s.staffId}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs"
                        >
                          <span className="font-medium text-navy-900">
                            {s.name}
                            {s.employeeCode ? ` (${s.employeeCode})` : ''}
                          </span>
                          <span className="text-slate-500">{s.department || 'Staff'}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Admin-Recorded Acknowledgement & History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <UserCheck className="h-4 w-4 text-teal-700" />
                <span>Acknowledgements (v{latestVersion?.versionNumber || policy.currentVersion})</span>
              </CardTitle>
              <CardDescription>
                {canManage
                  ? 'Full staff acknowledgement log including self-service and administrator-recorded entries.'
                  : 'Your personal acknowledgement status for this active policy.'}
              </CardDescription>
              {canManage && policy.status === 'ACTIVE' && !isDemoMode && (
                <div className="pt-2">
                  <Button size="sm" onClick={() => { setError(''); setAdminAckOpen(true); }}>
                    <span>Record Acknowledgement</span>
                  </Button>
                </div>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <Drawer
                open={adminAckOpen && canManage && policy.status === 'ACTIVE' && !isDemoMode}
                onClose={() => setAdminAckOpen(false)}
                busy={acknowledging}
                title={'Record Acknowledgement on Behalf of Staff'}
              >
                {error && (
                  <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {adminAckOpen && canManage && policy.status === 'ACTIVE' && !isDemoMode && (
                <form
                  onSubmit={handleAdminAck}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <FormField id="ackSubjectType" label="Subject Type">
                      <Select
                        id="ackSubjectType"
                        value={adminSubjectType}
                        onChange={(e) => setAdminSubjectType(e.target.value)}
                      >
                        <option value="STAFF">Staff Profile</option>
                        <option value="USER">Unlinked System User</option>
                      </Select>
                    </FormField>

                    {adminSubjectType === 'STAFF' ? (
                      <FormField id="ackStaffId" label="Staff Profile" className="sm:col-span-2">
                        <Select
                          id="ackStaffId"
                          value={adminStaffId}
                          onChange={(e) => setAdminStaffId(e.target.value)}
                        >
                          <option value="">Select staff member...</option>
                          {staffList.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.firstName} {s.lastName} ({s.employeeCode})
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    ) : (
                      <FormField id="ackUserId" label="Unlinked User" className="sm:col-span-2">
                        <Select
                          id="ackUserId"
                          value={adminUserId}
                          onChange={(e) => setAdminUserId(e.target.value)}
                        >
                          <option value="">Select user...</option>
                          {unlinkedUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.firstName} {u.lastName} ({u.email})
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    )}
                  </div>
                  <div className="flex justify-end">
                    <Button type="submit" size="sm" disabled={acknowledging}>
                      {acknowledging ? 'Saving...' : 'Record Admin Acknowledgement'}
                    </Button>
                  </div>
                </form>
                )}
              </Drawer>

              {latestVersion?.acknowledgements?.length ? (
                <ResponsiveTable columns={ackColumns} data={latestVersion.acknowledgements} />
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                  No acknowledgements recorded for this version yet.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Version History */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-4 w-4 text-navy-700" />
                <span>Immutable Version History ({policy.versions?.length || 0})</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {(policy.versions || []).map((v) => (
                <div
                  key={v.id}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-3 text-sm space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={v.versionNumber === policy.currentVersion ? 'teal' : 'neutral'}>
                      Version v{v.versionNumber}
                    </Badge>
                    <span className="text-xs text-slate-500">
                      {v.createdBy ? `${v.createdBy.firstName} ${v.createdBy.lastName}` : '--'} •{' '}
                      {new Date(v.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <p className="text-slate-700">Reason: {v.changeReason}</p>
                </div>
              ))}
            </CardContent>
          </Card>
        </>
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        title="Delete Draft Policy"
        description={`Delete draft policy "${policy?.title || ''}" permanently?`}
        loading={updatingStatus}
        onCancel={() => setConfirmDelete(false)}
        onConfirm={async () => {
          setUpdatingStatus(true);
          setError('');
          try {
            await deletePolicy(policy.id);
            setConfirmDelete(false);
            navigate('/policies', {
              state: { successMessage: `Draft policy ${policy.policyCode} deleted.` },
            });
          } catch (err) {
            setConfirmDelete(false);
            setError(err.message || 'Unable to delete policy.');
          } finally {
            setUpdatingStatus(false);
          }
        }}
      />
    </div>
  );
}

