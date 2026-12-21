import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getActionAgeInfo } from '../src/utils/actionAge.js';

describe('getActionAgeInfo', () => {
  it('returns "Opened today" and neutral variant when created today', () => {
    const now = new Date('2026-12-21T15:30:00.000Z');
    const info = getActionAgeInfo(
      {
        createdAt: '2026-12-21T08:00:00.000Z',
        dueDate: '2026-12-28',
        status: 'OPEN',
      },
      now
    );
    assert.equal(info.daysOpen, 0);
    assert.equal(info.overdue, false);
    assert.equal(info.label, 'Opened today');
    assert.equal(info.variant, 'neutral');
  });

  it('uses completedAt when status is COMPLETED', () => {
    const now = new Date('2026-12-21T12:00:00.000Z');
    const info = getActionAgeInfo(
      {
        createdAt: '2026-12-01T09:00:00.000Z',
        completedAt: '2026-12-05T17:00:00.000Z',
        dueDate: '2026-12-03',
        status: 'COMPLETED',
      },
      now
    );
    assert.equal(info.daysOpen, 4);
    assert.equal(info.overdue, false);
    assert.equal(info.label, 'Closed after 4 days');
    assert.equal(info.variant, 'neutral');
  });

  it('marks open action as overdue and danger when dueDate is before today', () => {
    const now = new Date('2026-12-21T10:00:00.000Z');
    const info = getActionAgeInfo(
      {
        createdAt: '2026-12-15T10:00:00.000Z',
        dueDate: '2026-12-20',
        status: 'IN_PROGRESS',
      },
      now
    );
    assert.equal(info.daysOpen, 6);
    assert.equal(info.overdue, true);
    assert.equal(info.label, 'Open 6 days');
    assert.equal(info.variant, 'danger');
  });

  it('calculates whole days accurately across a month boundary and amber/red thresholds', () => {
    const now = new Date('2026-12-05T01:00:00.000Z');
    const amber = getActionAgeInfo(
      {
        createdAt: '2026-11-20T23:00:00.000Z',
        dueDate: '2026-12-20',
        status: 'OPEN',
      },
      now
    );
    assert.equal(amber.daysOpen, 15);
    assert.equal(amber.overdue, false);
    assert.equal(amber.label, 'Open 15 days');
    assert.equal(amber.variant, 'warning');

    const red = getActionAgeInfo(
      {
        createdAt: '2026-11-01T12:00:00.000Z',
        dueDate: '2026-12-20',
        status: 'OPEN',
      },
      now
    );
    assert.equal(red.daysOpen, 34);
    assert.equal(red.variant, 'danger');
  });
});
