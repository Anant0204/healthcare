import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

export const PERMISSIONS_CATALOG = [
  { key: 'dashboard:view', module: 'Management Dashboard', description: 'View management dashboard overview' },
  { key: 'hr:view', module: 'HR Management', description: 'Access HR Management module' },
  { key: 'staff_records:view', module: 'Staff Records', description: 'Access Staff Records module' },
  { key: 'staff_records:manage', module: 'Staff Records', description: 'Create and manage staff profiles and documents' },
  { key: 'recruitment:view', module: 'Recruitment Management', description: 'Access Recruitment Management module' },
  { key: 'recruitment:manage', module: 'Recruitment Management', description: 'Manage vacancies, applicants, and hiring' },
  { key: 'training:view', module: 'Training & Development', description: 'Access Training & Development module' },
  { key: 'training:manage', module: 'Training & Development', description: 'Manage training courses and staff training records' },
  { key: 'compliance:view', module: 'Compliance Management', description: 'Access Compliance Management module' },
  { key: 'compliance:manage', module: 'Compliance Management', description: 'Create and manage compliance records' },
  { key: 'policies:view', module: 'Policies & Procedures', description: 'Access Policies & Procedures module' },
  { key: 'policies:manage', module: 'Policies & Procedures', description: 'Create, update, and publish policy versions' },
  { key: 'policies:acknowledge', module: 'Policies & Procedures', description: 'Acknowledge active policies (self-service)' },
  { key: 'audits:view', module: 'Audits & Inspections', description: 'Access Audits & Inspections module' },
  { key: 'audits:manage', module: 'Audits & Inspections', description: 'Create and manage audits and findings' },
  { key: 'care_plans:view', module: 'Care Plans', description: 'View Care Plans' },
  { key: 'care_plans:create', module: 'Care Plans', description: 'Create Care Plans' },
  { key: 'care_plans:edit', module: 'Care Plans', description: 'Edit Care Plans' },
  { key: 'care_plans:review', module: 'Care Plans', description: 'Record Care Plan Reviews' },
  { key: 'care_plans:archive', module: 'Care Plans', description: 'Archive and transition Care Plan status' },
  { key: 'service_users:view', module: 'Service Users', description: 'View service user directory and profiles' },
  { key: 'service_users:create', module: 'Service Users', description: 'Create new service user records' },
  { key: 'service_users:edit', module: 'Service Users', description: 'Edit service user details' },
  { key: 'service_users:archive', module: 'Service Users', description: 'Archive or update service user status' },
  { key: 'assignments:manage', module: 'Service Users', description: 'Assign and revoke support workers for service users' },
  { key: 'risk_assessments:view', module: 'Risk Assessments', description: 'View Risk Assessments' },
  { key: 'risk_assessments:create', module: 'Risk Assessments', description: 'Create Risk Assessments' },
  { key: 'risk_assessments:edit', module: 'Risk Assessments', description: 'Edit Risk Assessments and control actions' },
  { key: 'risk_assessments:archive', module: 'Risk Assessments', description: 'Archive and transition Risk Assessment status' },
  { key: 'daily_care_notes:view', module: 'Daily Care Notes', description: 'View Daily Care Notes' },
  { key: 'daily_care_notes:create', module: 'Daily Care Notes', description: 'Record Daily Care Notes' },
  { key: 'daily_care_notes:amend', module: 'Daily Care Notes', description: 'Append amendments to Daily Care Notes' },
  { key: 'medication_records:view', module: 'Medication Records (MAR)', description: 'View Medication Records and MAR' },
  { key: 'medication_records:manage', module: 'Medication Records (MAR)', description: 'Create and update Medication Records' },
  { key: 'medication_records:administer', module: 'Medication Records (MAR)', description: 'Record Medication Administration (MAR)' },
  { key: 'medication_records:correct', module: 'Medication Records (MAR)', description: 'Record append-only MAR corrections' },
  { key: 'action_plans:view', module: 'Action Plans', description: 'Access Action Plans module' },
  { key: 'action_plans:manage', module: 'Action Plans', description: 'Create and manage corrective action plans' },
  { key: 'users:manage', module: 'System Administration', description: 'Create and manage user accounts' },
  { key: 'roles:manage', module: 'System Administration', description: 'Configure roles and permissions' },
];

// Provisional role definitions — configurable by administrators until client confirms final hierarchy.
const PROVISIONAL_ROLES = [
  {
    name: 'ADMIN',
    description: 'System administrator with full platform access and user/role configuration',
    isSystem: true,
    permissionKeys: PERMISSIONS_CATALOG.map((p) => p.key),
  },
  {
    name: 'CARE_MANAGER',
    description: 'Provisional service manager overseeing care, workforce, and compliance',
    isSystem: false,
    permissionKeys: [
      'dashboard:view',
      'hr:view',
      'staff_records:view',
      'staff_records:manage',
      'recruitment:view',
      'recruitment:manage',
      'training:view',
      'training:manage',
      'compliance:view',
      'compliance:manage',
      'policies:view',
      'policies:manage',
      'policies:acknowledge',
      'audits:view',
      'audits:manage',
      'service_users:view',
      'service_users:create',
      'service_users:edit',
      'service_users:archive',
      'assignments:manage',
      'care_plans:view',
      'care_plans:create',
      'care_plans:edit',
      'care_plans:review',
      'care_plans:archive',
      'risk_assessments:view',
      'risk_assessments:create',
      'risk_assessments:edit',
      'risk_assessments:archive',
      'daily_care_notes:view',
      'daily_care_notes:create',
      'daily_care_notes:amend',
      'medication_records:view',
      'medication_records:manage',
      'medication_records:administer',
      'medication_records:correct',
      'action_plans:view',
      'action_plans:manage',
    ],
  },
  {
    name: 'NURSE',
    description: 'Provisional clinical role for service user viewing, care planning, risk assessments, daily notes, and MAR',
    isSystem: false,
    permissionKeys: [
      'dashboard:view',
      'service_users:view',
      'care_plans:view',
      'care_plans:create',
      'care_plans:edit',
      'care_plans:review',
      'risk_assessments:view',
      'risk_assessments:create',
      'risk_assessments:edit',
      'daily_care_notes:view',
      'daily_care_notes:create',
      'daily_care_notes:amend',
      'medication_records:view',
      'medication_records:manage',
      'medication_records:administer',
      'medication_records:correct',
      'policies:acknowledge',
    ],
  },
  {
    name: 'CARE_WORKER',
    description: 'Care staff: view all service user profiles; care plans and daily notes for assigned service users',
    isSystem: false,
    permissionKeys: [
      'dashboard:view',
      'service_users:view',
      'care_plans:view',
      'daily_care_notes:view',
      'daily_care_notes:create',
      'daily_care_notes:amend',
      'policies:acknowledge',
    ],
  },
];

async function main() {
  const permissionMap = new Map();
  for (const perm of PERMISSIONS_CATALOG) {
    const record = await prisma.permission.upsert({
      where: { key: perm.key },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
    permissionMap.set(perm.key, record.id);
  }

  const roleMap = new Map();
  for (const roleDef of PROVISIONAL_ROLES) {
    const role = await prisma.role.upsert({
      where: { name: roleDef.name },
      update: { description: roleDef.description, isSystem: roleDef.isSystem },
      create: {
        name: roleDef.name,
        description: roleDef.description,
        isSystem: roleDef.isSystem,
      },
    });
    roleMap.set(roleDef.name, role.id);

    const targetPermissionIds = roleDef.permissionKeys
      .map((permKey) => permissionMap.get(permKey))
      .filter(Boolean);

    const existingPermCount = await prisma.rolePermission.count({
      where: { roleId: role.id },
    });

    if (process.env.SEED_RESET_ROLES === 'true' || existingPermCount === 0) {
      if (process.env.SEED_RESET_ROLES === 'true') {
        await prisma.rolePermission.deleteMany({
          where: {
            roleId: role.id,
            permissionId: { notIn: targetPermissionIds },
          },
        });
      }

      for (const permissionId of targetPermissionIds) {
        await prisma.rolePermission.upsert({
          where: {
            roleId_permissionId: {
              roleId: role.id,
              permissionId,
            },
          },
          update: {},
          create: {
            roleId: role.id,
            permissionId,
          },
        });
      }
    } else {
      console.log(`Preserved custom permissions for role ${roleDef.name} (set SEED_RESET_ROLES=true to reset).`);
    }
  }

  const adminEmail = process.env.ADMIN_SEED_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_SEED_PASSWORD;

  if (adminEmail && adminPassword) {
    if (adminPassword.length < 12) {
      throw new Error('ADMIN_SEED_PASSWORD must be at least 12 characters long.');
    }
    const adminRoleId = roleMap.get('ADMIN');
    const passwordHash = await bcrypt.hash(adminPassword, 12);

    await prisma.user.upsert({
      where: { email: adminEmail },
      update: {},
      create: {
        email: adminEmail,
        passwordHash,
        firstName: 'System',
        lastName: 'Administrator',
        isActive: true,
        roleId: adminRoleId,
      },
    });
    console.log(`Initial system administrator ensured for ${adminEmail}.`);
  } else {
    console.log('Skipped initial admin user seed (set ADMIN_SEED_EMAIL and ADMIN_SEED_PASSWORD in .env to create one).');
  }

  // 4. Seed 4 role-based demo users ONLY in non-production environments when demo env variables are provided
  if (process.env.NODE_ENV === 'production') {
    console.log('Skipped role-based demo user seeds in production.');
  } else {
    const demoAccounts = [
      {
        roleName: 'ADMIN',
        email: process.env.DEMO_ADMIN_EMAIL?.trim().toLowerCase(),
        password: process.env.DEMO_ADMIN_PASSWORD || process.env.DEMO_USER_PASSWORD,
        firstName: 'Demo',
        lastName: 'Admin',
      },
      {
        roleName: 'CARE_MANAGER',
        email: process.env.DEMO_CARE_MANAGER_EMAIL?.trim().toLowerCase(),
        password: process.env.DEMO_CARE_MANAGER_PASSWORD || process.env.DEMO_USER_PASSWORD,
        firstName: 'Demo',
        lastName: 'Care Manager',
      },
      {
        roleName: 'NURSE',
        email: process.env.DEMO_NURSE_EMAIL?.trim().toLowerCase(),
        password: process.env.DEMO_NURSE_PASSWORD || process.env.DEMO_USER_PASSWORD,
        firstName: 'Demo',
        lastName: 'Nurse',
      },
      {
        roleName: 'CARE_WORKER',
        email: process.env.DEMO_CARE_WORKER_EMAIL?.trim().toLowerCase(),
        password: process.env.DEMO_CARE_WORKER_PASSWORD || process.env.DEMO_USER_PASSWORD,
        firstName: 'Demo',
        lastName: 'Care Worker',
      },
    ];

    let seededDemoCount = 0;
    for (const demo of demoAccounts) {
      if (!demo.email || !demo.password) {
        continue;
      }
      if (demo.password.length < 12) {
        throw new Error(`Demo password for ${demo.roleName} must be at least 12 characters long.`);
      }
      const roleId = roleMap.get(demo.roleName);
      const passwordHash = await bcrypt.hash(demo.password, 12);

      await prisma.user.upsert({
        where: { email: demo.email },
        update: {
          passwordHash,
          firstName: demo.firstName,
          lastName: demo.lastName,
          isActive: true,
          roleId,
        },
        create: {
          email: demo.email,
          passwordHash,
          firstName: demo.firstName,
          lastName: demo.lastName,
          isActive: true,
          roleId,
        },
      });
      seededDemoCount++;
      console.log(`Role-based demo user ensured for ${demo.roleName} (${demo.email}).`);
    }

    if (seededDemoCount === 0) {
      console.log('Skipped role-based demo user seeds (set DEMO_*_EMAIL and DEMO_USER_PASSWORD in .env to create them).');
    }
  }

  console.log('Seeded permissions and provisional roles.');
}

main()
  .catch((error) => {
    console.error('Seed error:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
