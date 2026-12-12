import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getVisibleSidebarMenus } from '../src/utils/navigation.js';

const ROLE_PERMISSIONS = {
  ADMIN: [
    'dashboard:view',
    'hr:view',
    'staff_records:view',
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
  it('ADMIN sees all 8 main menus and all submenus including Policies', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.ADMIN));
    assert.deepEqual(
      menus.map((m) => m.name),
      [
        'Dashboard',
        'Staff & HR',
        'Service Users',
        'Care Plans & Risk',
        'Daily Care Notes',
        'Medication (MAR)',
        'Compliance & Governance',
        'Reports',
      ]
    );
    assert.equal(menus.find((m) => m.id === 'compliance-governance').children.length, 4);
  });

  it('CARE_MANAGER sees all 8 main menus including Policies without Admin permissions', () => {
    const hasPerm = makeHasPermission(ROLE_PERMISSIONS.CARE_MANAGER);
    const menus = getVisibleSidebarMenus(hasPerm);
    assert.equal(menus.length, 8);
    assert.ok(
      menus
        .find((m) => m.id === 'compliance-governance')
        .children.some((c) => c.id === 'policies')
    );
    assert.equal(hasPerm('users:manage'), false);
    assert.equal(hasPerm('roles:manage'), false);
  });

  it('NURSE sees 6 main menus including Compliance & Governance -> Policies only via policies:acknowledge', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.NURSE));
    assert.deepEqual(
      menus.map((m) => m.name),
      [
        'Dashboard',
        'Service Users',
        'Care Plans & Risk',
        'Daily Care Notes',
        'Medication (MAR)',
        'Compliance & Governance',
      ]
    );
    assert.deepEqual(
      menus.find((m) => m.id === 'compliance-governance').children.map((c) => c.name),
      ['Policies']
    );
  });

  it('CARE_WORKER sees 4 main menus including Compliance & Governance -> Policies only via policies:acknowledge', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.CARE_WORKER));
    assert.deepEqual(
      menus.map((m) => m.name),
      [
        'Dashboard',
        'Care Plans & Risk',
        'Daily Care Notes',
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
    const demoCareWorkerMenus = getVisibleSidebarMenus(makeHasPermission(ROLE_PERMISSIONS.CARE_WORKER));

    assert.deepEqual(
      demoNurseMenus.find((m) => m.id === 'compliance-governance').children.map((c) => c.id),
      ['policies']
    );
    assert.deepEqual(
      demoCareWorkerMenus.find((m) => m.id === 'compliance-governance').children.map((c) => c.id),
      ['policies']
    );
  });

  it('User with no matching permissions sees zero menus, and policies:manage alone exposes only Policies', () => {
    assert.deepEqual(getVisibleSidebarMenus(makeHasPermission([])), []);

    const manageOnlyMenus = getVisibleSidebarMenus(makeHasPermission(['policies:manage']));
    assert.deepEqual(manageOnlyMenus.map((m) => m.id), ['compliance-governance']);
    assert.deepEqual(manageOnlyMenus[0].children.map((c) => c.id), ['policies']);
  });
});

