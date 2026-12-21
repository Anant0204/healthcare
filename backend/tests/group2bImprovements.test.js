import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  archiveServiceUserDiagnosis,
  createServiceUserDiagnosis,
  getServiceUserOverview,
  listServiceUserDiagnoses,
  updateServiceUserDiagnosis,
} from '../src/services/serviceUserService.js';
import { listAttachments } from '../src/services/attachmentService.js';
import {
  completeIncidentDebrief,
  signOffIncident,
  updateIncident,
} from '../src/services/careService.js';
import { createIncidentSchema } from '../src/validators/careValidators.js';
import {
  computeMedicationDueStatus,
  createMedicationReview,
  createStockCount,
  listMedicationReviews,
} from '../src/services/medicationService.js';
import { createStockCountSchema } from '../src/validators/medicationValidators.js';
import medicationRouter from '../src/routes/medicationRoutes.js';

const SU_ID = '11111111-1111-1111-1111-111111111111';
const DIAG_ID = '22222222-2222-2222-2222-222222222222';
const INC_ID = '33333333-3333-3333-3333-333333333333';
const MED_ID = '44444444-4444-4444-4444-444444444444';

describe('Group 2B Backend Improvements', () => {
  describe('Service user diagnoses, overview, and DIAGNOSIS attachments', () => {
    it('supports diagnosis CRUD and lets a care worker view diagnoses of an unassigned service user', async () => {
      const store = [];
      const prisma = {
        serviceUser: { findUnique: async () => ({ id: SU_ID }) },
        serviceUserAssignment: { findFirst: async () => null },
        serviceUserDiagnosis: {
          findMany: async () => store.filter((d) => !d.archivedAt),
          create: async ({ data }) => {
            const row = { id: DIAG_ID, ...data, archivedAt: null };
            store.push(row);
            return row;
          },
          findFirst: async ({ where }) => store.find((d) => d.id === where.id && !d.archivedAt) || null,
          update: async ({ where, data }) => {
            const idx = store.findIndex((d) => d.id === where.id);
            store[idx] = { ...store[idx], ...data };
            return store[idx];
          },
        },
      };

      const adminActor = { id: 'a1', role: { name: 'ADMIN' }, permissions: ['service_users:view', 'service_users:edit'] };
      const workerActor = { id: 'w1', role: { name: 'CARE_WORKER' }, permissions: ['service_users:view'] };

      const created = await createServiceUserDiagnosis(SU_ID, { condition: 'Asthma', status: 'ACTIVE' }, adminActor.id, prisma);
      assert.equal(created.condition, 'Asthma');

      const list = await listServiceUserDiagnoses(SU_ID, adminActor, prisma);
      assert.equal(list.length, 1);

      const updated = await updateServiceUserDiagnosis(SU_ID, DIAG_ID, { status: 'RESOLVED' }, adminActor.id, prisma);
      assert.equal(updated.status, 'RESOLVED');

      const workerList = await listServiceUserDiagnoses(SU_ID, workerActor, prisma);
      assert.equal(workerList.length, 1);

      const archived = await archiveServiceUserDiagnosis(SU_ID, DIAG_ID, adminActor.id, prisma);
      assert.ok(archived.archivedAt instanceof Date);
    });

    it('resolves DIAGNOSIS attachment parent serviceUserId from diagnosis', async () => {
      let capturedWhere = null;
      const prisma = {
        serviceUserDiagnosis: {
          findFirst: async () => ({ id: DIAG_ID, serviceUserId: SU_ID }),
        },
        serviceUserAssignment: { findFirst: async () => null },
        attachment: {
          findMany: async ({ where }) => {
            capturedWhere = where;
            return [];
          },
        },
      };
      const workerActor = { id: 'w1', role: { name: 'CARE_WORKER' }, permissions: ['service_users:view'] };

      // Care workers can view diagnosis documents of any service user profile.
      await listAttachments({ entityType: 'DIAGNOSIS', entityId: DIAG_ID }, workerActor, prisma);
      assert.equal(capturedWhere.entityType, 'DIAGNOSIS');
      capturedWhere = null;

      const adminActor = { id: 'a1', role: { name: 'ADMIN' }, permissions: ['service_users:view'] };
      await listAttachments({ entityType: 'DIAGNOSIS', entityId: DIAG_ID }, adminActor, prisma);
      assert.equal(capturedWhere.entityType, 'DIAGNOSIS');
      assert.equal(capturedWhere.entityId, DIAG_ID);
    });

    it('returns last 5 incidents and notes in service user overview, also for a care worker', async () => {
      const incidentArgs = [];
      const noteArgs = [];
      const prisma = {
        serviceUser: { findUnique: async () => ({ id: SU_ID }) },
        serviceUserAssignment: { findFirst: async () => null },
        medicationRecord: { findMany: async () => [] },
        incidentReport: {
          findMany: async (args) => {
            incidentArgs.push(args);
            return [{ id: 'i1', title: 'Fall' }];
          },
        },
        dailyCareNote: {
          findMany: async (args) => {
            noteArgs.push(args);
            return [{ id: 'n1', noteText: 'Settled' }];
          },
        },
      };

      const workerActor = { id: 'w1', role: { name: 'CARE_WORKER' }, permissions: ['service_users:view'] };
      const workerOv = await getServiceUserOverview(SU_ID, workerActor, prisma);
      assert.equal(workerOv.recentIncidents.length, 1);

      const adminActor = { id: 'a1', role: { name: 'ADMIN' }, permissions: ['service_users:view'] };
      const ov = await getServiceUserOverview(SU_ID, adminActor, prisma);
      assert.equal(incidentArgs[0].take, 5);
      assert.equal(noteArgs[0].take, 5);
      assert.equal(ov.recentIncidents.length, 1);
      assert.equal(ov.recentNotes.length, 1);
    });
  });

  describe('Incidents: types, debrief, and manager sign-off', () => {
    it('rejects incident creation without at least one incidentType', () => {
      const parsed = createIncidentSchema.safeParse({
        serviceUserId: SU_ID,
        category: 'INCIDENT',
        incidentTypes: [],
        title: 'Slip in hallway',
        description: 'Service user slipped near lounge.',
      });
      assert.equal(parsed.success, false);
    });

    it('enforces debrief before sign-off and locks signed-off incidents with 409', async () => {
      let row = { id: INC_ID, serviceUserId: SU_ID, debriefAt: null, signedOffAt: null, status: 'OPEN' };
      const prisma = {
        incidentReport: {
          findUnique: async () => row,
          update: async ({ data }) => {
            row = { ...row, ...data };
            return row;
          },
        },
      };
      const adminActor = { id: 'a1', role: { name: 'ADMIN' }, permissions: ['service_users:view', 'care_plans:review'] };

      await assert.rejects(
        () => signOffIncident(INC_ID, { managementFeedback: 'Reviewed and approved.' }, adminActor, prisma),
        (err) => err.statusCode === 400 && err.code === 'DEBRIEF_REQUIRED'
      );

      const debriefed = await completeIncidentDebrief(
        INC_ID,
        { debriefNotes: 'Staff responded promptly.', debriefLearning: 'Check floor mats.' },
        adminActor,
        prisma
      );
      assert.ok(debriefed.debriefAt instanceof Date);

      const signed = await signOffIncident(
        INC_ID,
        { managementFeedback: 'Good immediate response and learning documented.' },
        adminActor,
        prisma
      );
      assert.equal(signed.status, 'CLOSED');
      assert.ok(signed.signedOffAt instanceof Date);

      await assert.rejects(
        () => updateIncident(INC_ID, { followUpActions: 'Try edit' }, adminActor, prisma),
        (err) => err.statusCode === 409 && err.code === 'INCIDENT_SIGNED_OFF'
      );
    });
  });

  describe('MAR stock counts and medication reviews', () => {
    it('rejects stock count discrepancy without note and computes due statuses accurately', async () => {
      const badParsed = createStockCountSchema.safeParse({
        quantityCounted: 10,
        quantityExpected: 12,
        discrepancyNote: '',
        nextCountDue: '2026-12-28',
      });
      assert.equal(badParsed.success, false);

      const prisma = {
        medicationRecord: { findUnique: async () => ({ id: MED_ID, serviceUserId: SU_ID }) },
      };
      const adminActor = { id: 'a1', role: { name: 'ADMIN' }, permissions: ['service_users:view'] };

      await assert.rejects(
        () =>
          createStockCount(
            MED_ID,
            { quantityCounted: 10, quantityExpected: 12, discrepancyNote: null, nextCountDue: new Date('2026-12-28') },
            adminActor,
            prisma
          ),
        (err) => err.statusCode === 400 && err.code === 'DISCREPANCY_NOTE_REQUIRED'
      );

      const now = new Date('2026-12-21T10:00:00.000Z');
      assert.equal(computeMedicationDueStatus(null, null, now).stockCountStatus, 'OVERDUE');
      assert.equal(
        computeMedicationDueStatus({ nextCountDue: '2026-12-21T00:00:00.000Z' }, null, now).stockCountStatus,
        'DUE'
      );
      assert.equal(
        computeMedicationDueStatus(
          { nextCountDue: '2026-12-28T00:00:00.000Z' },
          { nextReviewDate: '2026-12-20T00:00:00.000Z' },
          now
        ).reviewDue,
        true
      );
    });

    it('creates and lists reviews and exposes no update/delete routes for stock counts or reviews', async () => {
      const reviews = [];
      const prisma = {
        medicationRecord: { findUnique: async () => ({ id: MED_ID, serviceUserId: SU_ID }) },
        medicationReview: {
          create: async ({ data }) => {
            const row = { id: 'r1', ...data };
            reviews.push(row);
            return row;
          },
          findMany: async () => reviews,
        },
      };
      const adminActor = { id: 'a1', role: { name: 'ADMIN' }, permissions: ['service_users:view'] };

      const created = await createMedicationReview(
        MED_ID,
        { outcome: 'CONTINUE', notes: 'Effective and well tolerated.', nextReviewDate: new Date('2027-01-21') },
        adminActor,
        prisma
      );
      assert.equal(created.outcome, 'CONTINUE');

      const listed = await listMedicationReviews(MED_ID, adminActor, prisma);
      assert.equal(listed.length, 1);

      const routeLayers = medicationRouter.stack.filter((l) => l.route).map((l) => ({
        path: l.route.path,
        methods: Object.keys(l.route.methods),
      }));
      for (const layer of routeLayers) {
        if (layer.path.includes('stock-counts') || layer.path.includes('reviews')) {
          assert.equal(layer.methods.includes('patch'), false);
          assert.equal(layer.methods.includes('put'), false);
          assert.equal(layer.methods.includes('delete'), false);
        }
      }
    });
  });
});
