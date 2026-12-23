import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getVisibleSidebarMenus } from '../../frontend/src/utils/navigation.js';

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

function makeHasPermission(roleName) {
  const set = new Set(ROLE_PERMISSIONS[roleName]);
  return (key) => set.has(key);
}

describe('Role-Based Sidebar Visibility', () => {
  it('ADMIN sees all 11 main menus and all submenus', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission('ADMIN'));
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
    assert.equal(menus.find((m) => m.id === 'staff-hr').children.length, 6);
    assert.equal(menus.find((m) => m.id === 'care-plans-risk').children.length, 2);
    assert.equal(menus.find((m) => m.id === 'care').path, '/care');
    assert.equal(menus.find((m) => m.id === 'compliance-governance').children.length, 10);
  });

  it('CARE_MANAGER sees all 12 main menus without Admin permissions', () => {
    const hasPerm = makeHasPermission('CARE_MANAGER');
    const menus = getVisibleSidebarMenus(hasPerm);
    assert.equal(menus.length, 12);
    assert.equal(hasPerm('users:manage'), false);
    assert.equal(hasPerm('roles:manage'), false);
  });

  it('NURSE sees the 11 assigned main menus (including My Supervisions, Key Worker Reports, Family Hub, Care, and Policies)', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission('NURSE'));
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
      menus.find((m) => m.id === 'care-plans-risk').children.map((c) => c.name),
      ['Care Plans', 'Risk Assessments']
    );
    assert.deepEqual(
      menus.find((m) => m.id === 'compliance-governance').children.map((c) => c.name),
      ['Policies']
    );
  });

  it('CARE_WORKER sees the 9 main menus (Service Users, no Family Hub) (including My Supervisions, Key Worker Reports, Care and Policies)', () => {
    const menus = getVisibleSidebarMenus(makeHasPermission('CARE_WORKER'), 'CARE_WORKER');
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
});

