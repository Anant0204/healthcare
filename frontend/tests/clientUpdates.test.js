import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getRiskResult, riskLevelLabel } from '../src/utils/riskMatrix.js';
import { buildStatement } from '../src/utils/financeStatement.js';

describe('getRiskResult', () => {
  it('reads the level from the matrix box, not from the score', () => {
    assert.deepEqual(getRiskResult(2, 2), { score: 4, level: 'LOW' });
    assert.deepEqual(getRiskResult(4, 1), { score: 4, level: 'LOW_MEDIUM' });
    assert.deepEqual(getRiskResult(4, 2), { score: 8, level: 'MEDIUM_HIGH' });
    assert.deepEqual(getRiskResult(2, 4), { score: 8, level: 'LOW_MEDIUM' });
    assert.deepEqual(getRiskResult('5', '5'), { score: 25, level: 'HIGH' });
  });

  it('gives nothing until both scores are chosen', () => {
    assert.equal(getRiskResult('', 3), null);
    assert.equal(getRiskResult(3, ''), null);
    assert.equal(getRiskResult(6, 1), null);
  });

  it('still names the older levels', () => {
    assert.equal(riskLevelLabel('MEDIUM'), 'Medium');
    assert.equal(riskLevelLabel('LOW_MEDIUM'), 'Low / Medium');
  });
});

describe('buildStatement', () => {
  const entries = [
    { entryDate: '2026-11-30T00:00:00.000Z', type: 'IN', amount: 100, runningBalance: 100 },
    { entryDate: '2026-12-01T00:00:00.000Z', type: 'OUT', amount: 30.1, runningBalance: 69.9 },
    { entryDate: '2026-12-31T00:00:00.000Z', type: 'IN', amount: 10.2, runningBalance: 80.1 },
    { entryDate: '2027-01-01T00:00:00.000Z', type: 'OUT', amount: 5, runningBalance: 75.1 },
  ];

  it('carries the opening balance in and includes both end dates', () => {
    const s = buildStatement(entries, '2026-12-01', '2026-12-31');
    assert.equal(s.rows.length, 2);
    assert.equal(s.opening, 100);
    assert.equal(s.totalIn, 10.2);
    assert.equal(s.totalOut, 30.1);
    assert.equal(s.closing, 80.1);
  });

  it('covers the whole account when no dates are chosen', () => {
    const s = buildStatement(entries);
    assert.equal(s.opening, 0);
    assert.equal(s.closing, 75.1);
  });

  it('keeps the balance when the period has no entries', () => {
    const s = buildStatement(entries, '2027-02-01');
    assert.deepEqual([s.rows.length, s.opening, s.closing], [0, 75.1, 75.1]);
  });
});
