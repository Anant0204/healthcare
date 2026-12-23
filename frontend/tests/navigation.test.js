import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getVisibleSidebarMenus } from '../src/utils/navigation.js';

const ROLE_PERMISSIONS = {
  ADMIN: [
    'dashboard:view',
    'hr:view',
    'staff_records:view',
    'staff_records:manage',
    'recruitment:view',
    'training:view',
    'compliance:view',
    'policies:view',
    'policies:manage',
    'policies:acknowledge',
    'audits:view',
    'service_users:view',
    'care_plans:view',
    'risk_assessments:view',
    'daily_care_notes:view',
    'medication_records:view',
    'action_plans:view',
    'users:manage',
    'roles:manage',
  ],
  CARE_MANAGER: [
    'dashboard:view',
    'hr:view',
    'staff_records:view',
    'staff_records:manage',
    'recruitment:view',
    'training:view',
    'compliance:view',
    'policies:view',
    'policies:manage',
    'policies:acknowledge',
    'audits:view',
    'service_users:view',
    'care_plans:view',
    'risk_assessments:view',
    'daily_care_notes:view',
    'medication_records:view',
    'action_plans:view',
  ],
  NURSE: [
    'dashboard:view',
    'service_users:view',
    'care_plans:view',
    'risk_assessments:view',
    'daily_care_notes:view',
    'medication_records:view',
    'policies:acknowledge',
  ],
  CARE_WORKER: [
    'dashboard:view',
    'service_users:view',
    'care_plans:view',
    'daily_care_notes:view',
    'policies:acknowledge',
  ],
};

function makeHasPermission(permissions) {
  const set = new Set(permissions);
  return (key) => set.has(key);
}

describe('Sidebar Navigation Permission Matching', () => {
  it('ADMIN sees all 11 main menus and all submenus including Family Hub, Care, and Policies', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.ADMIN));
    assert.deepEqual(
      menus.map((m) => m.name),
      [
        'Dashboard',
        'Staff & HR',
        'Staff Forum',
        'Service Users',
        'Family Hub',
        'Care Plans & Risk',
        'Daily Care Notes',
        'Key Worker Reports',
        'Care',
        'Medication (MAR)',
        'Compliance & Governance',
        'Reports',
      ]
    );
    assert.equal(menus.find((m) => m.id === 'care').path, '/care');
    assert.equal(menus.find((m) => m.id === 'staff-hr').children.length, 6);
    assert.equal(menus.find((m) => m.id === 'compliance-governance').children.length, 10);
  });

  it('CARE_MANAGER sees all 12 main menus including Family Hub, Care, Key Worker Reports, and Policies without Admin permissions', () => {
    const hasPerm = makeHasPermission(ROLE_PERMISSIONS.CARE_MANAGER);
    const menus = getVisibleSidebarMenus(hasPerm);
    assert.equal(menus.length, 12);
    assert.ok(
      menus
        .find((m) => m.id === 'compliance-governance')
        .children.some((c) => c.id === 'policies')
    );
    assert.equal(hasPerm('users:manage'), false);
    assert.equal(hasPerm('roles:manage'), false);
  });

  it('NURSE sees 11 main menus including Staff & HR (My Supervisions), Family Hub, Care, Key Worker Reports, and Policies', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.NURSE));
    assert.deepEqual(
      menus.map((m) => m.name),
      [
        'Dashboard',
        'Staff & HR',
        'Staff Forum',
        'Service Users',
        'Family Hub',
        'Care Plans & Risk',
        'Daily Care Notes',
        'Key Worker Reports',
        'Care',
        'Medication (MAR)',
        'Compliance & Governance',
      ]
    );
    assert.deepEqual(
      menus.find((m) => m.id === 'compliance-governance').children.map((c) => c.name),
      ['Policies']
    );
  });

  it('CARE_WORKER sees 9 main menus (Service Users, no Family Hub) including My Supervisions, Key Worker Reports, Care and Policies', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.CARE_WORKER), 'CARE_WORKER');
    assert.deepEqual(
      menus.map((m) => m.name),
      [
        'Dashboard',
        'Staff & HR',
        'Staff Forum',
        'Service Users',
        'Care Plans & Risk',
        'Daily Care Notes',
        'Key Worker Reports',
        'Care',
        'Compliance & Governance',
      ]
    );
    assert.deepEqual(
      menus.find((m) => m.id === 'care-plans-risk').children.map((c) => c.name),
      ['Care Plans']
    );
    assert.deepEqual(
      menus.find((m) => m.id === 'compliance-governance').children.map((c) => c.name),
      ['Policies']
    );
  });

  it('DEMO accounts inherit their assigned role sidebar visibility (e.g., Care Worker Demo & Nurse Demo)', () => {
    const demoNurseMenus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.NURSE));
    const demoCareWorkerMenus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.CARE_WORKER), 'CARE_WORKER');

    assert.deepEqual(
      demoNurseMenus.find((m) => m.id === 'compliance-governance').children.map((c) => c.id),
      ['policies']
    );
    assert.deepEqual(
      demoCareWorkerMenus.find((m) => m.id === 'compliance-governance').children.map((c) => c.id),
      ['policies']
    );
  });

  it('User with no matching permissions sees only Staff & HR (My Supervisions) and Staff Forum, and policies:manage alone adds Compliance & Governance', () => {
    assert.deepEqual(
      getVisibleSidebarMenus(makeHasPermission([])).map((m) => m.id),
      ['staff-hr', 'staff-forum']
    );

    const manageOnlyMenus = getVisibleSidebarMenus(makeHasPermission(['policies:manage']));
    assert.deepEqual(manageOnlyMenus.map((m) => m.id), ['staff-hr', 'staff-forum', 'compliance-governance']);
    assert.deepEqual(manageOnlyMenus[2].children.map((c) => c.id), ['policies']);
  });

  it('My Supervisions shows only when the login is linked to a staff record', () => {
    const childIds = (user) =>
      getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.ADMIN), 'ADMIN', user)
        .find((m) => m.id === 'staff-hr')
        .children.map((c) => c.id);
    assert.ok(!childIds({ hasStaffProfile: false }).includes('my-supervisions'));
    assert.ok(childIds({ hasStaffProfile: true }).includes('my-supervisions'));
    // Older API without the flag keeps the menu.
    assert.ok(childIds({}).includes('my-supervisions'));
  });
});
