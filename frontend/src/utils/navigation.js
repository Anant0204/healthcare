import {
  LayoutDashboard,
  Users,
  FolderKanban,
  UserPlus,
  GraduationCap,
  ShieldCheck,
  FileText,
  ClipboardCheck,
  HeartHandshake,
  AlertTriangle,
  NotebookPen,
  Pill,
  ListChecks,
  UserCog,
  KeyRound,
} from 'lucide-react';

export const NAVIGATION_GROUPS = [
  {
    label: 'Overview',
    items: [
      {
        id: 'dashboard',
        name: 'Management Dashboard',
        path: '/',
        icon: LayoutDashboard,
        permission: 'dashboard:view',
        description: 'System overview, operational status, and module navigation.',
      },
    ],
  },
  {
    label: 'Workforce & HR',
    items: [
      {
        id: 'hr',
        name: 'HR Management',
        path: '/hr',
        icon: Users,
        permission: 'hr:view',
        description: 'Human resources administration and workforce governance.',
      },
      {
        id: 'staff-records',
        name: 'Staff Records',
        path: '/staff-records',
        icon: FolderKanban,
        permission: 'staff_records:view',
        description: 'Employee profiles, employment documentation, and role assignments.',
      },
      {
        id: 'recruitment',
        name: 'Recruitment Management',
        path: '/recruitment',
        icon: UserPlus,
        permission: 'recruitment:view',
        description: 'Vacancies, applicant tracking, and pre-employment onboarding.',
      },
      {
        id: 'training',
        name: 'Training & Development',
        path: '/training',
        icon: GraduationCap,
        permission: 'training:view',
        description: 'Mandatory training matrices, certifications, and competency tracking.',
      },
    ],
  },
  {
    label: 'Governance & Quality',
    items: [
      {
        id: 'compliance',
        name: 'Compliance Management',
        path: '/compliance',
        icon: ShieldCheck,
        permission: 'compliance:view',
        description: 'Regulatory compliance monitoring and statutory obligations.',
      },
      {
        id: 'policies',
        name: 'Policies & Procedures',
        path: '/policies',
        icon: FileText,
        permission: 'policies:view',
        description: 'Controlled policy library, versioning, and staff acknowledgements.',
      },
      {
        id: 'audits',
        name: 'Audits & Inspections',
        path: '/audits',
        icon: ClipboardCheck,
        permission: 'audits:view',
        description: 'Internal quality audits, inspection readiness, and findings.',
      },
      {
        id: 'action-plans',
        name: 'Action Plans',
        path: '/action-plans',
        icon: ListChecks,
        permission: 'action_plans:view',
        description: 'Corrective and preventive action tracking across services.',
      },
    ],
  },
  {
    label: 'Clinical & Care',
    items: [
      {
        id: 'care-plans',
        name: 'Care Plans',
        path: '/care-plans',
        icon: HeartHandshake,
        permission: 'care_plans:view',
        description: 'Person-centred complex care planning and scheduled reviews.',
      },
      {
        id: 'risk-assessments',
        name: 'Risk Assessments',
        path: '/risk-assessments',
        icon: AlertTriangle,
        permission: 'risk_assessments:view',
        description: 'Clinical, environmental, and safeguarding risk evaluations.',
      },
      {
        id: 'daily-care-notes',
        name: 'Daily Care Notes',
        path: '/daily-care-notes',
        icon: NotebookPen,
        permission: 'daily_care_notes:view',
        description: 'Shift-by-shift care delivery logs and observations.',
      },
      {
        id: 'medication-records',
        name: 'Medication Records (MAR)',
        path: '/medication-records',
        icon: Pill,
        permission: 'medication_records:view',
        description: 'Medication administration records and clinical sign-off.',
      },
    ],
  },
  {
    label: 'Administration',
    items: [
      {
        id: 'admin-users',
        name: 'User Management',
        path: '/admin/users',
        icon: UserCog,
        permission: 'users:manage',
        description: 'Manage staff user accounts and active status.',
      },
      {
        id: 'admin-roles',
        name: 'Roles & Permissions',
        path: '/admin/roles',
        icon: KeyRound,
        permission: 'roles:manage',
        description: 'Configure organizational roles and module access permissions.',
      },
    ],
  },
];

export const ALL_MODULES = NAVIGATION_GROUPS.flatMap((group) => group.items);
export const BUSINESS_MODULES = ALL_MODULES.filter(
  (m) => m.id !== 'dashboard' && !m.path.startsWith('/admin')
);
