import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import auditRouter from '../src/routes/auditRoutes.js';
import {
  answerAuditQuestion,
  completeAudit,
  computeAuditScores,
  computeNextDueDate,
  createAudit,
  listAuditActionPlans,
  signOffAudit,
  updateAudit,
  updateAuditTemplate,
} from '../src/services/auditService.js';

const AUD_ID = '11111111-1111-1111-1111-111111111111';
const TPL_ID = '22222222-2222-2222-2222-222222222222';
const ANS_1 = '33333333-3333-3333-3333-333333333333';
const ANS_2 = '44444444-4444-4444-4444-444444444444';

describe('Group 3B Audit Builder', () => {
  it('requires audits:manage for template POST and PATCH routes', () => {
    const templateWriteLayers = auditRouter.stack.filter(
      (l) => l.route && l.route.path.startsWith('/templates') && (l.route.methods.post || l.route.methods.patch)
    );
    assert.equal(templateWriteLayers.length, 2);
    for (const layer of templateWriteLayers) {
      assert.ok(layer.route.stack.length >= 3);
    }
  });

  it('snapshots answers on audit creation and template edits do not alter existing audits', async () => {
    let createdAuditData = null;
    const templateStore = {
      id: TPL_ID,
      title: 'Monthly MAR Audit',
      frequency: 'MONTHLY',
      sections: [
        {
          title: 'Storage',
          sortOrder: 0,
          questions: [{ id: 'q1', text: 'Cupboard locked?', sortOrder: 0 }],
        },
      ],
    };

    const prisma = {
      user: { findUnique: async () => ({ id: 'u1', isActive: true }) },
      auditTemplate: {
        findUnique: async () => templateStore,
        update: async ({ data }) => ({ ...templateStore, title: data.title || templateStore.title }),
      },
      auditTemplateSection: { deleteMany: async () => ({ count: 1 }) },
      auditRecord: {
        create: async ({ data }) => {
          createdAuditData = data;
          return { id: AUD_ID, ...data, answers: data.answers.create };
        },
      },
      $transaction: async (fn) => fn(prisma),
    };

    const audit = await createAudit(
      {
        auditRef: 'AUD-101',
        title: 'Dec MAR Audit',
        auditType: 'Medication',
        auditDate: new Date('2026-12-01T00:00:00.000Z'),
        auditorId: 'u1',
        templateId: TPL_ID,
      },
      'u1',
      prisma
    );

    assert.equal(createdAuditData.answers.create.length, 1);
    assert.equal(createdAuditData.answers.create[0].questionText, 'Cupboard locked?');

    await updateAuditTemplate(
      TPL_ID,
      {
        title: 'Updated Template Title',
        sections: [{ title: 'New Section', questions: [{ text: 'Brand new question?' }] }],
      },
      'u2',
      prisma
    );

    assert.equal(audit.answers[0].questionText, 'Cupboard locked?');
  });

  it('requires evidence for NON_COMPLIANT answers and computes scores excluding N/A', async () => {
    const scores = computeAuditScores([
      { sectionTitle: 'Safety', result: 'COMPLIANT' },
      { sectionTitle: 'Safety', result: 'NON_COMPLIANT' },
      { sectionTitle: 'Safety', result: 'NOT_APPLICABLE' },
      { sectionTitle: 'Optional', result: 'NOT_APPLICABLE' },
    ]);
    assert.equal(scores.overall.scorePercent, 50);
    assert.equal(scores.sections[0].scorePercent, 50);
    assert.equal(scores.sections[1].scorePercent, null);

    const prisma = {
      auditRecord: {
        findUnique: async () => ({ id: AUD_ID, status: 'PLANNED', auditorId: 'u1', signedOffAt: null }),
      },
    };
    const actor = { id: 'u1', permissions: ['audits:view'] };

    await assert.rejects(
      () => answerAuditQuestion(AUD_ID, ANS_1, { result: 'NON_COMPLIANT', evidence: '' }, actor, prisma),
      (err) => err.statusCode === 400 && err.code === 'EVIDENCE_REQUIRED'
    );
  });

  it('requires all answers to complete and computes nextDueDate per frequency', async () => {
    const prisma = {
      auditRecord: {
        findUnique: async () => ({
          id: AUD_ID,
          status: 'IN_PROGRESS',
          auditorId: 'u1',
          signedOffAt: null,
          auditDate: new Date('2026-12-01T00:00:00.000Z'),
          frequency: 'MONTHLY',
          answers: [
            { id: ANS_1, sectionTitle: 'S1', result: 'COMPLIANT' },
            { id: ANS_2, sectionTitle: 'S1', result: null },
          ],
        }),
      },
    };
    const actor = { id: 'u1', permissions: ['audits:view'] };

    await assert.rejects(
      () => completeAudit(AUD_ID, actor, prisma),
      (err) => err.statusCode === 400 && err.code === 'UNANSWERED_QUESTIONS'
    );

    assert.equal(
      computeNextDueDate(new Date('2026-12-01T00:00:00.000Z'), 'WEEKLY').toISOString().slice(0, 10),
      '2026-12-08'
    );
    assert.equal(
      computeNextDueDate(new Date('2026-12-01T00:00:00.000Z'), 'MONTHLY').toISOString().slice(0, 10),
      '2027-01-01'
    );
    assert.equal(
      computeNextDueDate(new Date('2026-12-01T00:00:00.000Z'), 'QUARTERLY').toISOString().slice(0, 10),
      '2027-03-01'
    );
    assert.equal(
      computeNextDueDate(new Date('2026-12-01T00:00:00.000Z'), 'SIX_MONTHLY').toISOString().slice(0, 10),
      '2027-06-01'
    );
    assert.equal(
      computeNextDueDate(new Date('2026-12-01T00:00:00.000Z'), 'YEARLY').toISOString().slice(0, 10),
      '2027-12-01'
    );
  });

  it('enforces non-auditor sign-off on COMPLETED audits only and locks edits with 409', async () => {
    let auditRow = { id: AUD_ID, auditorId: 'u1', status: 'IN_PROGRESS', signedOffAt: null, updatedAt: new Date() };
    const prisma = {
      auditRecord: {
        findUnique: async () => auditRow,
        update: async ({ data }) => {
          auditRow = { ...auditRow, ...data };
          return auditRow;
        },
      },
      $transaction: async (fn) => fn(prisma),
    };

    await assert.rejects(
      () => signOffAudit(AUD_ID, { managerReviewNotes: 'Looks good.' }, { id: 'u1', permissions: ['audits:manage'] }, prisma),
      (err) => err.statusCode === 403 && err.code === 'SELF_SIGN_OFF_FORBIDDEN'
    );

    await assert.rejects(
      () => signOffAudit(AUD_ID, { managerReviewNotes: 'Looks good.' }, { id: 'm1', permissions: ['audits:manage'] }, prisma),
      (err) => err.statusCode === 400 && err.code === 'AUDIT_NOT_COMPLETED'
    );

    auditRow.status = 'COMPLETED';
    const signed = await signOffAudit(
      AUD_ID,
      { managerReviewNotes: 'Reviewed and approved.' },
      { id: 'm1', permissions: ['audits:manage'] },
      prisma
    );
    assert.ok(signed.signedOffAt instanceof Date);

    await assert.rejects(
      () => updateAudit(AUD_ID, { title: 'Changed' }, 'm1', prisma),
      (err) => err.statusCode === 409 && err.code === 'AUDIT_SIGNED_OFF'
    );
  });

  it('queries action plans scoped to the specific auditId', async () => {
    let capturedWhere = null;
    const prisma = {
      auditRecord: { findUnique: async () => ({ id: AUD_ID }) },
      actionPlan: {
        findMany: async ({ where }) => {
          capturedWhere = where;
          return [{ id: 'ap1', actionRef: 'ACT-01' }];
        },
      },
    };
    const items = await listAuditActionPlans(AUD_ID, prisma);
    assert.equal(items.length, 1);
    assert.deepEqual(capturedWhere, { auditFinding: { auditId: AUD_ID } });
  });
});
