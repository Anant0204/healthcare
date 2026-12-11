import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

dotenv.config();

const prisma = new PrismaClient();

export const PERMISSIONS_CATALOG = [
  { key: 'dashboard:view', module: 'Management Dashboard', description: 'View management dashboard overview' },
  { key: 'hr:view', module: 'HR Management', description: 'Access HR Management module' },
  { key: 'staff_records:view', module: 'Staff Records', description: 'Access Staff Records module' },
  { key: 'recruitment:view', module: 'Recruitment Management', description: 'Access Recruitment Management module' },
  { key: 'training:view', module: 'Training & Development', description: 'Access Training & Development module' },
  { key: 'compliance:view', module: 'Compliance Management', description: 'Access Compliance Management module' },
  { key: 'policies:view', module: 'Policies & Procedures', description: 'Access Policies & Procedures module' },
  { key: 'audits:view', module: 'Audits & Inspections', description: 'Access Audits & Inspections module' },
  { key: 'care_plans:view', module: 'Care Plans', description: 'Access Care Plans module' },
  { key: 'risk_assessments:view', module: 'Risk Assessments', description: 'Access Risk Assessments module' },
  { key: 'daily_care_notes:view', module: 'Daily Care Notes', description: 'Access Daily Care Notes module' },
  { key: 'medication_records:view', module: 'Medication Records (MAR)', description: 'Access Medication Records (MAR) module' },
  { key: 'action_plans:view', module: 'Action Plans', description: 'Access Action Plans module' },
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
      'recruitment:view',
      'training:view',
      'compliance:view',
      'policies:view',
      'audits:view',
      'care_plans:view',
      'risk_assessments:view',
      'daily_care_notes:view',
      'medication_records:view',
      'action_plans:view',
    ],
  },
  {
    name: 'NURSE',
    description: 'Provisional clinical role for care planning, risk assessments, daily notes, and MAR',
    isSystem: false,
    permissionKeys: [
      'dashboard:view',
      'care_plans:view',
      'risk_assessments:view',
      'daily_care_notes:view',
      'medication_records:view',
    ],
  },
  {
    name: 'CARE_WORKER',
    description: 'Provisional care staff role for service users, care plans, and daily notes',
    isSystem: false,
    permissionKeys: [
      'dashboard:view',
      'care_plans:view',
      'daily_care_notes:view',
    ],
  },
  {
    name: 'DEMO',
    description: 'Read-only demonstration role with view access to scoped modules only',
    isSystem: true,
    permissionKeys: PERMISSIONS_CATALOG.filter((p) => p.key.endsWith(':view')).map((p) => p.key),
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

    // Sync role permissions idempotently without removing users or unrelated roles
    await prisma.rolePermission.deleteMany({
      where: {
        roleId: role.id,
        permissionId: { notIn: targetPermissionIds },
      },
    });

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

  // 4. Seed read-only DEMO user ONLY if DEMO_USER_EMAIL and DEMO_USER_PASSWORD are provided
  const demoEmail = process.env.DEMO_USER_EMAIL?.trim().toLowerCase();
  const demoPassword = process.env.DEMO_USER_PASSWORD;

  if (demoEmail && demoPassword) {
    if (demoPassword.length < 12) {
      throw new Error('DEMO_USER_PASSWORD must be at least 12 characters long.');
    }
    const demoRoleId = roleMap.get('DEMO');
    const demoPasswordHash = await bcrypt.hash(demoPassword, 12);

    await prisma.user.upsert({
      where: { email: demoEmail },
      update: {
        passwordHash: demoPasswordHash,
        isActive: true,
        roleId: demoRoleId,
      },
      create: {
        email: demoEmail,
        passwordHash: demoPasswordHash,
        firstName: 'Demo',
        lastName: 'Reviewer',
        isActive: true,
        roleId: demoRoleId,
      },
    });
    console.log(`Read-only DEMO user ensured for ${demoEmail}.`);
  } else {
    console.log('Skipped DEMO user seed (set DEMO_USER_EMAIL and DEMO_USER_PASSWORD in .env to create one).');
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
