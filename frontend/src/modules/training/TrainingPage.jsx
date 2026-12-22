import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  GraduationCap,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  createTrainingCourse,
  createTrainingRecord,
  deleteTrainingCourse,
  deleteTrainingRecord,
  fetchTrainingCourses,
  fetchTrainingRecords,
  updateTrainingCourse,
  updateTrainingRecord,
} from '@/services/trainingService';
import { fetchStaffList } from '@/services/staffService';
import { extractFieldErrors } from '@/utils/formErrors';
import { useAuth } from '@/hooks/useAuth';
import { PageHeader } from '@/components/common/PageHeader';
import { AttachmentsPanel } from '@/components/attachments/AttachmentsPanel';
import { PendingFilePicker, uploadPendingFiles } from '@/components/attachments/PendingFilePicker';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Drawer } from '@/components/common/Drawer';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { FormField } from '@/components/forms/FormField';
import { ResponsiveTable } from '@/components/tables/ResponsiveTable';

const COURSE_CODE_REGEX = /^[A-Z0-9-]{3,32}$/;

function formatDate(v) {
  return v ? String(v).slice(0, 10) : '--';
}

function getRecordStatusVariant(status) {
  if (status === 'COMPLETED') return 'teal';
  if (status === 'SCHEDULED') return 'warning';
  if (status === 'EXPIRED') return 'danger';
  return 'neutral';
}

const EMPTY_COURSE_FORM = {
  code: '',
  title: '',
  category: '',
  isMandatory: false,
  validityMonths: '',
  isActive: true,
};

const EMPTY_RECORD_FORM = {
  staffId: '',
  courseId: '',
  status: 'SCHEDULED',
  scheduledDate: '',
  completedDate: '',
  expiryDate: '',
  provider: '',
  certificateRef: '',
  notes: '',
};

export function TrainingPage() {
  const { hasPermission, isDemoMode } = useAuth();
  const canManage = hasPermission('training:manage');
  const canViewStaff = hasPermission('staff_records:view') || hasPermission('hr:view');

  const [courses, setCourses] = useState([]);
  const [staffOptions, setStaffOptions] = useState([]);
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [stats, setStats] = useState({ totalRecords: 0, scheduled: 0, completed: 0, expired: 0 });

  // Filters
  const [courseSearch, setCourseSearch] = useState('');
  const [filterStaffId, setFilterStaffId] = useState('');
  const [filterCourseId, setFilterCourseId] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterExpiringDays, setFilterExpiringDays] = useState('');
  const [page, setPage] = useState(1);
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedCourseForFiles, setSelectedCourseForFiles] = useState(null);
  const [selectedRecordForFiles, setSelectedRecordForFiles] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Course form
  const [showCourseForm, setShowCourseForm] = useState(false);
  const [editingCourseId, setEditingCourseId] = useState(null);
  const [courseForm, setCourseForm] = useState(EMPTY_COURSE_FORM);
  const [courseFieldErrors, setCourseFieldErrors] = useState({});
  const [submittingCourse, setSubmittingCourse] = useState(false);
  const [pendingCourseFiles, setPendingCourseFiles] = useState([]);

  // Record form
  const [showRecordForm, setShowRecordForm] = useState(false);
  const [editingRecordId, setEditingRecordId] = useState(null);
  const [recordForm, setRecordForm] = useState(EMPTY_RECORD_FORM);
  const [recordFieldErrors, setRecordFieldErrors] = useState({});
  const [submittingRecord, setSubmittingRecord] = useState(false);
  const [pendingRecordFiles, setPendingRecordFiles] = useState([]);

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [
        coursesList,
        recordsRes,
        allRecCount,
        schedCount,
        compCount,
        expCount,
        staffRes,
      ] = await Promise.all([
        fetchTrainingCourses({ search: courseSearch }),
        fetchTrainingRecords({
          page,
          limit: 10,
          staffId: filterStaffId,
          courseId: filterCourseId,
          status: filterStatus,
          expiringWithinDays: filterExpiringDays,
        }),
        fetchTrainingRecords({ page: 1, limit: 1 }),
        fetchTrainingRecords({ page: 1, limit: 1, status: 'SCHEDULED' }),
        fetchTrainingRecords({ page: 1, limit: 1, status: 'COMPLETED' }),
        fetchTrainingRecords({ page: 1, limit: 1, status: 'EXPIRED' }),
        canViewStaff ? fetchStaffList({ page: 1, limit: 50 }) : Promise.resolve(null),
      ]);

      setCourses(coursesList || []);
      setRecords(recordsRes.items || []);
      setPagination(recordsRes.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
      setStats({
        totalRecords: allRecCount.pagination?.total ?? 0,
        scheduled: schedCount.pagination?.total ?? 0,
        completed: compCount.pagination?.total ?? 0,
        expired: expCount.pagination?.total ?? 0,
      });
      if (staffRes?.items) {
        setStaffOptions(staffRes.items);
      }
    } catch (err) {
      setError(err.message || 'Unable to load training data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, [page, filterStaffId, filterCourseId, filterStatus, filterExpiringDays]);

  const handleCourseSearchSubmit = (e) => {
    e.preventDefault();
    loadAll();
  };

  const openAddCourse = () => {
    setEditingCourseId(null);
    setCourseForm(EMPTY_COURSE_FORM);
    setCourseFieldErrors({});
    setPendingCourseFiles([]);
    setSelectedCourseForFiles(null);
    setShowCourseForm(true);
  };

  const closeCourseForm = () => {
    setShowCourseForm(false);
    setEditingCourseId(null);
    setPendingCourseFiles([]);
    setSelectedCourseForFiles(null);
  };

  const openEditCourse = (c) => {
    setEditingCourseId(c.id);
    setCourseForm({
      code: c.code || '',
      title: c.title || '',
      category: c.category || '',
      isMandatory: Boolean(c.isMandatory),
      validityMonths: c.validityMonths ? String(c.validityMonths) : '',
      isActive: Boolean(c.isActive),
    });
    setCourseFieldErrors({});
    setPendingCourseFiles([]);
    setSelectedCourseForFiles(c);
    setShowCourseForm(true);
  };

  const handleCourseSubmit = async (e) => {
    e.preventDefault();
    if (submittingCourse || isDemoMode) return;
    const errs = {};
    if (!editingCourseId && !COURSE_CODE_REGEX.test(courseForm.code.trim().toUpperCase())) {
      errs.code = 'Course code must be 3–32 characters (letters, numbers, hyphens).';
    }
    if (!courseForm.title.trim() || courseForm.title.trim().length < 2) {
      errs.title = 'Course title must be at least 2 characters.';
    }
    if (courseForm.validityMonths !== '') {
      const m = Number(courseForm.validityMonths);
      if (!Number.isInteger(m) || m < 1 || m > 120) {
        errs.validityMonths = 'Validity months must be between 1 and 120.';
      }
    }
    if (Object.keys(errs).length > 0) {
      setCourseFieldErrors(errs);
      setError('Please fix the highlighted fields in the course form.');
      return;
    }

    setSubmittingCourse(true);
    setError('');
    setSuccessMsg('');
    try {
      const basePayload = {
        title: courseForm.title.trim(),
        category: courseForm.category.trim() || null,
        isMandatory: Boolean(courseForm.isMandatory),
        validityMonths: courseForm.validityMonths ? Number(courseForm.validityMonths) : null,
        isActive: Boolean(courseForm.isActive),
      };
      const saved = editingCourseId
        ? await updateTrainingCourse(editingCourseId, basePayload)
        : await createTrainingCourse({
            code: courseForm.code.trim().toUpperCase(),
            ...basePayload,
          });
      const upload = await uploadPendingFiles({
        files: pendingCourseFiles,
        entityType: 'TRAINING_COURSE',
        entityId: saved?.id || editingCourseId,
        category: 'GENERAL',
      });
      setSuccessMsg(editingCourseId ? 'Training course updated.' : 'Training course created.');
      if (!upload.ok) {
        setError(`Course saved, but the file could not be uploaded: ${upload.error}`);
      }
      closeCourseForm();
      await loadAll();
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setCourseFieldErrors(mapped);
      setError(err.message || 'Unable to save training course.');
    } finally {
      setSubmittingCourse(false);
    }
  };

  const openAddRecord = () => {
    setEditingRecordId(null);
    setRecordForm(EMPTY_RECORD_FORM);
    setRecordFieldErrors({});
    setPendingRecordFiles([]);
    setSelectedRecordForFiles(null);
    setShowRecordForm(true);
  };

  const closeRecordForm = () => {
    setShowRecordForm(false);
    setEditingRecordId(null);
    setPendingRecordFiles([]);
    setSelectedRecordForFiles(null);
  };

  const openEditRecord = (r) => {
    setEditingRecordId(r.id);
    const status = r.status || 'SCHEDULED';
    // The completed date field is locked for SCHEDULED/CANCELLED, so a leftover value could never be cleared.
    const completedLocked = status === 'SCHEDULED' || status === 'CANCELLED';
    setRecordForm({
      staffId: r.staffId || '',
      courseId: r.courseId || '',
      status,
      scheduledDate: r.scheduledDate ? String(r.scheduledDate).slice(0, 10) : '',
      completedDate: !completedLocked && r.completedDate ? String(r.completedDate).slice(0, 10) : '',
      expiryDate: r.expiryDate ? String(r.expiryDate).slice(0, 10) : '',
      provider: r.provider || '',
      certificateRef: r.certificateRef || '',
      notes: r.notes || '',
    });
    setRecordFieldErrors({});
    setPendingRecordFiles([]);
    setSelectedRecordForFiles(r);
    setShowRecordForm(true);
  };

  const handleRecordSubmit = async (e) => {
    e.preventDefault();
    if (submittingRecord || isDemoMode) return;
    const errs = {};
    if (!editingRecordId && !recordForm.staffId) errs.staffId = 'Staff profile is required.';
    if (!editingRecordId && !recordForm.courseId) errs.courseId = 'Training course is required.';

    if (recordForm.status === 'SCHEDULED') {
      if (!recordForm.scheduledDate) errs.scheduledDate = 'Scheduled date is required.';
      if (recordForm.completedDate) errs.completedDate = 'Scheduled records cannot have a completed date.';
    } else if (recordForm.status === 'COMPLETED') {
      if (!recordForm.completedDate) errs.completedDate = 'Completed date is required.';
      if (recordForm.expiryDate && recordForm.completedDate && recordForm.expiryDate < recordForm.completedDate) {
        errs.expiryDate = 'Expiry date must be on or after completed date.';
      }
    } else if (recordForm.status === 'EXPIRED') {
      if (!recordForm.completedDate) errs.completedDate = 'Completed date is required for expired records.';
      if (!recordForm.expiryDate) errs.expiryDate = 'Expiry date is required for expired records.';
    } else if (recordForm.status === 'CANCELLED' && recordForm.completedDate) {
      errs.completedDate = 'Cancelled records cannot have a completed date.';
    }

    if (Object.keys(errs).length > 0) {
      setRecordFieldErrors(errs);
      setError('Please fix the highlighted fields in the training record form.');
      return;
    }

    setSubmittingRecord(true);
    setError('');
    setSuccessMsg('');
    try {
      const commonPayload = {
        status: recordForm.status,
        scheduledDate: recordForm.scheduledDate || null,
        completedDate: recordForm.completedDate || null,
        expiryDate: recordForm.expiryDate || null,
        provider: recordForm.provider.trim() || null,
        certificateRef: recordForm.certificateRef.trim() || null,
        notes: recordForm.notes.trim() || null,
      };
      const saved = editingRecordId
        ? await updateTrainingRecord(editingRecordId, commonPayload)
        : await createTrainingRecord({
            staffId: recordForm.staffId,
            courseId: recordForm.courseId,
            ...commonPayload,
          });
      const upload = await uploadPendingFiles({
        files: pendingRecordFiles,
        entityType: 'TRAINING_RECORD',
        entityId: saved?.id || editingRecordId,
        category: 'CERTIFICATE',
      });
      setSuccessMsg(editingRecordId ? 'Training record updated.' : 'Training record created.');
      if (!upload.ok) {
        setError(`Record saved, but the certificate could not be uploaded: ${upload.error}`);
      }
      closeRecordForm();
      await loadAll();
    } catch (err) {
      const mapped = extractFieldErrors(err);
      if (Object.keys(mapped).length > 0) setRecordFieldErrors(mapped);
      setError(err.message || 'Unable to save training record.');
    } finally {
      setSubmittingRecord(false);
    }
  };

  const activeCoursesCount = courses.filter((c) => c.isActive).length;
  const mandatoryCoursesCount = courses.filter((c) => c.isMandatory).length;

  const courseColumns = [
    {
      key: 'code',
      header: 'Code',
      render: (row) => <span className="font-mono text-xs font-semibold text-navy-900">{row.code}</span>,
    },
    {
      key: 'title',
      header: 'Course Title',
      render: (row) => (
        <div>
          <p className="font-medium text-navy-900">{row.title}</p>
          <p className="text-xs text-slate-500">{row.category || 'General'}</p>
        </div>
      ),
    },
    {
      key: 'isMandatory',
      header: 'Type',
      render: (row) => (
        <Badge variant={row.isMandatory ? 'warning' : 'neutral'}>
          {row.isMandatory ? 'Mandatory' : 'Optional'}
        </Badge>
      ),
    },
    {
      key: 'validityMonths',
      header: 'Validity',
      render: (row) => (row.validityMonths ? `${row.validityMonths} months` : 'No expiry'),
    },
    {
      key: 'isActive',
      header: 'Status',
      render: (row) => (
        <Badge variant={row.isActive ? 'teal' : 'neutral'}>
          {row.isActive ? 'Active' : 'Inactive'}
        </Badge>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setSelectedCourseForFiles(row)}>
            <span>Files</span>
          </Button>
          {canManage && !isDemoMode ? (
            <>
              <Button variant="outline" size="sm" onClick={() => openEditCourse(row)}>
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit</span>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-red-600 hover:bg-red-50 hover:text-red-700"
                onClick={() =>
                  setDeleteDialog({
                    title: 'Delete Training Course',
                    description: `Delete training course "${row.title}"? Courses with linked training records cannot be deleted.`,
                    onConfirm: async () => {
                      setDeleting(true);
                      setError('');
                      try {
                        await deleteTrainingCourse(row.id);
                        setDeleteDialog(null);
                        setSuccessMsg('Training course deleted.');
                        setSelectedCourseForFiles((cur) => (cur?.id === row.id ? null : cur));
                        await loadAll();
                      } catch (err) {
                        setDeleteDialog(null);
                        setError(err.message || 'Unable to delete course.');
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

  const recordColumns = [
    {
      key: 'staff',
      header: 'Staff Member',
      render: (row) =>
        row.staff ? (
          <div>
            <p className="font-medium text-navy-900">
              {row.staff.firstName} {row.staff.lastName}
            </p>
            <p className="font-mono text-xs text-slate-500">{row.staff.employeeCode}</p>
          </div>
        ) : (
          '--'
        ),
    },
    {
      key: 'course',
      header: 'Course',
      render: (row) =>
        row.course ? (
          <div>
            <p className="text-sm font-medium text-navy-900">{row.course.title}</p>
            <p className="font-mono text-xs text-slate-500">{row.course.code}</p>
          </div>
        ) : (
          '--'
        ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <Badge variant={getRecordStatusVariant(row.status)}>{row.status}</Badge>
      ),
    },
    {
      key: 'scheduledDate',
      header: 'Scheduled',
      render: (row) => formatDate(row.scheduledDate),
    },
    {
      key: 'completedDate',
      header: 'Completed',
      render: (row) => formatDate(row.completedDate),
    },
    {
      key: 'expiryDate',
      header: 'Expiry',
      render: (row) => formatDate(row.expiryDate),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (row) => (
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setSelectedRecordForFiles(row)}>
            <span>Certificates</span>
          </Button>
          {canManage && !isDemoMode ? (
            <>
              <Button variant="outline" size="sm" onClick={() => openEditRecord(row)}>
                <Edit3 className="h-3.5 w-3.5" />
                <span>Update</span>
              </Button>
              {['SCHEDULED', 'CANCELLED'].includes(row.status) && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-red-600 hover:bg-red-50 hover:text-red-700"
                  onClick={() =>
                    setDeleteDialog({
                      title: 'Delete Training Record',
                      description: 'Delete this scheduled or cancelled training record?',
                      onConfirm: async () => {
                        setDeleting(true);
                        setError('');
                        try {
                          await deleteTrainingRecord(row.id);
                          setDeleteDialog(null);
                          setSuccessMsg('Training record deleted.');
                          setSelectedRecordForFiles((cur) => (cur?.id === row.id ? null : cur));
                          await loadAll();
                        } catch (err) {
                          setDeleteDialog(null);
                          setError(err.message || 'Unable to delete training record.');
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
              )}
            </>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Training & Development"
        description="Manage training courses, mandatory certifications, and staff completion records."
        badge={<Badge variant="teal">{activeCoursesCount} Active Courses</Badge>}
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

      {/* Training Overview KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Training Courses</CardTitle>
            <BookOpen className="h-4 w-4 text-navy-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-navy-900">{loading ? '...' : courses.length}</p>
            <p className="text-xs text-slate-500">
              {activeCoursesCount} active • {mandatoryCoursesCount} mandatory
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Scheduled</CardTitle>
            <Clock className="h-4 w-4 text-amber-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-amber-700">{loading ? '...' : stats.scheduled}</p>
            <p className="text-xs text-slate-500">Upcoming sessions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Completed</CardTitle>
            <GraduationCap className="h-4 w-4 text-teal-700" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-teal-700">{loading ? '...' : stats.completed}</p>
            <p className="text-xs text-slate-500">Verified completions</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-semibold">Expired</CardTitle>
            <AlertCircle className="h-4 w-4 text-red-600" aria-hidden="true" />
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-red-700">{loading ? '...' : stats.expired}</p>
            <p className="text-xs text-slate-500">Out of {stats.totalRecords} total records</p>
          </CardContent>
        </Card>
      </section>

      {/* Training Courses */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Training Courses</CardTitle>
            <CardDescription>Configure course catalog, validity periods, and mandatory flags.</CardDescription>
          </div>
          {canManage && !isDemoMode && (
            <Button size="sm" onClick={openAddCourse}>
              <Plus className="h-4 w-4" />
              <span>Add Course</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handleCourseSearchSubmit} className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
              <Input
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Search course code, title, or category..."
                className="pl-9"
              />
            </div>
            <Button type="submit" variant="outline">
              Filter Courses
            </Button>
          </form>

          <Drawer
            open={showCourseForm || Boolean(selectedCourseForFiles)}
            onClose={closeCourseForm}
            busy={submittingCourse}
            title={showCourseForm ? (editingCourseId ? 'Edit Training Course' : 'Create Training Course') : `Course Documents: ${selectedCourseForFiles?.title || ''}`}
          >
            <div className="space-y-6">
              {showCourseForm && (
                <form
                  onSubmit={handleCourseSubmit}
                  className="space-y-4"
                >
                  {error && (
                    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField id="courseCode" label="Course Code" required error={courseFieldErrors.code}>
                      <Input
                        id="courseCode"
                        value={courseForm.code}
                        onChange={(e) => setCourseForm((p) => ({ ...p, code: e.target.value }))}
                        disabled={Boolean(editingCourseId) || submittingCourse}
                        placeholder="TRN-001"
                      />
                    </FormField>
                    <FormField id="courseTitle" label="Title" required error={courseFieldErrors.title}>
                      <Input
                        id="courseTitle"
                        value={courseForm.title}
                        onChange={(e) => setCourseForm((p) => ({ ...p, title: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="courseCat" label="Category" error={courseFieldErrors.category}>
                      <Input
                        id="courseCat"
                        value={courseForm.category}
                        onChange={(e) => setCourseForm((p) => ({ ...p, category: e.target.value }))}
                        placeholder="Mandatory / Clinical"
                      />
                    </FormField>
                    <FormField
                      id="courseValidity"
                      label="Validity (Months)"
                      error={courseFieldErrors.validityMonths}
                    >
                      <Input
                        id="courseValidity"
                        type="number"
                        min="1"
                        max="120"
                        value={courseForm.validityMonths}
                        onChange={(e) =>
                          setCourseForm((p) => ({ ...p, validityMonths: e.target.value }))
                        }
                      />
                    </FormField>
                    <div className="flex items-center gap-4 pt-6">
                      <label className="flex items-center gap-2 text-sm text-navy-900">
                        <input
                          type="checkbox"
                          checked={courseForm.isMandatory}
                          onChange={(e) =>
                            setCourseForm((p) => ({ ...p, isMandatory: e.target.checked }))
                          }
                        />
                        Mandatory
                      </label>
                      <label className="flex items-center gap-2 text-sm text-navy-900">
                        <input
                          type="checkbox"
                          checked={courseForm.isActive}
                          onChange={(e) =>
                            setCourseForm((p) => ({ ...p, isActive: e.target.checked }))
                          }
                        />
                        Active
                      </label>
                    </div>
                  </div>
                  <PendingFilePicker
                    id="course-pending-files"
                    label={editingCourseId ? 'Add more course documents' : 'Course documents'}
                    multiple
                    files={pendingCourseFiles}
                    onChange={setPendingCourseFiles}
                    disabled={submittingCourse}
                    helperText="Optional. Uploaded when you save. JPG, PNG, WEBP, PDF, or DOCX."
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={closeCourseForm}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={submittingCourse}>
                      {submittingCourse ? 'Saving...' : editingCourseId ? 'Save Course' : 'Create Course'}
                    </Button>
                  </div>
                </form>
              )}
              {selectedCourseForFiles && (
                <AttachmentsPanel
                  key={selectedCourseForFiles.id}
                  entityId={selectedCourseForFiles.id}
                  entityType="TRAINING_COURSE"
                  title={editingCourseId ? 'Existing course documents' : `Course Documents: ${selectedCourseForFiles.title}`}
                  canEdit={canManage && !isDemoMode}
                />
              )}
            </div>
          </Drawer>

          {loading ? (
            <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
          ) : courses.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
              No training courses found.
            </div>
          ) : (
            <ResponsiveTable columns={courseColumns} data={courses} />
          )}
        </CardContent>
      </Card>

      {/* Staff Training Records */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0">
          <div>
            <CardTitle>Staff Training Records</CardTitle>
            <CardDescription>Assign courses, track completion dates, and monitor expiry.</CardDescription>
          </div>
          {canManage && !isDemoMode && (
            <Button size="sm" onClick={openAddRecord}>
              <Plus className="h-4 w-4" />
              <span>Assign Training</span>
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Select
              value={filterStaffId}
              onChange={(e) => {
                setFilterStaffId(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by staff"
            >
              <option value="">All Staff Members</option>
              {staffOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.firstName} {s.lastName} ({s.employeeCode})
                </option>
              ))}
            </Select>
            <Select
              value={filterCourseId}
              onChange={(e) => {
                setFilterCourseId(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by course"
            >
              <option value="">All Courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.code})
                </option>
              ))}
            </Select>
            <Select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by training status"
            >
              <option value="">All Statuses</option>
              <option value="SCHEDULED">SCHEDULED</option>
              <option value="COMPLETED">COMPLETED</option>
              <option value="EXPIRED">EXPIRED</option>
              <option value="CANCELLED">CANCELLED</option>
            </Select>
            <Select
              value={filterExpiringDays}
              onChange={(e) => {
                setFilterExpiringDays(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by expiring window"
            >
              <option value="">Any Expiry Date</option>
              <option value="30">Expiring within 30 days</option>
              <option value="60">Expiring within 60 days</option>
              <option value="90">Expiring within 90 days</option>
            </Select>
          </div>

          <Drawer
            open={showRecordForm || Boolean(selectedRecordForFiles)}
            onClose={closeRecordForm}
            busy={submittingRecord}
            title={showRecordForm ? (editingRecordId ? 'Update Training Record' : 'Assign Staff Training') : `Training Certificates: ${selectedRecordForFiles?.staff?.firstName || ''} ${selectedRecordForFiles?.staff?.lastName || ''} (${selectedRecordForFiles?.course?.code || ''})`}
          >
            <div className="space-y-6">
              {showRecordForm && (
                <form
                  onSubmit={handleRecordSubmit}
                  className="space-y-4"
                >
                  {error && (
                    <div role="alert" className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                      <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                      <span>{error}</span>
                    </div>
                  )}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField id="recStaff" label="Staff Member" required error={recordFieldErrors.staffId}>
                      <Select
                        id="recStaff"
                        value={recordForm.staffId}
                        onChange={(e) => setRecordForm((p) => ({ ...p, staffId: e.target.value }))}
                        disabled={Boolean(editingRecordId)}
                      >
                        <option value="">Select staff member...</option>
                        {staffOptions.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.firstName} {s.lastName} ({s.employeeCode})
                          </option>
                        ))}
                      </Select>
                    </FormField>
                    <FormField id="recCourse" label="Course" required error={recordFieldErrors.courseId}>
                      <Select
                        id="recCourse"
                        value={recordForm.courseId}
                        onChange={(e) => setRecordForm((p) => ({ ...p, courseId: e.target.value }))}
                        disabled={Boolean(editingRecordId)}
                      >
                        <option value="">Select active course...</option>
                        {courses
                          .filter((c) => c.isActive || c.id === recordForm.courseId)
                          .map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.title} ({c.code})
                            </option>
                          ))}
                      </Select>
                    </FormField>
                    <FormField id="recStatus" label="Status" required error={recordFieldErrors.status}>
                      <Select
                        id="recStatus"
                        value={recordForm.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value;
                          setRecordForm((p) => ({
                            ...p,
                            status: nextStatus,
                            ...(nextStatus === 'SCHEDULED' || nextStatus === 'CANCELLED'
                              ? { completedDate: '' }
                              : {}),
                          }));
                        }}
                      >
                        <option value="SCHEDULED">SCHEDULED</option>
                        <option value="COMPLETED">COMPLETED</option>
                        <option value="EXPIRED">EXPIRED</option>
                        <option value="CANCELLED">CANCELLED</option>
                      </Select>
                    </FormField>
                    <FormField
                      id="recScheduled"
                      label="Scheduled Date"
                      required={recordForm.status === 'SCHEDULED'}
                      error={recordFieldErrors.scheduledDate}
                    >
                      <Input
                        id="recScheduled"
                        type="date"
                        value={recordForm.scheduledDate}
                        onChange={(e) =>
                          setRecordForm((p) => ({ ...p, scheduledDate: e.target.value }))
                        }
                      />
                    </FormField>
                    <FormField
                      id="recCompleted"
                      label="Completed Date"
                      required={recordForm.status === 'COMPLETED' || recordForm.status === 'EXPIRED'}
                      error={recordFieldErrors.completedDate}
                    >
                      <Input
                        id="recCompleted"
                        type="date"
                        value={recordForm.completedDate}
                        disabled={recordForm.status === 'SCHEDULED' || recordForm.status === 'CANCELLED'}
                        onChange={(e) =>
                          setRecordForm((p) => ({ ...p, completedDate: e.target.value }))
                        }
                      />
                    </FormField>
                    <FormField
                      id="recExpiry"
                      label="Expiry Date"
                      required={recordForm.status === 'EXPIRED'}
                      error={recordFieldErrors.expiryDate}
                    >
                      <Input
                        id="recExpiry"
                        type="date"
                        value={recordForm.expiryDate}
                        onChange={(e) => setRecordForm((p) => ({ ...p, expiryDate: e.target.value }))}
                      />
                    </FormField>
                    <FormField id="recProvider" label="Provider" error={recordFieldErrors.provider}>
                      <Input
                        id="recProvider"
                        value={recordForm.provider}
                        onChange={(e) => setRecordForm((p) => ({ ...p, provider: e.target.value }))}
                      />
                    </FormField>
                    <FormField
                      id="recCert"
                      label="Certificate Ref"
                      error={recordFieldErrors.certificateRef}
                    >
                      <Input
                        id="recCert"
                        value={recordForm.certificateRef}
                        onChange={(e) =>
                          setRecordForm((p) => ({ ...p, certificateRef: e.target.value }))
                        }
                      />
                    </FormField>
                  </div>
                  <FormField id="recNotes" label="Notes" error={recordFieldErrors.notes}>
                    <Textarea
                      id="recNotes"
                      rows={2}
                      value={recordForm.notes}
                      onChange={(e) => setRecordForm((p) => ({ ...p, notes: e.target.value }))}
                    />
                  </FormField>
                  <PendingFilePicker
                    id="record-pending-files"
                    label={editingRecordId ? 'Add more certificates' : 'Certificates'}
                    multiple
                    files={pendingRecordFiles}
                    onChange={setPendingRecordFiles}
                    disabled={submittingRecord}
                    helperText="Optional. Uploaded when you save. JPG, PNG, WEBP, PDF, or DOCX."
                  />
                  <div className="flex justify-end gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={closeRecordForm}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={submittingRecord}>
                      {submittingRecord
                        ? 'Saving...'
                        : editingRecordId
                          ? 'Save Record'
                          : 'Create Record'}
                    </Button>
                  </div>
                </form>
              )}
              {selectedRecordForFiles && (
                <AttachmentsPanel
                  key={selectedRecordForFiles.id}
                  entityId={selectedRecordForFiles.id}
                  entityType="TRAINING_RECORD"
                  title={editingRecordId ? 'Existing certificates' : 'Certificates'}
                  defaultCategory="CERTIFICATE"
                  categories={[
                    { value: 'CERTIFICATE', label: 'Certificate' },
                    { value: 'GENERAL', label: 'General' },
                  ]}
                  canEdit={canManage && !isDemoMode}
                />
              )}
            </div>
          </Drawer>

          {loading ? (
            <div className="h-24 animate-pulse rounded-lg bg-slate-100" />
          ) : records.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50/70 p-6 text-center text-sm text-slate-600">
              No training records match your current filters.
            </div>
          ) : (
            <ResponsiveTable columns={recordColumns} data={records} />
          )}

          {pagination.totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
              <p className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </p>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page <= 1 || loading}
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Previous</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                  disabled={pagination.page >= pagination.totalPages || loading}
                >
                  <span>Next</span>
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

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

