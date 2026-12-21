import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createFinanceEntry, listFinanceEntries } from '../src/services/financeService.js';
import { createFinanceEntrySchema } from '../src/validators/financeValidators.js';
import { requirePermissions } from '../src/middleware/auth.js';

const SU_FIXTURE = {
  id: '11111111-1111-1111-1111-111111111111',
  referenceCode: 'SU-FIN-01',
  firstName: 'Test',
  lastName: 'Client',
  dateOfBirth: new Date('1980-01-01T00:00:00.000Z'),
  addressLine1: '10 High Street',
  city: 'London',
  postcode: 'SW1A 1AA',
  emergencyContactName: 'Jane Doe',
  emergencyContactPhone: '07123456789',
  emergencyContactRel: 'Sister',
};

describe('Round 2B Finance Log', () => {
  it('computes running balances (IN 100, OUT 30, IN 10 -> 100/70/80) and keeps service vs client separate', async () => {
    const store = [];
    const prisma = {
      serviceUser: {
        findUnique: async ({ where }) => (where.id === SU_FIXTURE.id ? SU_FIXTURE : null),
      },
      financeEntry: {
        create: async ({ data }) => {
          const row = {
            id: `fin-${store.length + 1}`,
            ...data,
            createdAt: new Date(Date.now() + store.length * 1000),
            createdBy: { id: data.createdById, firstName: 'Admin', lastName: 'User' },
          };
          store.push(row);
          return row;
        },
        findMany: async ({ where }) =>
          store
            .filter((r) => r.serviceUserId === where.serviceUserId)
            .sort((a, b) => a.entryDate - b.entryDate || a.createdAt - b.createdAt),
      },
    };

    await createFinanceEntry(
      { serviceUserId: null, entryDate: new Date('2026-12-01'), description: 'Float', type: 'IN', amount: 100 },
      'u1',
      prisma
    );
    await createFinanceEntry(
      { serviceUserId: null, entryDate: new Date('2026-12-02'), description: 'Supplies', type: 'OUT', amount: 30 },
      'u1',
      prisma
    );
    await createFinanceEntry(
      { serviceUserId: null, entryDate: new Date('2026-12-03'), description: 'Refund', type: 'IN', amount: 10 },
      'u1',
      prisma
    );
    await createFinanceEntry(
      { serviceUserId: SU_FIXTURE.id, entryDate: new Date('2026-12-03'), description: 'Client allowance', type: 'IN', amount: 50 },
      'u1',
      prisma
    );

    const serviceRes = await listFinanceEntries({}, prisma);
    assert.equal(serviceRes.currentBalance, 80);
    assert.deepEqual(
      serviceRes.entries.map((e) => e.runningBalance),
      [100, 70, 80]
    );

    const clientRes = await listFinanceEntries({ serviceUserId: SU_FIXTURE.id }, prisma);
    assert.equal(clientRes.currentBalance, 50);
    assert.equal(clientRes.entries.length, 1);
  });

  it('rejects amount 0 with validation error and blocks missing compliance:manage permission with 403', async () => {
    const parsed = createFinanceEntrySchema.safeParse({
      entryDate: '2026-12-21',
      description: 'Zero test',
      type: 'IN',
      amount: 0,
    });
    assert.equal(parsed.success, false);

    const middleware = requirePermissions('compliance:manage');
    let nextErr = null;
    middleware({ user: { permissions: ['compliance:view'] } }, {}, (err) => {
      nextErr = err;
    });
    assert.equal(nextErr.statusCode, 403);
    assert.equal(nextErr.code, 'FORBIDDEN');
  });
});
