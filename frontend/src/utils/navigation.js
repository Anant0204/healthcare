import {
  LayoutDashboard,
  Users,
  UserCheck,
  HeartHandshake,
  NotebookPen,
  Pill,
  ShieldCheck,
  BarChart3,
  FolderKanban,
  UserPlus,
  GraduationCap,
  AlertTriangle,
  FileText,
  ClipboardCheck,
  ListChecks,
  MessagesSquare,
  MessageSquareHeart,
  Utensils,
  Stethoscope,
  Activity,
  Bath,
  Sparkles,
  CalendarClock,
  ArrowLeftRight,
  Brain,
  LineChart,
  CheckSquare,
} from 'lucide-react';

/**
 * The 9 approved main sidebar menus, grouping related scoped modules.
 * Items marked `allStaff` are open to every signed-in user and need no permission.
 * Admin pages (/admin/users, /admin/roles) live in the authorised Admin area, not the main sidebar.
 */
export const MAIN_SIDEBAR_MENUS = [
  {
    id: 'dashboard',
    name: 'Dashboard',
    path: '/',
    icon: LayoutDashboard,
    permission: 'dashboard:view',
    description: 'System overview and operational status.',
  },
  {
    id: 'staff-hr',
    name: 'Staff & HR',
    icon: Users,
    children: [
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
        name: 'Recruitment',
        path: '/recruitment',
        icon: UserPlus,
        permission: 'recruitment:view',
        description: 'Vacancies, applicant tracking, and pre-employment onboarding.',
      },
      {
        id: 'training',
        name: 'Training',
        path: '/training',
        icon: GraduationCap,
        permission: 'training:view',
        description: 'Mandatory training matrices, certifications, and competency tracking.',
      },
    ],
  },
  {
    id: 'staff-forum',
    name: 'Staff Forum',
    path: '/forum',
    icon: MessagesSquare,
    allStaff: true,
    description: 'Shared discussion area for all staff.',
  },
  {
    id: 'service-users',
    name: 'Service Users',
    path: '/service-users',
    icon: UserCheck,
    permission: 'service_users:view',
    description: 'Service user profiles and care recipient directory.',
  },
  {
    id: 'family-hub',
    name: 'Family Hub',
    path: '/family-hub',
    icon: MessageSquareHeart,
    permission: 'service_users:view',
    description: 'Inbox for authorised family messages, feedback, and concerns.',
  },
  {
    id: 'care-plans-risk',
    name: 'Care Plans & Risk',
    icon: HeartHandshake,
    children: [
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
    ],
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
    id: 'care-records',
    name: 'Care Records',
    icon: Activity,
    children: [
      {
        id: 'food-nutrition',
        name: 'Food & Nutrition',
        path: '/care/food-nutrition',
        icon: Utensils,
        anyOf: ['daily_care_notes:view', 'care_plans:view', 'service_users:view'],
        description: 'Food and fluid charts, nutrition monitoring, meals, and weight.',
      },
      {
        id: 'clinical-care',
        name: 'Clinical Care',
        path: '/care/clinical-care',
        icon: Stethoscope,
        anyOf: ['care_plans:view', 'risk_assessments:view', 'medication_records:view'],
        description: 'Health observations, physical & mental health monitoring, and clinical comms.',
      },
      {
        id: 'health-recordings',
        name: 'Health Recordings',
        path: '/care/health-recordings',
        icon: Activity,
        anyOf: ['care_plans:view', 'daily_care_notes:view', 'medication_records:view'],
        description: 'Vital signs and routine physiological health recordings.',
      },
      {
        id: 'personal-care',
        name: 'Personal Care',
        path: '/care/personal-care',
        icon: Bath,
        anyOf: ['daily_care_notes:view', 'care_plans:view'],
        description: 'Personal care, hygiene support, daily living activities, and independence.',
      },
      {
        id: 'activities',
        name: 'Activities & Social Engagement',
        path: '/care/activities',
        icon: Sparkles,
        anyOf: ['daily_care_notes:view', 'care_plans:view'],
        description: 'Activities, social events, and engagement records.',
      },
      {
        id: 'appointments',
        name: 'Health Visits & Appointments',
        path: '/care/appointments',
        icon: CalendarClock,
        anyOf: ['care_plans:view', 'daily_care_notes:view', 'service_users:view'],
        description: 'Clinical appointments, health visits, and outcomes.',
      },
      {
        id: 'incidents',
        name: 'Incident Reporting',
        path: '/care/incidents',
        icon: AlertTriangle,
        anyOf: ['daily_care_notes:view', 'risk_assessments:view', 'care_plans:view'],
        description: 'Incidents, accidents, near misses, and follow-up actions.',
      },
      {
        id: 'handover',
        name: 'Daily Handover',
        path: '/care/handover',
        icon: ArrowLeftRight,
        anyOf: ['daily_care_notes:view', 'care_plans:view'],
        description: 'Incoming and outgoing shift handovers, updates, and risks.',
      },
      {
        id: 'mental-health',
        name: 'Mental Health & Wellbeing',
        path: '/care/mental-health',
        icon: Brain,
        anyOf: ['care_plans:view', 'daily_care_notes:view', 'risk_assessments:view'],
        description: 'Mental health observations and wellbeing monitoring.',
      },
      {
        id: 'behaviour',
        name: 'Behaviour Monitoring',
        path: '/care/behaviour',
        icon: LineChart,
        anyOf: ['daily_care_notes:view', 'risk_assessments:view', 'care_plans:view'],
        description: 'Behaviour records and ABC charts.',
      },
      {
        id: 'safeguarding',
        name: 'Safeguarding',
        path: '/care/safeguarding',
        icon: ShieldCheck,
        anyOf: ['daily_care_notes:view', 'risk_assessments:view', 'care_plans:view'],
        description: 'Safeguarding and self-harm concern reporting and follow-up.',
      },
      {
        id: 'one-to-one',
        name: 'One-to-One Support',
        path: '/care/one-to-one',
        icon: Users,
        anyOf: ['daily_care_notes:view', 'care_plans:view'],
        description: 'One-to-one support sessions and progress notes.',
      },
      {
        id: 'daily-checks',
        name: 'Tasks & Daily Checks',
        path: '/care/daily-checks',
        icon: CheckSquare,
        anyOf: ['daily_care_notes:view', 'care_plans:view'],
        description: 'Shift tasks, daily checks, and outstanding tasks.',
      },
    ],
  },
  {
    id: 'medication-mar',
    name: 'Medication (MAR)',
    path: '/medication-records',
    icon: Pill,
    permission: 'medication_records:view',
    description: 'Medication administration records and clinical sign-off.',
  },
  {
    id: 'compliance-governance',
    name: 'Compliance & Governance',
    icon: ShieldCheck,
    children: [
      {
        id: 'compliance',
        name: 'Compliance',
        path: '/compliance',
        icon: ShieldCheck,
        permission: 'compliance:view',
        description: 'Regulatory compliance monitoring and statutory obligations.',
      },
      {
        id: 'policies',
        name: 'Policies',
        path: '/policies',
        icon: FileText,
        anyOf: ['policies:view', 'policies:manage', 'policies:acknowledge'],
        description: 'Controlled policy library, versioning, and staff acknowledgements.',
      },
      {
        id: 'audits',
        name: 'Audits',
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
    id: 'reports',
    name: 'Reports',
    path: '/reports',
    icon: BarChart3,
    permission: 'compliance:view',
    description: 'Operational reports scoped to approved care, HR, and compliance modules.',
  },
];

/**
 * Flat list of all placeholder module routes (excluding Dashboard).
 */
export const PLACEHOLDER_MODULE_ROUTES = MAIN_SIDEBAR_MENUS.flatMap((item) =>
  item.children ? item.children : item.path !== '/' ? [item] : []
);

function hasMenuAccess(item, hasPermission) {
  if (item.allStaff) return true;
  if (Array.isArray(item.anyOf) && item.anyOf.length > 0) {
    return item.anyOf.some((perm) => hasPermission(perm));
  }
  return item.permission ? hasPermission(item.permission) : false;
}

/**
 * Filters the 9 main sidebar menus and their submenus based on the user's permissions.
 * @param {(permissionKey: string) => boolean} hasPermission
 */
export function getVisibleSidebarMenus(hasPermission) {
  return MAIN_SIDEBAR_MENUS.map((item) => {
    if (item.children) {
      const visibleChildren = item.children.filter((child) => hasMenuAccess(child, hasPermission));
      return visibleChildren.length > 0 ? { ...item, children: visibleChildren } : null;
    }
    return hasMenuAccess(item, hasPermission) ? item : null;
  }).filter(Boolean);
}
