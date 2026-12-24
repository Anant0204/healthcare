import { AppError } from '../utils/AppError.js';
import { NUTRITION_LOG_WHERE } from '../utils/nutritionLogs.js';
import {
  assertAssignedServiceUserAccess,
  getAssignedServiceUserFilter,
} from '../utils/assignmentAccess.js';

const MAX_EXPORT_ROWS = 2000;

export const REPORT_DEFINITIONS = [
  // A. Staff & HR
  {
    key: 'staff-directory',
    category: 'STAFF_HR',
    categoryLabel: 'Staff & HR Reports',
    title: 'Staff Directory Report',
    description: 'Complete directory of staff profiles, job titles, departments, and employment status.',
    requiredPermissions: ['staff_records:view'],
    supportedFilters: ['search', 'status', 'category', 'dateFrom', 'dateTo'],
    statusOptions: ['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'],
  },
  {
    key: 'staff-status',
    category: 'STAFF_HR',
    categoryLabel: 'Staff & HR Reports',
    title: 'Active and Inactive Staff Report',
    description: 'Workforce breakdown comparing active employees against on-leave, suspended, and terminated staff.',
    requiredPermissions: ['staff_records:view'],
    supportedFilters: ['search', 'status', 'category'],
    statusOptions: ['ACTIVE', 'ON_LEAVE', 'SUSPENDED', 'TERMINATED'],
  },
  {
    key: 'staff-compliance',
    category: 'STAFF_HR',
    categoryLabel: 'Staff & HR Reports',
    title: 'Staff Compliance Report',
    description: 'Staff compliance documents (DBS, NMC, Right to Work) with expiry dates and validity status.',
    requiredPermissions: ['staff_records:view'],
    supportedFilters: ['search', 'status', 'staffId', 'dateFrom', 'dateTo'],
    statusOptions: ['VALID', 'EXPIRING_SOON', 'EXPIRED', 'ARCHIVED'],
  },
  {
    key: 'staff-training',
    category: 'STAFF_HR',
    categoryLabel: 'Staff & HR Reports',
    title: 'Staff Training Report',
    description: 'Staff training completions, scheduled sessions, and mandatory course tracking.',
    requiredPermissions: ['training:view'],
    supportedFilters: ['search', 'status', 'staffId', 'dateFrom', 'dateTo'],
    statusOptions: ['SCHEDULED', 'COMPLETED', 'EXPIRED', 'CANCELLED'],
  },
  {
    key: 'training-expiry',
    category: 'STAFF_HR',
    categoryLabel: 'Staff & HR Reports',
    title: 'Training Expiry Report',
    description: 'Training records with recorded expiry dates, highlighting expired and upcoming renewals.',
    requiredPermissions: ['training:view'],
    supportedFilters: ['search', 'status', 'staffId', 'dateFrom', 'dateTo'],
    statusOptions: ['COMPLETED', 'EXPIRED'],
  },
  {
    key: 'recruitment-pipeline',
    category: 'STAFF_HR',
    categoryLabel: 'Staff & HR Reports',
    title: 'Recruitment Pipeline Report',
    description: 'Job vacancies and applicant progression across screening, interview, offer, and hire stages.',
    requiredPermissions: ['recruitment:view'],
    supportedFilters: ['search', 'status', 'dateFrom', 'dateTo'],
    statusOptions: ['DRAFT', 'OPEN', 'ON_HOLD', 'CLOSED'],
  },

  // B. Service Users
  {
    key: 'service-user-summary',
    category: 'SERVICE_USERS',
    categoryLabel: 'Service User Reports',
    title: 'Service User Summary Report',
    description: 'Authorized service user directory with reference codes, locations, and current status.',
    requiredPermissions: ['service_users:view'],
    hiddenForRoles: ['CARE_WORKER'],
    supportedFilters: ['search', 'status', 'dateFrom', 'dateTo'],
    statusOptions: ['ACTIVE', 'INACTIVE', 'ARCHIVED'],
  },
  {
    key: 'service-user-status',
    category: 'SERVICE_USERS',
    categoryLabel: 'Service User Reports',
    title: 'Service User Status Report',
    description: 'Status distribution across active, inactive, and archived service users.',
    requiredPermissions: ['service_users:view'],
    hiddenForRoles: ['CARE_WORKER'],
    supportedFilters: ['search', 'status'],
    statusOptions: ['ACTIVE', 'INACTIVE', 'ARCHIVED'],
  },
  {
    key: 'service-user-records',
    category: 'SERVICE_USERS',
    categoryLabel: 'Service User Reports',
    title: 'Service User Records Report',
    description: 'Cross-module activity counts (care plans, risk assessments, daily notes, medications) per service user.',
    requiredPermissions: ['service_users:view'],
    hiddenForRoles: ['CARE_WORKER'],
    supportedFilters: ['search', 'status', 'serviceUserId'],
    statusOptions: ['ACTIVE', 'INACTIVE', 'ARCHIVED'],
  },

  // C. Care Management
  {
    key: 'care-plan-status',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Care Plan Status Report',
    description: 'Care plans by domain, lead owner, current version, and review schedule.',
    requiredPermissions: ['care_plans:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: ['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED'],
  },
  {
    key: 'care-plan-reviews',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Care Plan Review Report',
    description: 'Recorded care plan reviews, outcomes, reviewers, and resulting plan versions.',
    requiredPermissions: ['care_plans:view'],
    supportedFilters: ['search', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: [],
  },
  {
    key: 'risk-assessments',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Risk Assessment Report',
    description: 'Clinical and environmental risk assessments with risk levels, controls, and review dates.',
    requiredPermissions: ['risk_assessments:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'category', 'dateFrom', 'dateTo'],
    statusOptions: ['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED'],
  },
  {
    key: 'overdue-risk-assessments',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Overdue Risk Assessment Report',
    description: 'Active and under-review risk assessments whose next review date is past due.',
    requiredPermissions: ['risk_assessments:view'],
    supportedFilters: ['search', 'serviceUserId', 'category'],
    statusOptions: ['ACTIVE', 'UNDER_REVIEW'],
  },
  {
    key: 'daily-care-notes',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Daily Care Notes Report',
    description: 'Shift-by-shift care delivery logs, concerns, escalations, and amendment flags.',
    requiredPermissions: ['daily_care_notes:view'],
    supportedFilters: ['search', 'serviceUserId', 'category', 'dateFrom', 'dateTo'],
    statusOptions: [],
  },
  {
    key: 'food',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Food Report',
    description: 'Meals, amounts eaten, and nutrition notes by service user.',
    requiredPermissions: ['daily_care_notes:view'],
    supportedFilters: ['search', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: [],
  },
  {
    key: 'weight',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Weight Report',
    description: 'Recorded weight and BMI by service user.',
    requiredPermissions: ['daily_care_notes:view'],
    supportedFilters: ['search', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: [],
  },
  {
    key: 'incidents',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Incident Report',
    description: 'All incidents and accidents with severity, debrief, and manager sign-off.',
    requiredPermissions: ['daily_care_notes:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: ['OPEN', 'UNDER_REVIEW', 'FOLLOW_UP_REQUIRED', 'CLOSED'],
  },
  {
    key: 'safeguarding',
    category: 'CARE_MANAGEMENT',
    categoryLabel: 'Care Management Reports',
    title: 'Safeguarding Report',
    description: 'Safeguarding concerns with referral reference, debrief, and manager sign-off.',
    requiredPermissions: ['daily_care_notes:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: ['OPEN', 'UNDER_REVIEW', 'FOLLOW_UP_REQUIRED', 'CLOSED'],
  },

  // D. Medication (MAR)
  {
    key: 'medication-administration',
    category: 'MEDICATION',
    categoryLabel: 'Medication Reports',
    title: 'Medication Administration Report',
    description: 'MAR administration entries separated by Scheduled vs PRN regimens with effective outcomes.',
    requiredPermissions: ['medication_records:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'isPrn', 'dateFrom', 'dateTo'],
    statusOptions: ['ADMINISTERED', 'REFUSED', 'OMITTED', 'SELF_ADMINISTERED', 'UNAVAILABLE', 'OTHER'],
  },
  {
    key: 'mar-history',
    category: 'MEDICATION',
    categoryLabel: 'Medication Reports',
    title: 'MAR History Report',
    description: 'Immutable MAR administration history including snapshot details and correction counts.',
    requiredPermissions: ['medication_records:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'isPrn', 'dateFrom', 'dateTo'],
    statusOptions: ['ADMINISTERED', 'REFUSED', 'OMITTED', 'SELF_ADMINISTERED', 'UNAVAILABLE', 'OTHER'],
  },
  {
    key: 'missed-administration',
    category: 'MEDICATION',
    categoryLabel: 'Medication Reports',
    title: 'Missed Administration Report',
    description: 'Recorded MAR entries with effective outcome OMITTED or UNAVAILABLE (no inferred events).',
    requiredPermissions: ['medication_records:view'],
    supportedFilters: ['search', 'serviceUserId', 'isPrn', 'dateFrom', 'dateTo'],
    statusOptions: ['OMITTED', 'UNAVAILABLE'],
  },
  {
    key: 'medication-exceptions',
    category: 'MEDICATION',
    categoryLabel: 'Medication Reports',
    title: 'Medication Exception Report',
    description: 'Recorded MAR exceptions (REFUSED, OMITTED, UNAVAILABLE, OTHER, or clinical escalation required).',
    requiredPermissions: ['medication_records:view'],
    supportedFilters: ['search', 'serviceUserId', 'isPrn', 'dateFrom', 'dateTo'],
    statusOptions: ['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'],
  },

  // E. Compliance & Governance
  {
    key: 'policy-acknowledgements',
    category: 'COMPLIANCE_GOVERNANCE',
    categoryLabel: 'Compliance & Governance Reports',
    title: 'Policy Acknowledgement Report',
    description: 'Active (non-superseded) staff and user policy acknowledgements with timestamps and methods.',
    requiredPermissions: ['policies:view'],
    supportedFilters: ['search', 'staffId', 'dateFrom', 'dateTo'],
    statusOptions: [],
  },
  {
    key: 'policy-compliance',
    category: 'COMPLIANCE_GOVERNANCE',
    categoryLabel: 'Compliance & Governance Reports',
    title: 'Policy Compliance Report',
    description: 'Policy documents, current versions, review dates, and active acknowledgement counts vs active staff.',
    requiredPermissions: ['policies:view'],
    supportedFilters: ['search', 'status', 'category', 'dateFrom', 'dateTo'],
    statusOptions: ['DRAFT', 'ACTIVE', 'UNDER_REVIEW', 'ARCHIVED'],
  },
  {
    key: 'compliance-records',
    category: 'COMPLIANCE_GOVERNANCE',
    categoryLabel: 'Compliance & Governance Reports',
    title: 'Compliance Records Report',
    description: 'Regulatory compliance obligations across organization, staff, and service user scopes.',
    requiredPermissions: ['compliance:view'],
    supportedFilters: ['search', 'status', 'category', 'staffId', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: ['COMPLIANT', 'DUE_SOON', 'OVERDUE', 'NON_COMPLIANT', 'ARCHIVED'],
  },
  {
    key: 'audit-summary',
    category: 'COMPLIANCE_GOVERNANCE',
    categoryLabel: 'Compliance & Governance Reports',
    title: 'Audit Summary Report',
    description: 'Quality audits with auditor, audit date, status, and linked finding counts.',
    requiredPermissions: ['audits:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'ARCHIVED'],
  },
  {
    key: 'audit-findings',
    category: 'COMPLIANCE_GOVERNANCE',
    categoryLabel: 'Compliance & Governance Reports',
    title: 'Audit Findings Report',
    description: 'Individual audit findings with severity, status, recommendations, and linked action plan counts.',
    requiredPermissions: ['audits:view'],
    supportedFilters: ['search', 'status', 'dateFrom', 'dateTo'],
    statusOptions: ['OPEN', 'IN_PROGRESS', 'RESOLVED'],
  },
  {
    key: 'action-plan-status',
    category: 'COMPLIANCE_GOVERNANCE',
    categoryLabel: 'Compliance & Governance Reports',
    title: 'Action Plan Status Report',
    description: 'Corrective and preventive action plans across Audit, Compliance, Risk, and General sources.',
    requiredPermissions: ['action_plans:view'],
    supportedFilters: ['search', 'status', 'serviceUserId', 'dateFrom', 'dateTo'],
    statusOptions: ['OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'],
  },
  {
    key: 'overdue-action-plans',
    category: 'COMPLIANCE_GOVERNANCE',
    categoryLabel: 'Compliance & Governance Reports',
    title: 'Overdue Action Plans Report',
    description: 'Open and in-progress action plans whose due date is before today.',
    requiredPermissions: ['action_plans:view'],
    supportedFilters: ['search', 'status', 'serviceUserId'],
    statusOptions: ['OPEN', 'IN_PROGRESS'],
  },
];

function getDefinition(reportKey) {
  const def = REPORT_DEFINITIONS.find((r) => r.key === reportKey);
  if (!def) {
    throw new AppError(`Unknown report key: ${reportKey}`, 404, 'REPORT_NOT_FOUND');
  }
  return def;
}

function assertReportPermissions(def, actor) {
  const perms = new Set(actor?.permissions || []);
  const missing = def.requiredPermissions.filter((p) => !perms.has(p));
  if (missing.length > 0 || def.hiddenForRoles?.includes(actor?.role?.name)) {
    throw new AppError('You do not have permission to access this report.', 403, 'FORBIDDEN');
  }
}

function buildDateRange(dateFrom, dateTo) {
  if (!dateFrom && !dateTo) return undefined;
  const range = {};
  if (dateFrom) {
    const d = new Date(dateFrom);
    d.setUTCHours(0, 0, 0, 0);
    range.gte = d;
  }
  if (dateTo) {
    const d = new Date(dateTo);
    d.setUTCHours(23, 59, 59, 999);
    range.lte = d;
  }
  return range;
}

function formatDate(val) {
  if (!val) return '';
  return new Date(val).toISOString().slice(0, 10);
}

function formatDateTime(val) {
  if (!val) return '';
  return new Date(val).toISOString().slice(0, 16).replace('T', ' ');
}

function fullName(person) {
  if (!person) return '';
  return `${person.firstName || ''} ${person.lastName || ''}`.trim();
}

function getEffectiveMar(adm) {
  const latestCorrection =
    Array.isArray(adm.corrections) && adm.corrections.length > 0
      ? adm.corrections[adm.corrections.length - 1]
      : null;
  const corrected = latestCorrection?.correctedValues || {};
  return {
    outcome: corrected.outcome || adm.outcome,
    outcomeReason:
      corrected.outcomeReason !== undefined ? corrected.outcomeReason : adm.outcomeReason,
    correctionCount: adm._count?.corrections ?? (adm.corrections?.length || 0),
  };
}

export function getReportCatalog(actor) {
  const perms = new Set(actor?.permissions || []);
  const reports = REPORT_DEFINITIONS.filter(
    (r) =>
      r.requiredPermissions.every((p) => perms.has(p)) &&
      !r.hiddenForRoles?.includes(actor?.role?.name)
  );
  return { reports };
}

export async function runReport(reportKey, query, actor, prisma, options = {}) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const def = getDefinition(reportKey);
  assertReportPermissions(def, actor);

  const page = options.forExport ? 1 : query.page || 1;
  const limit = options.forExport ? MAX_EXPORT_ROWS : Math.min(query.limit || 20, 100);
  const skip = (page - 1) * limit;
  const dateRange = buildDateRange(query.dateFrom, query.dateTo);
  const now = new Date();
  const todayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));

  let columns = [];
  let summaryCards = [];
  let items = [];
  let total = 0;

  if (reportKey === 'staff-directory' || reportKey === 'staff-status') {
    const where = {
      ...(query.status ? { employmentStatus: query.status } : {}),
      ...(query.category ? { department: { contains: query.category, mode: 'insensitive' } } : {}),
      ...(dateRange ? { startDate: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { employeeCode: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
              { jobTitle: { contains: query.search, mode: 'insensitive' } },
              { department: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.staffProfile.findMany({
        where,
        select: {
          id: true,
          employeeCode: true,
          firstName: true,
          lastName: true,
          email: true,
          jobTitle: true,
          department: true,
          employmentType: true,
          employmentStatus: true,
          startDate: true,
        },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.staffProfile.count({ where }),
      prisma.staffProfile.groupBy({ by: ['employmentStatus'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.employmentStatus, g._count._all]));
    summaryCards = [
      { label: 'Total Matching Staff', value: count },
      { label: 'Active', value: byStatus.ACTIVE || 0 },
      { label: 'On Leave / Suspended', value: (byStatus.ON_LEAVE || 0) + (byStatus.SUSPENDED || 0) },
      { label: 'Terminated', value: byStatus.TERMINATED || 0 },
    ];
    columns = [
      { key: 'employeeCode', label: 'Employee Code' },
      { key: 'name', label: 'Staff Name' },
      { key: 'jobTitle', label: 'Job Title' },
      { key: 'department', label: 'Department' },
      { key: 'employmentType', label: 'Contract Type' },
      { key: 'employmentStatus', label: 'Status' },
      { key: 'startDate', label: 'Start Date' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      employeeCode: r.employeeCode,
      name: fullName(r),
      jobTitle: r.jobTitle,
      department: r.department || '--',
      employmentType: r.employmentType || '--',
      employmentStatus: r.employmentStatus,
      startDate: formatDate(r.startDate),
    }));
  } else if (reportKey === 'staff-compliance') {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.staffId ? { staffId: query.staffId } : {}),
      ...(dateRange ? { expiryDate: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { title: { contains: query.search, mode: 'insensitive' } },
              { documentType: { contains: query.search, mode: 'insensitive' } },
              { referenceNumber: { contains: query.search, mode: 'insensitive' } },
              { staff: { firstName: { contains: query.search, mode: 'insensitive' } } },
              { staff: { lastName: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.staffDocument.findMany({
        where,
        select: {
          id: true,
          documentType: true,
          title: true,
          referenceNumber: true,
          issuedDate: true,
          expiryDate: true,
          status: true,
          staff: { select: { employeeCode: true, firstName: true, lastName: true } },
        },
        orderBy: [{ expiryDate: 'asc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.staffDocument.count({ where }),
      prisma.staffDocument.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Documents', value: count },
      { label: 'Valid', value: byStatus.VALID || 0 },
      { label: 'Expiring Soon', value: byStatus.EXPIRING_SOON || 0 },
      { label: 'Expired', value: byStatus.EXPIRED || 0 },
    ];
    columns = [
      { key: 'employeeCode', label: 'Employee Code' },
      { key: 'staffName', label: 'Staff Member' },
      { key: 'documentType', label: 'Document Type' },
      { key: 'title', label: 'Document Title' },
      { key: 'expiryDate', label: 'Expiry Date' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      employeeCode: r.staff?.employeeCode || '--',
      staffName: fullName(r.staff),
      documentType: r.documentType,
      title: r.title,
      expiryDate: formatDate(r.expiryDate) || 'No Expiry',
      status: r.status,
    }));
  } else if (reportKey === 'staff-training' || reportKey === 'training-expiry') {
    const where = {
      ...(reportKey === 'training-expiry' ? { expiryDate: { not: null } } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.staffId ? { staffId: query.staffId } : {}),
      ...(dateRange
        ? reportKey === 'training-expiry'
          ? { expiryDate: dateRange }
          : { createdAt: dateRange }
        : {}),
      ...(query.search
        ? {
            OR: [
              { certificateRef: { contains: query.search, mode: 'insensitive' } },
              { staff: { firstName: { contains: query.search, mode: 'insensitive' } } },
              { staff: { lastName: { contains: query.search, mode: 'insensitive' } } },
              { course: { title: { contains: query.search, mode: 'insensitive' } } },
              { course: { code: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.trainingRecord.findMany({
        where,
        select: {
          id: true,
          status: true,
          scheduledDate: true,
          completedDate: true,
          expiryDate: true,
          certificateRef: true,
          staff: { select: { employeeCode: true, firstName: true, lastName: true } },
          course: { select: { code: true, title: true, isMandatory: true } },
        },
        orderBy: [{ expiryDate: 'asc' }, { scheduledDate: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.trainingRecord.count({ where }),
      prisma.trainingRecord.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Records', value: count },
      { label: 'Completed', value: byStatus.COMPLETED || 0 },
      { label: 'Scheduled', value: byStatus.SCHEDULED || 0 },
      { label: 'Expired', value: byStatus.EXPIRED || 0 },
    ];
    columns = [
      { key: 'employeeCode', label: 'Employee Code' },
      { key: 'staffName', label: 'Staff Member' },
      { key: 'courseCode', label: 'Course Code' },
      { key: 'courseTitle', label: 'Course Title' },
      { key: 'status', label: 'Status' },
      { key: 'completedDate', label: 'Completed' },
      { key: 'expiryDate', label: 'Expiry Date' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      employeeCode: r.staff?.employeeCode || '--',
      staffName: fullName(r.staff),
      courseCode: r.course?.code || '--',
      courseTitle: r.course?.title || '--',
      status: r.status,
      completedDate: formatDate(r.completedDate) || '--',
      expiryDate: formatDate(r.expiryDate) || '--',
    }));
  } else if (reportKey === 'recruitment-pipeline') {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(dateRange ? { createdAt: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { vacancyCode: { contains: query.search, mode: 'insensitive' } },
              { title: { contains: query.search, mode: 'insensitive' } },
              { department: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped, applicantStageGrouped] = await Promise.all([
      prisma.recruitmentVacancy.findMany({
        where,
        select: {
          id: true,
          vacancyCode: true,
          title: true,
          department: true,
          status: true,
          closingDate: true,
          hiringManager: { select: { firstName: true, lastName: true } },
          _count: { select: { applicants: true } },
        },
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.recruitmentVacancy.count({ where }),
      prisma.recruitmentVacancy.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.recruitmentApplicant.groupBy({
        by: ['stage'],
        where: { vacancy: where },
        _count: { _all: true },
      }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    const totalApplicants = applicantStageGrouped.reduce((acc, g) => acc + g._count._all, 0);
    const hiredCount = applicantStageGrouped.find((g) => g.stage === 'HIRED')?._count._all || 0;
    summaryCards = [
      { label: 'Total Vacancies', value: count },
      { label: 'Open Vacancies', value: byStatus.OPEN || 0 },
      { label: 'Total Applicants', value: totalApplicants },
      { label: 'Hired Applicants', value: hiredCount },
    ];
    columns = [
      { key: 'vacancyCode', label: 'Vacancy Code' },
      { key: 'title', label: 'Role Title' },
      { key: 'department', label: 'Department' },
      { key: 'hiringManager', label: 'Hiring Manager' },
      { key: 'applicantCount', label: 'Applicants' },
      { key: 'closingDate', label: 'Closing Date' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      vacancyCode: r.vacancyCode,
      title: r.title,
      department: r.department || '--',
      hiringManager: fullName(r.hiringManager),
      applicantCount: r._count?.applicants ?? 0,
      closingDate: formatDate(r.closingDate) || '--',
      status: r.status,
    }));
  } else if (
    reportKey === 'service-user-summary' ||
    reportKey === 'service-user-status' ||
    reportKey === 'service-user-records'
  ) {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.serviceUserId ? { id: query.serviceUserId } : {}),
      ...(dateRange ? { createdAt: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { referenceCode: { contains: query.search, mode: 'insensitive' } },
              { firstName: { contains: query.search, mode: 'insensitive' } },
              { lastName: { contains: query.search, mode: 'insensitive' } },
              { city: { contains: query.search, mode: 'insensitive' } },
              { postcode: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.serviceUser.findMany({
        where,
        select: {
          id: true,
          referenceCode: true,
          firstName: true,
          lastName: true,
          dateOfBirth: true,
          city: true,
          postcode: true,
          status: true,
          _count: {
            select: {
              carePlans: true,
              riskAssessments: true,
              dailyCareNotes: true,
              medicationRecords: true,
            },
          },
        },
        orderBy: [{ lastName: 'asc' }, { firstName: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.serviceUser.count({ where }),
      prisma.serviceUser.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Service Users', value: count },
      { label: 'Active', value: byStatus.ACTIVE || 0 },
      { label: 'Inactive', value: byStatus.INACTIVE || 0 },
      { label: 'Archived', value: byStatus.ARCHIVED || 0 },
    ];
    columns =
      reportKey === 'service-user-records'
        ? [
            { key: 'referenceCode', label: 'Reference' },
            { key: 'name', label: 'Service User' },
            { key: 'status', label: 'Status' },
            { key: 'carePlans', label: 'Care Plans' },
            { key: 'riskAssessments', label: 'Risk Assessments' },
            { key: 'dailyCareNotes', label: 'Daily Notes' },
            { key: 'medicationRecords', label: 'Medications' },
          ]
        : [
            { key: 'referenceCode', label: 'Reference' },
            { key: 'name', label: 'Service User' },
            { key: 'dateOfBirth', label: 'Date of Birth' },
            { key: 'location', label: 'Location' },
            { key: 'status', label: 'Status' },
          ];
    items = rows.map((r) => ({
      id: r.id,
      referenceCode: r.referenceCode,
      name: fullName(r),
      dateOfBirth: formatDate(r.dateOfBirth),
      location: `${r.city}, ${r.postcode}`,
      status: r.status,
      carePlans: r._count?.carePlans ?? 0,
      riskAssessments: r._count?.riskAssessments ?? 0,
      dailyCareNotes: r._count?.dailyCareNotes ?? 0,
      medicationRecords: r._count?.medicationRecords ?? 0,
    }));
  } else if (reportKey === 'care-plan-status') {
    const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
    const andClauses = [];
    if (assignedIds !== null) {
      andClauses.push({ serviceUserId: { in: assignedIds } });
      andClauses.push({ status: { in: ['ACTIVE', 'UNDER_REVIEW'] } });
    }
    if (query.status) andClauses.push({ status: query.status });
    if (query.serviceUserId) andClauses.push({ serviceUserId: query.serviceUserId });
    if (dateRange) andClauses.push({ nextReviewDate: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { planReference: { contains: query.search, mode: 'insensitive' } },
          { title: { contains: query.search, mode: 'insensitive' } },
          { domain: { contains: query.search, mode: 'insensitive' } },
          { serviceUser: { firstName: { contains: query.search, mode: 'insensitive' } } },
          { serviceUser: { lastName: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where = andClauses.length ? { AND: andClauses } : {};

    const [rows, count, grouped] = await Promise.all([
      prisma.carePlan.findMany({
        where,
        select: {
          id: true,
          planReference: true,
          title: true,
          domain: true,
          status: true,
          currentVersion: true,
          nextReviewDate: true,
          serviceUser: { select: { referenceCode: true, firstName: true, lastName: true } },
          leadOwner: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ nextReviewDate: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.carePlan.count({ where }),
      prisma.carePlan.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Care Plans', value: count },
      { label: 'Active', value: byStatus.ACTIVE || 0 },
      { label: 'Under Review', value: byStatus.UNDER_REVIEW || 0 },
      { label: 'Draft / Archived', value: (byStatus.DRAFT || 0) + (byStatus.ARCHIVED || 0) },
    ];
    columns = [
      { key: 'planReference', label: 'Plan Ref' },
      { key: 'title', label: 'Title' },
      { key: 'serviceUser', label: 'Service User' },
      { key: 'domain', label: 'Domain' },
      { key: 'leadOwner', label: 'Lead Owner' },
      { key: 'currentVersion', label: 'Version' },
      { key: 'nextReviewDate', label: 'Next Review' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      planReference: r.planReference,
      title: r.title,
      serviceUser: fullName(r.serviceUser),
      domain: r.domain,
      leadOwner: fullName(r.leadOwner),
      currentVersion: `v${r.currentVersion}`,
      nextReviewDate: formatDate(r.nextReviewDate),
      status: r.status,
    }));
  } else if (reportKey === 'care-plan-reviews') {
    const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
    const andClauses = [];
    if (assignedIds !== null) {
      andClauses.push({ carePlan: { serviceUserId: { in: assignedIds }, status: { in: ['ACTIVE', 'UNDER_REVIEW'] } } });
    }
    if (query.serviceUserId) andClauses.push({ carePlan: { serviceUserId: query.serviceUserId } });
    if (dateRange) andClauses.push({ reviewedAt: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { notes: { contains: query.search, mode: 'insensitive' } },
          { carePlan: { planReference: { contains: query.search, mode: 'insensitive' } } },
          { carePlan: { title: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where = andClauses.length ? { AND: andClauses } : {};

    const [rows, count, grouped] = await Promise.all([
      prisma.carePlanReview.findMany({
        where,
        select: {
          id: true,
          reviewedAt: true,
          outcome: true,
          nextReviewDate: true,
          resultingVersion: true,
          reviewedBy: { select: { firstName: true, lastName: true } },
          carePlan: {
            select: {
              planReference: true,
              title: true,
              serviceUser: { select: { firstName: true, lastName: true } },
            },
          },
        },
        orderBy: [{ reviewedAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.carePlanReview.count({ where }),
      prisma.carePlanReview.groupBy({ by: ['outcome'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byOutcome = Object.fromEntries(grouped.map((g) => [g.outcome, g._count._all]));
    summaryCards = [
      { label: 'Total Reviews', value: count },
      { label: 'No Changes', value: byOutcome.NO_CHANGES_REQUIRED || 0 },
      { label: 'Updated', value: byOutcome.UPDATED || 0 },
      { label: 'Escalated', value: byOutcome.ESCALATED_FOR_CLINICAL_REVIEW || 0 },
    ];
    columns = [
      { key: 'planReference', label: 'Plan Ref' },
      { key: 'serviceUser', label: 'Service User' },
      { key: 'reviewedAt', label: 'Reviewed At' },
      { key: 'reviewedBy', label: 'Reviewed By' },
      { key: 'outcome', label: 'Outcome' },
      { key: 'resultingVersion', label: 'Version' },
      { key: 'nextReviewDate', label: 'Next Review' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      planReference: r.carePlan?.planReference || '--',
      serviceUser: fullName(r.carePlan?.serviceUser),
      reviewedAt: formatDate(r.reviewedAt),
      reviewedBy: fullName(r.reviewedBy),
      outcome: r.outcome,
      resultingVersion: `v${r.resultingVersion}`,
      nextReviewDate: formatDate(r.nextReviewDate),
    }));
  } else if (reportKey === 'risk-assessments' || reportKey === 'overdue-risk-assessments') {
    const andClauses = [];
    if (reportKey === 'overdue-risk-assessments') {
      andClauses.push({ status: { in: ['ACTIVE', 'UNDER_REVIEW'] } });
      andClauses.push({ nextReviewDate: { lt: todayStart } });
    }
    if (query.status) andClauses.push({ status: query.status });
    if (query.serviceUserId) andClauses.push({ serviceUserId: query.serviceUserId });
    if (query.category) andClauses.push({ category: { contains: query.category, mode: 'insensitive' } });
    if (dateRange) andClauses.push({ nextReviewDate: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { assessmentRef: { contains: query.search, mode: 'insensitive' } },
          { title: { contains: query.search, mode: 'insensitive' } },
          { category: { contains: query.search, mode: 'insensitive' } },
          { serviceUser: { firstName: { contains: query.search, mode: 'insensitive' } } },
          { serviceUser: { lastName: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where = andClauses.length ? { AND: andClauses } : {};

    const [rows, count, grouped] = await Promise.all([
      prisma.riskAssessment.findMany({
        where,
        select: {
          id: true,
          assessmentRef: true,
          category: true,
          title: true,
          riskLevel: true,
          riskScore: true,
          status: true,
          nextReviewDate: true,
          serviceUser: { select: { firstName: true, lastName: true } },
          responsibleUser: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ nextReviewDate: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.riskAssessment.count({ where }),
      prisma.riskAssessment.groupBy({ by: ['riskLevel'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byLevel = Object.fromEntries(grouped.map((g) => [g.riskLevel, g._count._all]));
    summaryCards = [
      { label: 'Total Assessments', value: count },
      { label: 'Critical / High', value: (byLevel.CRITICAL || 0) + (byLevel.HIGH || 0) },
      {
        label: 'Medium (all)',
        value: (byLevel.MEDIUM_HIGH || 0) + (byLevel.MEDIUM || 0) + (byLevel.LOW_MEDIUM || 0),
      },
      { label: 'Low', value: byLevel.LOW || 0 },
    ];
    columns = [
      { key: 'assessmentRef', label: 'Ref' },
      { key: 'title', label: 'Title' },
      { key: 'serviceUser', label: 'Service User' },
      { key: 'category', label: 'Category' },
      { key: 'riskScore', label: 'Score' },
      { key: 'riskLevel', label: 'Risk Level' },
      { key: 'responsibleUser', label: 'Assessor' },
      { key: 'nextReviewDate', label: 'Next Review' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      assessmentRef: r.assessmentRef,
      title: r.title,
      serviceUser: fullName(r.serviceUser),
      category: r.category,
      riskScore: r.riskScore ?? '--',
      riskLevel: (r.riskLevel || 'UNRATED').replace('_', ' / '),
      responsibleUser: fullName(r.responsibleUser),
      nextReviewDate: formatDate(r.nextReviewDate),
      status: r.status,
    }));
  } else if (reportKey === 'daily-care-notes') {
    const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
    const andClauses = [];
    if (assignedIds !== null) andClauses.push({ serviceUserId: { in: assignedIds } });
    if (query.serviceUserId) andClauses.push({ serviceUserId: query.serviceUserId });
    if (query.category) andClauses.push({ category: { contains: query.category, mode: 'insensitive' } });
    if (dateRange) andClauses.push({ activityAt: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { noteText: { contains: query.search, mode: 'insensitive' } },
          { category: { contains: query.search, mode: 'insensitive' } },
          { serviceUser: { firstName: { contains: query.search, mode: 'insensitive' } } },
          { serviceUser: { lastName: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where = andClauses.length ? { AND: andClauses } : {};

    const [rows, count, concernsCount, escalationsCount, amendedCount] = await Promise.all([
      prisma.dailyCareNote.findMany({
        where,
        select: {
          id: true,
          activityAt: true,
          shiftType: true,
          category: true,
          hasConcern: true,
          escalationRequired: true,
          isAmended: true,
          serviceUser: { select: { firstName: true, lastName: true } },
          recordedBy: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ activityAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.dailyCareNote.count({ where }),
      prisma.dailyCareNote.count({ where: { AND: [...andClauses, { hasConcern: true }] } }),
      prisma.dailyCareNote.count({ where: { AND: [...andClauses, { escalationRequired: true }] } }),
      prisma.dailyCareNote.count({ where: { AND: [...andClauses, { isAmended: true }] } }),
    ]);

    total = count;
    summaryCards = [
      { label: 'Total Care Notes', value: count },
      { label: 'With Concerns', value: concernsCount },
      { label: 'Escalation Required', value: escalationsCount },
      { label: 'Amended Notes', value: amendedCount },
    ];
    columns = [
      { key: 'activityAt', label: 'Activity Time' },
      { key: 'serviceUser', label: 'Service User' },
      { key: 'shiftType', label: 'Shift' },
      { key: 'category', label: 'Category' },
      { key: 'recordedBy', label: 'Recorded By' },
      { key: 'escalation', label: 'Escalation' },
      { key: 'amended', label: 'Amended' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      activityAt: formatDateTime(r.activityAt),
      serviceUser: fullName(r.serviceUser),
      shiftType: r.shiftType,
      category: r.category,
      recordedBy: fullName(r.recordedBy),
      escalation: r.escalationRequired ? 'Yes' : r.hasConcern ? 'Concern' : 'No',
      amended: r.isAmended ? 'Yes' : 'No',
    }));
  } else if (reportKey === 'food' || reportKey === 'weight') {
    const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
    const isFood = reportKey === 'food';
    const andClauses = [NUTRITION_LOG_WHERE[isFood ? 'FOOD' : 'WEIGHT']];
    if (assignedIds !== null) andClauses.push({ serviceUserId: { in: assignedIds } });
    if (query.serviceUserId) andClauses.push({ serviceUserId: query.serviceUserId });
    if (dateRange) andClauses.push({ recordedAt: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { foodItems: { contains: query.search, mode: 'insensitive' } },
          { notes: { contains: query.search, mode: 'insensitive' } },
          { serviceUser: { firstName: { contains: query.search, mode: 'insensitive' } } },
          { serviceUser: { lastName: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where = { AND: andClauses };

    const [rows, count, concernsCount] = await Promise.all([
      prisma.foodNutritionRecord.findMany({
        where,
        select: {
          id: true,
          recordedAt: true,
          mealType: true,
          foodItems: true,
          intakeAmount: true,
          weightKg: true,
          bmi: true,
          dietaryNotes: true,
          notes: true,
          concernFlag: true,
          serviceUser: { select: { firstName: true, lastName: true } },
          recordedBy: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ recordedAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.foodNutritionRecord.count({ where }),
      prisma.foodNutritionRecord.count({ where: { AND: [...andClauses, { concernFlag: true }] } }),
    ]);

    total = count;
    summaryCards = [
      { label: 'Total Entries', value: count },
      { label: 'With Concerns', value: concernsCount },
    ];
    columns = [
      { key: 'recordedAt', label: 'Date / Time' },
      { key: 'serviceUser', label: 'Service User' },
      ...(isFood
        ? [
            { key: 'mealType', label: 'Meal' },
            { key: 'foodItems', label: 'Food' },
            { key: 'intakeAmount', label: 'Amount Eaten' },
            { key: 'dietaryNotes', label: 'Dietary Notes' },
          ]
        : [
            { key: 'weightKg', label: 'Weight (kg)' },
            { key: 'bmi', label: 'BMI' },
          ]),
      { key: 'notes', label: 'Notes' },
      { key: 'concern', label: 'Concern' },
      { key: 'recordedBy', label: 'Recorded By' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      recordedAt: formatDateTime(r.recordedAt),
      serviceUser: fullName(r.serviceUser),
      ...(isFood
        ? {
            mealType: r.mealType || '--',
            foodItems: r.foodItems || '--',
            intakeAmount: r.intakeAmount || '--',
            dietaryNotes: r.dietaryNotes || '--',
          }
        : { weightKg: r.weightKg ?? '--', bmi: r.bmi ?? '--' }),
      notes: r.notes || '--',
      concern: r.concernFlag ? 'Yes' : 'No',
      recordedBy: fullName(r.recordedBy),
    }));
  } else if (reportKey === 'incidents' || reportKey === 'safeguarding') {
    const assignedIds = await getAssignedServiceUserFilter(actor, prisma);
    const isSafeguarding = reportKey === 'safeguarding';
    const andClauses = [];
    if (isSafeguarding) andClauses.push({ category: 'SAFEGUARDING_CONCERN' });
    if (assignedIds !== null) andClauses.push({ serviceUserId: { in: assignedIds } });
    if (query.status) andClauses.push({ status: query.status });
    if (query.serviceUserId) andClauses.push({ serviceUserId: query.serviceUserId });
    if (dateRange) andClauses.push({ occurredAt: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
          { serviceUser: { firstName: { contains: query.search, mode: 'insensitive' } } },
          { serviceUser: { lastName: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where = { AND: andClauses };

    const [rows, count, seriousCount, awaitingCount] = await Promise.all([
      prisma.incidentReport.findMany({
        where,
        select: {
          id: true,
          occurredAt: true,
          category: true,
          severity: true,
          status: true,
          title: true,
          safeguardingReferralRef: true,
          debriefAt: true,
          signedOffAt: true,
          serviceUser: { select: { firstName: true, lastName: true } },
          recordedBy: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ occurredAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.incidentReport.count({ where }),
      prisma.incidentReport.count({
        where: { AND: [...andClauses, { severity: { in: ['HIGH', 'CRITICAL'] } }] },
      }),
      prisma.incidentReport.count({ where: { AND: [...andClauses, { signedOffAt: null }] } }),
    ]);

    total = count;
    summaryCards = [
      { label: isSafeguarding ? 'Total Concerns' : 'Total Incidents', value: count },
      { label: 'High / Critical', value: seriousCount },
      { label: 'Awaiting Sign-Off', value: awaitingCount },
    ];
    columns = [
      { key: 'occurredAt', label: 'Date / Time' },
      { key: 'serviceUser', label: 'Service User' },
      { key: 'title', label: 'Title' },
      isSafeguarding
        ? { key: 'referralRef', label: 'Referral Ref' }
        : { key: 'category', label: 'Category' },
      { key: 'severity', label: 'Severity' },
      { key: 'debrief', label: 'Debrief' },
      { key: 'signedOff', label: 'Signed Off' },
      { key: 'recordedBy', label: 'Reported By' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      occurredAt: formatDateTime(r.occurredAt),
      serviceUser: fullName(r.serviceUser),
      title: r.title,
      ...(isSafeguarding
        ? { referralRef: r.safeguardingReferralRef || '--' }
        : { category: r.category.replaceAll('_', ' ') }),
      severity: r.severity,
      debrief: r.debriefAt ? formatDate(r.debriefAt) : 'Pending',
      signedOff: r.signedOffAt ? formatDate(r.signedOffAt) : 'Pending',
      recordedBy: fullName(r.recordedBy),
      status: r.status,
    }));
  } else if (
    reportKey === 'medication-administration' ||
    reportKey === 'mar-history' ||
    reportKey === 'missed-administration' ||
    reportKey === 'medication-exceptions'
  ) {
    const andClauses = [];
    if (query.serviceUserId) andClauses.push({ serviceUserId: query.serviceUserId });
    if (query.isPrn !== undefined) andClauses.push({ isPrnSnapshot: query.isPrn });
    if (dateRange) andClauses.push({ administeredAt: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { medicationNameSnapshot: { contains: query.search, mode: 'insensitive' } },
          { serviceUser: { firstName: { contains: query.search, mode: 'insensitive' } } },
          { serviceUser: { lastName: { contains: query.search, mode: 'insensitive' } } },
        ],
      });
    }
    const where = andClauses.length ? { AND: andClauses } : {};

    // Fetch matching MAR rows with corrections so effective outcome is evaluated accurately
    const allRows = await prisma.medicationAdministration.findMany({
      where,
      select: {
        id: true,
        medicationNameSnapshot: true,
        doseSnapshot: true,
        routeSnapshot: true,
        isPrnSnapshot: true,
        scheduledFor: true,
        administeredAt: true,
        outcome: true,
        outcomeReason: true,
        escalationRequired: true,
        serviceUser: { select: { firstName: true, lastName: true } },
        administeredBy: { select: { firstName: true, lastName: true } },
        corrections: {
          orderBy: { correctionNumber: 'asc' },
          select: { correctedValues: true },
        },
        _count: { select: { corrections: true } },
      },
      orderBy: [{ administeredAt: 'desc' }],
      take: MAX_EXPORT_ROWS,
    });

    let enriched = allRows.map((row) => {
      const eff = getEffectiveMar(row);
      return { ...row, effectiveOutcome: eff.outcome, effectiveReason: eff.outcomeReason, correctionCount: eff.correctionCount };
    });

    if (reportKey === 'missed-administration') {
      enriched = enriched.filter((r) => ['OMITTED', 'UNAVAILABLE'].includes(r.effectiveOutcome));
    } else if (reportKey === 'medication-exceptions') {
      enriched = enriched.filter(
        (r) =>
          ['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(r.effectiveOutcome) ||
          r.escalationRequired
      );
    }

    if (query.status) {
      enriched = enriched.filter((r) => r.effectiveOutcome === query.status);
    }

    total = enriched.length;
    const paged = enriched.slice(skip, skip + limit);
    const scheduledCount = enriched.filter((r) => !r.isPrnSnapshot).length;
    const prnCount = enriched.filter((r) => r.isPrnSnapshot).length;
    const exceptionCount = enriched.filter((r) =>
      ['REFUSED', 'OMITTED', 'UNAVAILABLE', 'OTHER'].includes(r.effectiveOutcome)
    ).length;

    summaryCards = [
      { label: 'Total MAR Entries', value: total },
      { label: 'Scheduled Doses', value: scheduledCount },
      { label: 'PRN Doses', value: prnCount },
      { label: 'Recorded Exceptions', value: exceptionCount },
    ];
    columns = [
      { key: 'administeredAt', label: 'Administered At' },
      { key: 'serviceUser', label: 'Service User' },
      { key: 'medication', label: 'Medication' },
      { key: 'regimenType', label: 'Regimen' },
      { key: 'outcome', label: 'Effective Outcome' },
      { key: 'reason', label: 'Reason / Notes' },
      { key: 'administeredBy', label: 'Staff' },
      { key: 'corrections', label: 'Corrections' },
    ];
    items = paged.map((r) => ({
      id: r.id,
      administeredAt: formatDateTime(r.administeredAt),
      serviceUser: fullName(r.serviceUser),
      medication: `${r.medicationNameSnapshot} (${r.doseSnapshot}, ${r.routeSnapshot})`,
      regimenType: r.isPrnSnapshot ? 'PRN' : 'Scheduled',
      outcome: r.effectiveOutcome,
      reason: r.effectiveReason || '--',
      administeredBy: fullName(r.administeredBy),
      corrections: r.correctionCount,
    }));
  } else if (reportKey === 'policy-acknowledgements') {
    const where = {
      supersededAt: null,
      ...(query.staffId ? { staffId: query.staffId } : {}),
      ...(dateRange ? { acknowledgedAt: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { policyVersion: { policy: { policyCode: { contains: query.search, mode: 'insensitive' } } } },
              { policyVersion: { policy: { title: { contains: query.search, mode: 'insensitive' } } } },
              { staff: { firstName: { contains: query.search, mode: 'insensitive' } } },
              { staff: { lastName: { contains: query.search, mode: 'insensitive' } } },
              { user: { firstName: { contains: query.search, mode: 'insensitive' } } },
              { user: { lastName: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.policyAcknowledgement.findMany({
        where,
        select: {
          id: true,
          acknowledgementMethod: true,
          acknowledgedAt: true,
          staff: { select: { employeeCode: true, firstName: true, lastName: true } },
          user: { select: { firstName: true, lastName: true } },
          recordedBy: { select: { firstName: true, lastName: true } },
          policyVersion: {
            select: {
              versionNumber: true,
              policy: { select: { policyCode: true, title: true } },
            },
          },
        },
        orderBy: [{ acknowledgedAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.policyAcknowledgement.count({ where }),
      prisma.policyAcknowledgement.groupBy({
        by: ['acknowledgementMethod'],
        where,
        _count: { _all: true },
      }),
    ]);

    total = count;
    const byMethod = Object.fromEntries(grouped.map((g) => [g.acknowledgementMethod, g._count._all]));
    summaryCards = [
      { label: 'Active Acknowledgements', value: count },
      { label: 'Self-Service', value: byMethod.SELF_SERVICE || 0 },
      { label: 'Admin Recorded', value: byMethod.ADMIN_RECORDED || 0 },
    ];
    columns = [
      { key: 'policyCode', label: 'Policy Code' },
      { key: 'policyTitle', label: 'Policy Title' },
      { key: 'version', label: 'Version' },
      { key: 'subject', label: 'Staff / User' },
      { key: 'method', label: 'Method' },
      { key: 'acknowledgedAt', label: 'Acknowledged At' },
      { key: 'recordedBy', label: 'Recorded By' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      policyCode: r.policyVersion?.policy?.policyCode || '--',
      policyTitle: r.policyVersion?.policy?.title || '--',
      version: `v${r.policyVersion?.versionNumber || 1}`,
      subject: r.staff ? fullName(r.staff) : fullName(r.user),
      method: r.acknowledgementMethod,
      acknowledgedAt: formatDateTime(r.acknowledgedAt),
      recordedBy: fullName(r.recordedBy),
    }));
  } else if (reportKey === 'policy-compliance') {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: { contains: query.category, mode: 'insensitive' } } : {}),
      ...(dateRange ? { reviewDate: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { policyCode: { contains: query.search, mode: 'insensitive' } },
              { title: { contains: query.search, mode: 'insensitive' } },
              { category: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped, activeStaffCount] = await Promise.all([
      prisma.policyDocument.findMany({
        where,
        select: {
          id: true,
          policyCode: true,
          title: true,
          category: true,
          status: true,
          currentVersion: true,
          reviewDate: true,
          versions: {
            orderBy: { versionNumber: 'desc' },
            take: 1,
            select: {
              _count: { select: { acknowledgements: true } },
            },
          },
        },
        orderBy: [{ reviewDate: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.policyDocument.count({ where }),
      prisma.policyDocument.groupBy({ by: ['status'], where, _count: { _all: true } }),
      prisma.staffProfile.count({ where: { employmentStatus: 'ACTIVE' } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Policies', value: count },
      { label: 'Active Policies', value: byStatus.ACTIVE || 0 },
      { label: 'Under Review', value: byStatus.UNDER_REVIEW || 0 },
      { label: 'Active Staff Count', value: activeStaffCount },
    ];
    columns = [
      { key: 'policyCode', label: 'Policy Code' },
      { key: 'title', label: 'Title' },
      { key: 'category', label: 'Category' },
      { key: 'version', label: 'Current Version' },
      { key: 'acknowledgements', label: 'Current Ver. Acks' },
      { key: 'reviewDate', label: 'Review Date' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      policyCode: r.policyCode,
      title: r.title,
      category: r.category,
      version: `v${r.currentVersion}`,
      acknowledgements: r.versions?.[0]?._count?.acknowledgements ?? 0,
      reviewDate: formatDate(r.reviewDate),
      status: r.status,
    }));
  } else if (reportKey === 'compliance-records') {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.category ? { category: { contains: query.category, mode: 'insensitive' } } : {}),
      ...(query.staffId ? { staffId: query.staffId } : {}),
      ...(query.serviceUserId ? { serviceUserId: query.serviceUserId } : {}),
      ...(dateRange ? { dueDate: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { complianceRef: { contains: query.search, mode: 'insensitive' } },
              { title: { contains: query.search, mode: 'insensitive' } },
              { category: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.complianceRecord.findMany({
        where,
        select: {
          id: true,
          complianceRef: true,
          scope: true,
          category: true,
          title: true,
          status: true,
          dueDate: true,
          ownerUser: { select: { firstName: true, lastName: true } },
          staff: { select: { firstName: true, lastName: true } },
          serviceUser: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ dueDate: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.complianceRecord.count({ where }),
      prisma.complianceRecord.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Compliance Items', value: count },
      { label: 'Compliant', value: byStatus.COMPLIANT || 0 },
      { label: 'Due Soon', value: byStatus.DUE_SOON || 0 },
      { label: 'Overdue / Non-Compliant', value: (byStatus.OVERDUE || 0) + (byStatus.NON_COMPLIANT || 0) },
    ];
    columns = [
      { key: 'complianceRef', label: 'Ref' },
      { key: 'title', label: 'Title' },
      { key: 'scope', label: 'Scope' },
      { key: 'subject', label: 'Subject' },
      { key: 'owner', label: 'Owner' },
      { key: 'dueDate', label: 'Due Date' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      complianceRef: r.complianceRef,
      title: r.title,
      scope: r.scope,
      subject: r.staff ? fullName(r.staff) : r.serviceUser ? fullName(r.serviceUser) : 'Organization',
      owner: fullName(r.ownerUser),
      dueDate: formatDate(r.dueDate),
      status: r.status,
    }));
  } else if (reportKey === 'audit-summary') {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.serviceUserId ? { serviceUserId: query.serviceUserId } : {}),
      ...(dateRange ? { auditDate: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { auditRef: { contains: query.search, mode: 'insensitive' } },
              { title: { contains: query.search, mode: 'insensitive' } },
              { auditType: { contains: query.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.auditRecord.findMany({
        where,
        select: {
          id: true,
          auditRef: true,
          title: true,
          auditType: true,
          status: true,
          auditDate: true,
          auditor: { select: { firstName: true, lastName: true } },
          _count: { select: { findings: true } },
        },
        orderBy: [{ auditDate: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.auditRecord.count({ where }),
      prisma.auditRecord.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Audits', value: count },
      { label: 'Planned', value: byStatus.PLANNED || 0 },
      { label: 'In Progress', value: byStatus.IN_PROGRESS || 0 },
      { label: 'Completed', value: byStatus.COMPLETED || 0 },
    ];
    columns = [
      { key: 'auditRef', label: 'Audit Ref' },
      { key: 'title', label: 'Title' },
      { key: 'auditType', label: 'Type' },
      { key: 'auditor', label: 'Auditor' },
      { key: 'auditDate', label: 'Audit Date' },
      { key: 'findingsCount', label: 'Findings' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      auditRef: r.auditRef,
      title: r.title,
      auditType: r.auditType,
      auditor: fullName(r.auditor),
      auditDate: formatDate(r.auditDate),
      findingsCount: r._count?.findings ?? 0,
      status: r.status,
    }));
  } else if (reportKey === 'audit-findings') {
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(dateRange ? { createdAt: dateRange } : {}),
      ...(query.search
        ? {
            OR: [
              { description: { contains: query.search, mode: 'insensitive' } },
              { audit: { auditRef: { contains: query.search, mode: 'insensitive' } } },
              { audit: { title: { contains: query.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [rows, count, grouped] = await Promise.all([
      prisma.auditFinding.findMany({
        where,
        select: {
          id: true,
          findingNumber: true,
          severity: true,
          description: true,
          status: true,
          resolvedAt: true,
          audit: { select: { auditRef: true, title: true } },
          _count: { select: { actionPlans: true } },
        },
        orderBy: [{ createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.auditFinding.count({ where }),
      prisma.auditFinding.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Findings', value: count },
      { label: 'Open', value: byStatus.OPEN || 0 },
      { label: 'In Progress', value: byStatus.IN_PROGRESS || 0 },
      { label: 'Resolved', value: byStatus.RESOLVED || 0 },
    ];
    columns = [
      { key: 'auditRef', label: 'Audit Ref' },
      { key: 'findingNumber', label: 'Finding #' },
      { key: 'severity', label: 'Severity' },
      { key: 'description', label: 'Description' },
      { key: 'actionPlansCount', label: 'Action Plans' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      auditRef: r.audit?.auditRef || '--',
      findingNumber: `#${r.findingNumber}`,
      severity: r.severity,
      description: r.description,
      actionPlansCount: r._count?.actionPlans ?? 0,
      status: r.status,
    }));
  } else if (reportKey === 'action-plan-status' || reportKey === 'overdue-action-plans') {
    const andClauses = [];
    if (reportKey === 'overdue-action-plans') {
      andClauses.push({ status: { in: ['OPEN', 'IN_PROGRESS'] } });
      andClauses.push({ dueDate: { lt: todayStart } });
    }
    if (query.status) andClauses.push({ status: query.status });
    if (query.serviceUserId) andClauses.push({ serviceUserId: query.serviceUserId });
    if (dateRange) andClauses.push({ dueDate: dateRange });
    if (query.search) {
      andClauses.push({
        OR: [
          { actionRef: { contains: query.search, mode: 'insensitive' } },
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      });
    }
    const where = andClauses.length ? { AND: andClauses } : {};

    const [rows, count, grouped] = await Promise.all([
      prisma.actionPlan.findMany({
        where,
        select: {
          id: true,
          actionRef: true,
          title: true,
          sourceModule: true,
          priority: true,
          status: true,
          dueDate: true,
          owner: { select: { firstName: true, lastName: true } },
          serviceUser: { select: { firstName: true, lastName: true } },
        },
        orderBy: [{ dueDate: 'asc' }],
        skip,
        take: limit,
      }),
      prisma.actionPlan.count({ where }),
      prisma.actionPlan.groupBy({ by: ['status'], where, _count: { _all: true } }),
    ]);

    total = count;
    const byStatus = Object.fromEntries(grouped.map((g) => [g.status, g._count._all]));
    summaryCards = [
      { label: 'Total Action Plans', value: count },
      { label: 'Open', value: byStatus.OPEN || 0 },
      { label: 'In Progress', value: byStatus.IN_PROGRESS || 0 },
      { label: 'Completed', value: byStatus.COMPLETED || 0 },
    ];
    columns = [
      { key: 'actionRef', label: 'Action Ref' },
      { key: 'title', label: 'Title' },
      { key: 'sourceModule', label: 'Source' },
      { key: 'priority', label: 'Priority' },
      { key: 'owner', label: 'Owner' },
      { key: 'dueDate', label: 'Due Date' },
      { key: 'status', label: 'Status' },
    ];
    items = rows.map((r) => ({
      id: r.id,
      actionRef: r.actionRef,
      title: r.title,
      sourceModule: r.sourceModule,
      priority: r.priority,
      owner: fullName(r.owner),
      dueDate: formatDate(r.dueDate),
      status: r.status,
    }));
  }

  return {
    report: {
      key: def.key,
      title: def.title,
      description: def.description,
      category: def.category,
      categoryLabel: def.categoryLabel,
      generatedAt: new Date().toISOString(),
    },
    appliedFilters: {
      search: query.search || null,
      dateFrom: query.dateFrom || null,
      dateTo: query.dateTo || null,
      status: query.status || null,
      category: query.category || null,
      staffId: query.staffId || null,
      serviceUserId: query.serviceUserId || null,
      isPrn: query.isPrn !== undefined ? query.isPrn : null,
    },
    summaryCards,
    columns,
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? '' : String(value);
  // Protect against spreadsheet formula injection (=, +, -, @, tab, CR)
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export async function exportReportCsv(reportKey, query, actor, prisma) {
  const result = await runReport(reportKey, query, actor, prisma, { forExport: true });

  const filterSummary = Object.entries(result.appliedFilters)
    .filter(([, v]) => v !== null)
    .map(([k, v]) => `${k}=${v}`)
    .join('; ') || 'None';

  const lines = [
    [escapeCsvCell('Report'), escapeCsvCell(result.report.title)].join(','),
    [escapeCsvCell('Generated At (UTC)'), escapeCsvCell(result.report.generatedAt)].join(','),
    [escapeCsvCell('Applied Filters'), escapeCsvCell(filterSummary)].join(','),
    '',
    result.columns.map((c) => escapeCsvCell(c.label)).join(','),
    ...result.items.map((row) =>
      result.columns.map((c) => escapeCsvCell(row[c.key])).join(',')
    ),
  ];

  const filename = `${result.report.key}-${new Date().toISOString().slice(0, 10)}.csv`;
  return {
    filename,
    csvContent: `\uFEFF${lines.join('\r\n')}`,
  };
}

const LONDON_DATE_FMT = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

function toLondonDateKey(date) {
  return LONDON_DATE_FMT.format(date);
}

function addDaysToKey(dateKey, deltaDays) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  return dt.toISOString().slice(0, 10);
}

function daysBetweenInclusive(fromKey, toKey) {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  const start = Date.UTC(fy, fm - 1, fd);
  const end = Date.UTC(ty, tm - 1, td);
  return Math.floor((end - start) / 86400000) + 1;
}

export async function getFluidIntakeReport({ serviceUserId, from, to }, actor, prisma) {
  await assertAssignedServiceUserAccess(serviceUserId, actor, prisma);

  const todayKey = toLondonDateKey(new Date());
  const resolvedTo = to || todayKey;
  const resolvedFrom = from || addDaysToKey(resolvedTo, -13);

  if (resolvedFrom > resolvedTo) {
    throw new AppError('Date from must be on or before Date to.', 400, 'VALIDATION_ERROR');
  }

  const totalDays = daysBetweenInclusive(resolvedFrom, resolvedTo);
  if (totalDays > 92) {
    throw new AppError('Date range cannot exceed 92 days.', 400, 'VALIDATION_ERROR');
  }

  const [fy, fm, fd] = resolvedFrom.split('-').map(Number);
  const [ty, tm, td] = resolvedTo.split('-').map(Number);
  const queryStart = new Date(Date.UTC(fy, fm - 1, fd - 1, 0, 0, 0));
  const queryEnd = new Date(Date.UTC(ty, tm - 1, td + 1, 23, 59, 59, 999));

  const records = await prisma.foodNutritionRecord.findMany({
    where: {
      serviceUserId,
      fluidMl: { gt: 0 },
      recordedAt: {
        gte: queryStart,
        lte: queryEnd,
      },
    },
    select: {
      fluidMl: true,
      recordedAt: true,
    },
    orderBy: { recordedAt: 'asc' },
  });

  const byDay = new Map();
  for (const rec of records) {
    const key = toLondonDateKey(new Date(rec.recordedAt));
    if (key < resolvedFrom || key > resolvedTo) continue;
    const prev = byDay.get(key) || { totalMl: 0, entries: 0 };
    prev.totalMl += rec.fluidMl || 0;
    prev.entries += 1;
    byDay.set(key, prev);
  }

  const days = [];
  let totalMl = 0;
  for (let i = 0; i < totalDays; i += 1) {
    const date = addDaysToKey(resolvedFrom, i);
    const bucket = byDay.get(date) || { totalMl: 0, entries: 0 };
    totalMl += bucket.totalMl;
    days.push({
      date,
      totalMl: bucket.totalMl,
      entries: bucket.entries,
    });
  }

  const averageMl = days.length > 0 ? Math.round(totalMl / days.length) : 0;

  return {
    serviceUserId,
    from: resolvedFrom,
    to: resolvedTo,
    days,
    averageMl,
    totalMl,
  };
}

