import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { STAFF_DASHBOARD_TILES, getVisibleDashboardTiles } from '../src/utils/dashboardTiles.js';

describe('Staff Dashboard 18-Tile Configuration & Role Visibility', () => {
  it('defines the exact 18 client-requested tiles with unique routes', () => {
    assert.equal(STAFF_DASHBOARD_TILES.length, 18);
    const paths = new Set(STAFF_DASHBOARD_TILES.map((t) => t.path));
    assert.equal(paths.size, 18);
  });

  it('CARE_WORKER sees operational tiles including Daily Notes & Care Plans, excluding Service Users directory', () => {
    const perms = new Set(['dashboard:view', 'care_plans:view', 'daily_care_notes:view', 'policies:acknowledge']);
    const visible = getVisibleDashboardTiles((p) => perms.has(p));
    assert.equal(visible.some((t) => t.id === 'food-nutrition'), true);
    assert.equal(visible.some((t) => t.id === 'daily-notes'), true);
    assert.equal(visible.some((t) => t.id === 'service-user-info'), false);
    assert.equal(visible.some((t) => t.id === 'medication-mar'), false);
  });

  it('ADMIN sees all 18 tiles', () => {
    const visible = getVisibleDashboardTiles(() => true);
    assert.equal(visible.length, 18);
  });
});
