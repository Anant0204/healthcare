import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  STAFF_DASHBOARD_TILES,
  MANAGER_DASHBOARD_TILES,
  getVisibleDashboardTiles,
  getVisibleManagerTiles,
} from '../src/utils/dashboardTiles.js';

describe('Staff Dashboard 18-Tile Configuration & Role Visibility', () => {
  it('defines the exact 18 client-requested tiles with unique routes', () => {
    assert.equal(STAFF_DASHBOARD_TILES.length, 18);
    const paths = new Set(STAFF_DASHBOARD_TILES.map((t) => t.path));
    assert.equal(paths.size, 18);
  });

  it('CARE_WORKER sees operational tiles including Daily Notes, Care Plans and Service User Information, but no manager tiles (no Family Hub)', () => {
    const perms = new Set(['dashboard:view', 'service_users:view', 'care_plans:view', 'daily_care_notes:view', 'policies:acknowledge']);
    const hasPerm = (p) => perms.has(p);
    const visible = getVisibleDashboardTiles(hasPerm);
    assert.equal(visible.some((t) => t.id === 'food-nutrition'), true);
    assert.equal(visible.some((t) => t.id === 'daily-notes'), true);
    assert.equal(visible.some((t) => t.id === 'service-user-info'), true);
    assert.equal(visible.some((t) => t.id === 'medication-mar'), false);
    assert.equal(getVisibleManagerTiles(hasPerm, 'CARE_WORKER').length, 0);
  });

  it('ADMIN sees all 18 care tiles and all 6 manager tiles (including Family Hub)', () => {
    assert.equal(getVisibleDashboardTiles(() => true).length, 18);
    assert.equal(MANAGER_DASHBOARD_TILES.length, 6);
    assert.equal(getVisibleManagerTiles(() => true).length, 6);
  });

  it('NURSE sees only Family Hub in manager tiles (via service_users:view)', () => {
    const perms = new Set(['dashboard:view', 'service_users:view', 'care_plans:view', 'medication_records:view']);
    const mgr = getVisibleManagerTiles((p) => perms.has(p));
    assert.equal(mgr.length, 1);
    assert.equal(mgr[0].id, 'mgr-family-hub');
  });
});
