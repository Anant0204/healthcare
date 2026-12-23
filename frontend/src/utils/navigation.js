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
  Activity,
  Wrench,
  Wallet,
} from 'lucide-react';

/**
 * The 9 approved main sidebar menus, grouping related scoped modules.
 * Items marked `allStaff` are open to every signed-in user and need no permission.
 * Items marked `linkedStaffOnly` are hidden when the login is not linked to a staff record.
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
      {
        id: 'supervisions',
        name: 'Supervisions',
        path: '/supervisions',
        icon: ClipboardCheck,
        permission: 'staff_records:manage',
        description: 'Staff supervisions, appraisals, and acknowledgements.',
      },
      {
        id: 'my-supervisions',
        name: 'My Supervisions',
        path: '/my-supervisions',
        icon: FileText,
        allStaff: true,
        linkedStaffOnly: true,
        description: 'Your own supervision and appraisal records.',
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
    hideForRoles: ['CARE_WORKER'],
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
    id: 'key-worker-reports',
    name: 'Key Worker Reports',
    path: '/key-worker-reports',
    icon: FileText,
    permission: 'daily_care_notes:view',
    description: 'Periodic key worker reports and manager reviews.',
  },
  {
    id: 'care',
    name: 'Care',
    path: '/care',
    icon: Activity,
    anyOf: [
      'daily_care_notes:view',
      'care_plans:view',
      'risk_assessments:view',
      'medication_records:view',
      'service_users:view',
    ],
    description: 'Care record tiles: food, clinical, personal care, incidents, handover and more.',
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
        id: 'compliance-complaints',
        name: 'Complaints',
        path: '/compliance/complaints',
        icon: ShieldCheck,
        permission: 'compliance:view',
        description: 'Track and resolve service user, family, and operational complaints.',
      },
      {
        id: 'compliance-compliments',
        name: 'Compliments',
        path: '/compliance/compliments',
        icon: ShieldCheck,
        permission: 'compliance:view',
        description: 'Record compliments from service users, families, and visitors.',
      },
      {
        id: 'compliance-meeting-minutes',
        name: 'Meeting Minutes',
        path: '/compliance/meeting-minutes',
        icon: ShieldCheck,
        permission: 'compliance:view',
        description: 'Governance, clinical, and team meeting minutes.',
      },
      {
        id: 'compliance-framework',
        name: 'Organisational Framework',
        path: '/compliance/framework',
        icon: ShieldCheck,
        permission: 'compliance:view',
        description: 'Governance structures and statutory frameworks.',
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
      {
        id: 'maintenance',
        name: 'Maintenance',
        path: '/maintenance',
        icon: Wrench,
        permission: 'compliance:view',
        description: 'Maintenance requests and log.',
      },
      {
        id: 'finance',
        name: 'Finance',
        path: '/finance',
        icon: Wallet,
        permission: 'compliance:view',
        description: 'Finance log with running totals for the service and clients.',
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

function hasMenuAccess(item, hasPermission, roleName, user) {
  if (roleName && item.hideForRoles?.includes(roleName)) return false;
  // Unknown (older API) counts as linked, so the menu only hides when we know there is no staff record.
  if (item.linkedStaffOnly && user?.hasStaffProfile === false) return false;
  if (item.allStaff) return true;
  if (Array.isArray(item.anyOf) && item.anyOf.length > 0) {
    return item.anyOf.some((perm) => hasPermission(perm));
  }
  return item.permission ? hasPermission(item.permission) : false;
}

/**
 * Filters the 9 main sidebar menus and their submenus based on the user's permissions.
 * @param {(permissionKey: string) => boolean} hasPermission
 * @param {string} [roleName]
 * @param {{ hasStaffProfile?: boolean }} [user]
 */
export function getVisibleSidebarMenus(hasPermission, roleName, user) {
  return MAIN_SIDEBAR_MENUS.map((item) => {
    if (item.children) {
      const visibleChildren = item.children.filter((child) => hasMenuAccess(child, hasPermission, roleName, user));
      return visibleChildren.length > 0 ? { ...item, children: visibleChildren } : null;
    }
    return hasMenuAccess(item, hasPermission, roleName, user) ? item : null;
  }).filter(Boolean);
}
