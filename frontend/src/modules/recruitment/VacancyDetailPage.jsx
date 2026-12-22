import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Plus,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import {
  deleteApplicant,
  deleteVacancy,
  fetchVacancyById,
  formatVacancyPay,
  hireApplicant,
  registerApplicant,
  updateApplicantStage,
} from '@/services/recruitmentService';
import { fetchLinkableUsers } from '@/services/staffService';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { Drawer } from '@/components/common/Drawer';
import { PageHeader } from '@/components/common/PageHeader';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

function getStageBadgeVariant(stage) {
  if (stage === 'HIRED') return 'teal';
  if (stage === 'OFFER' || stage === 'INTERVIEW') return 'warning';
  if (stage === 'REJECTED' || stage === 'WITHDRAWN') return 'danger';
  return 'neutral';
}

const EMPLOYEE_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

export function VacancyDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('recruitment:manage');
  const canManageStaff = hasPermission('staff_records:manage');

  const [vacancy, setVacancy] = useState(null);
  const [linkableUsers, setLinkableUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState(location.state?.successMessage || '');

  // Add applicant form
  const [showAddApplicant, setShowAddApplicant] = useState(false);
  const [appForm, setAppForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    notes: '',
  });
  const [appFieldErrors, setAppFieldErrors] = useState({});
  const [submittingApp, setSubmittingApp] = useState(false);

  // Stage update
  const [stageTarget, setStageTarget] = useState(null);
  const [stageForm, setStageForm] = useState({ stage: 'SCREENING', notes: '' });

  // Hire workflow
  const [hireTarget, setHireTarget] = useState(null);
  const [hireForm, setHireForm] = useState({
    employeeCode: '',
    jobTitle: '',
    department: '',
    employmentType: '',
    startDate: '',
    userId: '',
    email: '',
    notes: '',
  });
  const [hireFieldErrors, setHireFieldErrors] = useState({});
  const [confirmingHire, setConfirmingHire] = useState(false);
  const [hiring, setHiring] = useState(false);

  const loadVacancy = async () => {
    setLoading(true);
    setError('');
    try {
      const [vacData, linkable] = await Promise.all([
        fetchVacancyById(id),
        canManage && canManageStaff ? fetchLinkableUsers() : Promise.resolve([]),
      ]);
      setVacancy(vacData);
      setLinkableUsers(linkable || []);
    } catch (err) {
      setError(err.message || 'Unable to load vacancy details.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadVacancy();
  }, [id]);

  const handleAddApplicant = async (e) => {
    e.preventDefault();
    if (submittingApp || isDemoMode) return;
    const errs = {};
    if (!appForm.firstName.trim()) errs.firstName = 'First name is required.';
    if (!appForm.lastName.trim()) errs.lastName = 'Last name is required.';
    if (!appForm.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(appForm.email.trim())) {
      errs.email = 'Valid email is required.';
    }
    if (Object.keys(errs).length > 0) {
      setAppFieldErrors(errs);
      return;
    }

    setSubmittingApp(true);
    setError('');
    setSuccessMsg('');
    try {
      await registerApplicant(id, {
        firstName: appForm.firstName.trim(),
        lastName: appForm.lastName.trim(),
        email: appForm.email.trim().toLowerCase(),
        phone: appForm.phone.trim() || null,
        notes: appForm.notes.trim() || null,
      });
      setAppForm({ firstName: '', lastName: '', email: '', phone: '', notes: '' });
      setAppFieldErrors({});
      setShowAddApplicant(false);
      setSuccessMsg('Applicant registered.');
      await loadVacancy();
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setAppFieldErrors(mapped);
      setError(err.message || 'Unable to register applicant.');
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleStageSubmit = async (e) => {
    e.preventDefault();
    if (!stageTarget || submittingApp || isDemoMode) return;
    setSubmittingApp(true);
    setError('');
    setSuccessMsg('');
    try {
      await updateApplicantStage(stageTarget.id, {
        stage: stageForm.stage,
        notes: stageForm.notes.trim() || null,
      });
      setStageTarget(null);
      setSuccessMsg('Applicant stage updated.');
      await loadVacancy();
    } catch (err) {
      setError(err.message || 'Unable to update applicant stage.');
    } finally {
      setSubmittingApp(false);
    }
  };

  const openHireModal = (applicant) => {
    setStageTarget(null);
    setHireTarget(applicant);
    setConfirmingHire(false);
    setHireFieldErrors({});
    setHireForm({
      employeeCode: '',
      jobTitle: vacancy?.title || '',
      department: vacancy?.department || '',
      employmentType: '',
      startDate: '',
      userId: '',
      email: applicant.email || '',
      notes: '',
    });
  };

  const handleHireValidate = (e) => {
    e.preventDefault();
    const errs = {};
    if (!EMPLOYEE_CODE_REGEX.test(hireForm.employeeCode.trim().toUpperCase())) {
      errs.employeeCode = 'Employee code must be 3–32 characters (letters, numbers, hyphens).';
    }
    if (!hireForm.startDate) errs.startDate = 'Start date is required.';
    if (hireForm.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(hireForm.email.trim())) {
      errs.email = 'Please enter a valid email address.';
    }
    if (Object.keys(errs).length > 0) {
      setHireFieldErrors(errs);
      return;
    }
    setHireFieldErrors({});
    setConfirmingHire(true);
  };

  const handleConfirmHire = async () => {
    if (!hireTarget || hiring || isDemoMode) return;
    setHiring(true);
    setError('');
    setSuccessMsg('');
    try {
      const res = await hireApplicant(hireTarget.id, {
        employeeCode: hireForm.employeeCode.trim().toUpperCase(),
        ...(hireForm.jobTitle.trim() ? { jobTitle: hireForm.jobTitle.trim() } : {}),
        department: hireForm.department.trim() || null,
        employmentType: hireForm.employmentType.trim() || null,
        startDate: hireForm.startDate,
        userId: hireForm.userId || null,
        ...(hireForm.email.trim() ? { email: hireForm.email.trim().toLowerCase() } : {}),
        notes: hireForm.notes.trim() || null,
      });
      setHireTarget(null);
      setConfirmingHire(false);
      setSuccessMsg(
        `Applicant hired and linked to Staff Profile ${res.staff?.employeeCode || ''}.`
      );
      await loadVacancy();
    } catch (err) {
      setConfirmingHire(false);
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setHireFieldErrors(mapped);
      setError(err.message || 'Unable to complete hiring.');
    } finally {
      setHiring(false);
    }
  };

  const stageCounts = (vacancy?.applicants || []).reduce((acc, app) => {
    acc[app.stage] = (acc[app.stage] || 0) + 1;
    return acc;
  }, {});

  const applicantColumns = [
    {
      key: 'name',
      header: 'Applicant',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">
            {row.firstName} {row.lastName}
          </p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone', render: (row) => row.phone || '--' },
    {
      key: 'stage',
      header: 'Stage',
      render: (row) => <Badge variant={getStageBadgeVariant(row.stage)}>{row.stage}</Badge>,
    },
    {
      key: 'hiredStaff',
      header: 'Staff Link',
      render: (row) =>
        row.hiredStaff ? (
          <Link
            to={`/staff-records/${row.hiredStaff.id}`}
            className="font-mono text-xs font-semibold text-teal-700 underline"
          >
            {row.hiredStaff.employeeCode}
          </Link>
        ) : (
          <span className="text-xs text-slate-400">--</span>
        ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) =>
        canManage && !isDemoMode && row.stage !== 'HIRED' ? (
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setHireTarget(null);
                setStageTarget(row);
                setStageForm({ stage: row.stage, notes: row.notes || '' });
              }}
            >
              Stage
            </Button>
            {row.stage !== 'REJECTED' && row.stage !== 'WITHDRAWN' && (
              <Button size="sm" onClick={() => openHireModal(row)}>
                <UserCheck className="h-3.5 w-3.5" />
                <span>Hire</span>
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600 hover:bg-red-50 hover:text-red-700"
              onClick={() =>
                setDeleteDialog({
                  title: 'Delete Applicant',
                  description: `Remove applicant "${row.firstName} ${row.lastName}" from this vacancy?`,
                  onConfirm: async () => {
                    setDeleting(true);
                    setError('');
                    try {
                      await deleteApplicant(row.id);
                      setDeleteDialog(null);
                      setSuccessMsg('Applicant deleted.');
                      await loadVacancy();
                    } catch (err) {
                      setDeleteDialog(null);
                      setError(err.message || 'Unable to delete applicant.');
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
          </div>
        ) : (
          <span className="text-xs text-slate-400">
            {row.stage === 'HIRED' ? 'Hired' : 'Read-only'}
          </span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={vacancy ? vacancy.title : 'Vacancy Details'}
        description={
          vacancy
            ? `${vacancy.vacancyCode} • ${vacancy.department || 'General'}`
            : 'Vacancy overview and applicant pipeline'
        }
        badge={vacancy && <Badge variant="teal">{vacancy.status}</Badge>}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" asChild>
              <Link to="/recruitment">
                <ArrowLeft className="h-4 w-4" />
                <span>Back to Recruitment</span>
              </Link>
            </Button>
            {canManage && !isDemoMode && vacancy && (
              <>
                <Button size="sm" asChild>
                  <Link to={`/recruitment/${vacancy.id}/edit`}>
                    <Edit3 className="h-4 w-4" />
                    <span>Edit Vacancy</span>
                  </Link>
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={() =>
                    setDeleteDialog({
                      title: 'Delete Vacancy',
                      description: `Delete vacancy "${vacancy.title}"? Vacancies with applicants cannot be deleted.`,
                      onConfirm: async () => {
                        setDeleting(true);
                        setError('');
                        try {
                          await deleteVacancy(vacancy.id);
                          setDeleteDialog(null);
                          navigate('/recruitment', {
                            state: { successMessage: `Vacancy ${vacancy.vacancyCode} deleted.` },
                          });
                        } catch (err) {
                          setDeleteDialog(null);
                          setError(err.message || 'Unable to delete vacancy.');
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
        <div className="h-48 animate-pulse rounded-xl bg-slate-100" />
      ) : vacancy ? (
        <>
          <Card>
            <CardHeader>
              <CardTitle>Vacancy Overview</CardTitle>
              <CardDescription>
                Hiring Manager:{' '}
                {vacancy.hiringManager
                  ? `${vacancy.hiringManager.firstName} ${vacancy.hiringManager.lastName}`
                  : '--'}{' '}
                • Closing Date:{' '}
                {vacancy.closingDate ? String(vacancy.closingDate).slice(0, 10) : 'Not set'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {formatVacancyPay(vacancy) && (
                <div>
                  <p className="text-xs font-medium uppercase text-slate-500">Pay</p>
                  <p className="text-sm font-semibold text-teal-700">{formatVacancyPay(vacancy)}</p>
                </div>
              )}
              <p className="text-sm text-slate-700 whitespace-pre-line">{vacancy.description}</p>
              {vacancy.requirements && (
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs font-medium uppercase text-slate-500 mb-1">Requirements</p>
                  <p className="text-sm text-slate-700 whitespace-pre-line">{vacancy.requirements}</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-2">
                {Object.entries(stageCounts).map(([stage, count]) => (
                  <Badge key={stage} variant={getStageBadgeVariant(stage)}>
                    {stage}: {count}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-teal-700" />
                  <span>Applicants ({vacancy.applicants?.length || 0})</span>
                </CardTitle>
                <CardDescription>
                  Track screening, interviews, offers, and atomic hiring to Staff Records.
                </CardDescription>
              </div>
              {canManage && !isDemoMode && vacancy.status !== 'CLOSED' && (
                <Button size="sm" onClick={() => { setError(''); setShowAddApplicant(true); }}>
                  <Plus className="h-4 w-4" />
                  <span>Add Applicant</span>
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <Drawer
                open={showAddApplicant}
                onClose={() => setShowAddApplicant(false)}
                busy={submittingApp}
                title={'Register Applicant'}
              >
                {error && (
                  <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {showAddApplicant && (
                <form
                  onSubmit={handleAddApplicant}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      id="appFirstName"
                      label="First Name"
                      required
                      error={appFieldErrors.firstName}
                    >
                      <Input
                        id="appFirstName"
                        value={appForm.firstName}
                        onChange={(e) => setAppForm((p) => ({ ...p, firstName: e.target.value }))}
                      />
                    </FormField>
                    <FormField
                      id="appLastName"
                      label="Last Name"
                      required
                      error={appFieldErrors.lastName}
                    >
                      <Input
                        id="appLastName"
                        value={appForm.lastName}
                        onChange={(e) => setAppForm((p) => ({ ...p, lastName: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="appEmail" label="Email" required error={appFieldErrors.email}>
                      <Input
                        id="appEmail"
                        type="email"
                        value={appForm.email}
                        onChange={(e) => setAppForm((p) => ({ ...p, email: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="appPhone" label="Phone" error={appFieldErrors.phone}>
                      <Input
                        id="appPhone"
                        value={appForm.phone}
                        onChange={(e) => setAppForm((p) => ({ ...p, phone: e.target.value }))}
                      />
                    </FormField>
                  </div>
                  <FormField id="appNotes" label="Notes" error={appFieldErrors.notes}>
                    <Textarea
                      id="appNotes"
                      rows={2}
                      value={appForm.notes}
                      onChange={(e) => setAppForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </FormField>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setShowAddApplicant(false)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={submittingApp}>
                      {submittingApp ? 'Saving...' : 'Register Applicant'}
                    </Button>
                  </div>
                </form>
                )}
              </Drawer>

              <Drawer
                open={stageTarget}
                onClose={() => setStageTarget(null)}
                busy={false}
                title={`Update Stage: ${stageTarget?.firstName || ''} ${stageTarget?.lastName || ''}`}
              >
                {error && (
                  <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {stageTarget && (
                <form
                  onSubmit={handleStageSubmit}
                  className="space-y-3"
                >
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <FormField id="stageSelect" label="Stage" required>
                      <Select
                        id="stageSelect"
                        value={stageForm.stage}
                        onChange={(e) => setStageForm((p) => ({ ...p, stage: e.target.value }))}
                      >
                        <option value="APPLIED">APPLIED</option>
                        <option value="SCREENING">SCREENING</option>
                        <option value="INTERVIEW">INTERVIEW</option>
                        <option value="OFFER">OFFER</option>
                        <option value="REJECTED">REJECTED</option>
                        <option value="WITHDRAWN">WITHDRAWN</option>
                      </Select>
                    </FormField>
                    <FormField id="stageNotes" label="Notes">
                      <Input
                        id="stageNotes"
                        value={stageForm.notes}
                        onChange={(e) => setStageForm((p) => ({ ...p, notes: e.target.value }))}
                      />
                    </FormField>
                  </div>
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setStageTarget(null)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={submittingApp}>
                      Save Stage
                    </Button>
                  </div>
                </form>
                )}
              </Drawer>

              <Drawer
                open={hireTarget}
                onClose={() => setHireTarget(null)}
                busy={hiring}
                title={`Hire Applicant & Create Staff Profile: ${hireTarget?.firstName || ''} ${hireTarget?.lastName || ''}`}
              >
                {error && (
                  <div role="alert" className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
                {hireTarget && (
                <form
                  onSubmit={handleHireValidate}
                  className="space-y-4"
                >
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      id="hireEmpCode"
                      label="Employee Code"
                      required
                      error={hireFieldErrors.employeeCode}
                    >
                      <Input
                        id="hireEmpCode"
                        value={hireForm.employeeCode}
                        onChange={(e) =>
                          setHireForm((p) => ({ ...p, employeeCode: e.target.value }))
                        }
                        placeholder="EMP-101"
                      />
                    </FormField>
                    <FormField
                      id="hireStartDate"
                      label="Start Date"
                      required
                      error={hireFieldErrors.startDate}
                    >
                      <Input
                        id="hireStartDate"
                        type="date"
                        value={hireForm.startDate}
                        onChange={(e) => setHireForm((p) => ({ ...p, startDate: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="hireJobTitle" label="Job Title" error={hireFieldErrors.jobTitle}>
                      <Input
                        id="hireJobTitle"
                        value={hireForm.jobTitle}
                        onChange={(e) => setHireForm((p) => ({ ...p, jobTitle: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="hireDept" label="Department" error={hireFieldErrors.department}>
                      <Input
                        id="hireDept"
                        value={hireForm.department}
                        onChange={(e) => setHireForm((p) => ({ ...p, department: e.target.value }))}
                      />
                    </FormField>
                    <FormField
                      id="hireEmpType"
                      label="Employment Type"
                      error={hireFieldErrors.employmentType}
                    >
                      <Input
                        id="hireEmpType"
                        value={hireForm.employmentType}
                        onChange={(e) =>
                          setHireForm((p) => ({ ...p, employmentType: e.target.value }))
                        }
                        placeholder="Full-Time"
                      />
                    </FormField>
                    <FormField id="hireEmail" label="Staff Email" error={hireFieldErrors.email}>
                      <Input
                        id="hireEmail"
                        type="email"
                        value={hireForm.email}
                        onChange={(e) => setHireForm((p) => ({ ...p, email: e.target.value }))}
                      />
                    </FormField>
                    {canManageStaff && (
                      <FormField id="hireUserId" label="Link Existing User (Optional)">
                        <Select
                          id="hireUserId"
                          value={hireForm.userId}
                          onChange={(e) => setHireForm((p) => ({ ...p, userId: e.target.value }))}
                        >
                          <option value="">No linked login</option>
                          {linkableUsers.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.firstName} {u.lastName} ({u.email})
                            </option>
                          ))}
                        </Select>
                      </FormField>
                    )}
                  </div>

                  {confirmingHire ? (
                    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs sm:text-sm text-amber-900">
                        Confirm hiring <strong>{hireTarget.firstName} {hireTarget.lastName}</strong>{' '}
                        as <strong>{hireForm.employeeCode.toUpperCase()}</strong>? This atomically
                        creates a Staff Profile and marks the applicant HIRED.
                      </p>
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setConfirmingHire(false)}
                        >
                          Back
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          onClick={handleConfirmHire}
                          disabled={hiring}
                        >
                          {hiring ? 'Hiring...' : 'Confirm Hire'}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setHireTarget(null)}
                      >
                        Cancel
                      </Button>
                      <Button type="submit" size="sm">
                        Continue to Confirm Hire
                      </Button>
                    </div>
                  )}
                </form>
                )}
              </Drawer>

              {vacancy.applicants?.length ? (
                <ResponsiveTable columns={applicantColumns} data={vacancy.applicants} />
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
                  No applicants registered for this vacancy yet.
                </div>
              )}
            </CardContent>
          </Card>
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

