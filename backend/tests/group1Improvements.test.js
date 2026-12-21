import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getFluidIntakeReport } from '../src/services/reportService.js';
import { listComplianceRecords } from '../src/services/complianceService.js';
import { listComplianceQuerySchema } from '../src/validators/complianceValidators.js';
import { listAdministrations } from '../src/services/medicationService.js';
import { listAdministrationsQuerySchema } from '../src/validators/medicationValidators.js';

describe('Group 1 Backend Improvements', () => {
  describe('Fluid intake report', () => {
    it('groups records by Europe/London day and includes empty days', async () => {
      const prisma = {
        foodNutritionRecord: {
          findMany: async () => [
            { fluidMl: 250, recordedAt: new Date('2026-12-10T09:00:00.000Z') },
            { fluidMl: 300, recordedAt: new Date('2026-12-10T14:00:00.000Z') },
            { fluidMl: 500, recordedAt: new Date('2026-12-12T11:30:00.000Z') },
          ],
        },
      };

      const adminActor = { id: 'u1', role: { name: 'ADMIN' }, permissions: ['service_users:view'] };
      const res = await getFluidIntakeReport(
        { serviceUserId: '11111111-1111-1111-1111-111111111111', from: '2026-12-10', to: '2026-12-12' },
        adminActor,
        prisma
      );

      assert.equal(res.totalMl, 1050);
      assert.equal(res.averageMl, 350);
      assert.deepEqual(res.days, [
        { date: '2026-12-10', totalMl: 550, entries: 2 },
        { date: '2026-12-11', totalMl: 0, entries: 0 },
        { date: '2026-12-12', totalMl: 500, entries: 1 },
      ]);
    });

    it('rejects ranges larger than 92 days with 400', async () => {
      const prisma = { foodNutritionRecord: { findMany: async () => [] } };
      const adminActor = { id: 'u1', role: { name: 'ADMIN' }, permissions: ['service_users:view'] };

      await assert.rejects(
        () =>
          getFluidIntakeReport(
            { serviceUserId: '11111111-1111-1111-1111-111111111111', from: '2026-01-01', to: '2026-04-05' },
            adminActor,
            prisma
          ),
        (err) => err.statusCode === 400 && /92 days/i.test(err.message)
      );
    });

    it('blocks a care worker from accessing an unassigned service user', async () => {
      const prisma = {
        serviceUserAssignment: { findFirst: async () => null },
        foodNutritionRecord: { findMany: async () => [] },
      };
      const workerActor = { id: 'w1', role: { name: 'CARE_WORKER' }, permissions: ['daily_care_notes:view'] };

      await assert.rejects(
        () =>
          getFluidIntakeReport(
            { serviceUserId: '11111111-1111-1111-1111-111111111111', from: '2026-12-10', to: '2026-12-12' },
            workerActor,
            prisma
          ),
        (err) => err.statusCode === 403 && err.code === 'FORBIDDEN'
      );
    });
  });

  describe('Compliance category & other filters', () => {
    it('applies exact case-insensitive category filter and other=true exclusion', async () => {
      const capturedWheres = [];
      const prisma = {
        complianceRecord: {
          findMany: async ({ where }) => {
            capturedWheres.push(where);
            return [];
          },
          count: async () => 0,
        },
      };

      const q1 = listComplianceQuerySchema.parse({ category: 'Complaints' });
      await listComplianceRecords(q1, prisma);
      assert.deepEqual(capturedWheres[0].category, { equals: 'Complaints', mode: 'insensitive' });

      const q2 = listComplianceQuerySchema.parse({ other: 'true' });
      await listComplianceRecords(q2, prisma);
      assert.equal(capturedWheres[1].AND.length, 3);
    });
  });

  describe('Medication administrations date range filter', () => {
    it('accepts from/to and rejects ranges exceeding 31 days', async () => {
      let capturedWhere = null;
      const prisma = {
        medicationAdministration: {
          findMany: async ({ where }) => {
            capturedWhere = where;
            return [];
          },
          count: async () => 0,
        },
      };
      const adminActor = { id: 'u1', role: { name: 'ADMIN' }, permissions: ['service_users:view'] };

      const q = listAdministrationsQuerySchema.parse({
        serviceUserId: '11111111-1111-1111-1111-111111111111',
        from: '2026-12-14',
        to: '2026-12-21',
        limit: '200',
      });
      await listAdministrations(q, adminActor, prisma);
      assert.equal(capturedWhere.serviceUserId, '11111111-1111-1111-1111-111111111111');
      assert.ok(capturedWhere.administeredAt.gte instanceof Date);
      assert.ok(capturedWhere.administeredAt.lte instanceof Date);

      const qTooLong = listAdministrationsQuerySchema.parse({
        from: '2026-11-01',
        to: '2026-12-21',
      });
      await assert.rejects(
        () => listAdministrations(qTooLong, adminActor, prisma),
        (err) => err.statusCode === 400 && /31 days/i.test(err.message)
      );
    });
  });
});
