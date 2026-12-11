import { PrismaClient } from '@prisma/client';
import dotenv from 'dotenv';
import { pathToFileURL } from 'node:url';

dotenv.config();

/**
 * Idempotently backfills ServiceUserAssignment rows for distinct (serviceUserId, leadOwnerId)
 * pairs from existing CarePlans whose leadOwner has role CARE_WORKER.
 * Preserves all existing (including revoked) assignments and never fabricates assignedById.
 *
 * @param {PrismaClient} prisma
 */
export async function runAssignmentBackfill(prisma) {
  const carePlans = await prisma.carePlan.findMany({
    where: {
      leadOwner: {
        role: {
          name: 'CARE_WORKER',
        },
      },
    },
    select: {
      serviceUserId: true,
      leadOwnerId: true,
    },
    distinct: ['serviceUserId', 'leadOwnerId'],
  });

  const totalEligibleDistinctPairs = carePlans.length;
  let insertedCount = 0;
  let alreadyExistingCount = 0;
  const failedRecords = [];

  for (const pair of carePlans) {
    try {
      const existing = await prisma.serviceUserAssignment.findFirst({
        where: {
          serviceUserId: pair.serviceUserId,
          userId: pair.leadOwnerId,
        },
        select: { id: true, isActive: true },
      });

      if (existing) {
        alreadyExistingCount++;
        continue;
      }

      await prisma.serviceUserAssignment.create({
        data: {
          serviceUserId: pair.serviceUserId,
          userId: pair.leadOwnerId,
          assignedById: null,
          assignmentSource: 'MIGRATION_BACKFILL',
          isActive: true,
        },
      });
      insertedCount++;
    } catch (error) {
      failedRecords.push({
        serviceUserId: pair.serviceUserId,
        userId: pair.leadOwnerId,
        reason: error?.message || 'Unknown error',
      });
    }
  }

  // Verify no duplicate active pairs exist
  const activeDuplicates = await prisma.$queryRaw`
    SELECT "serviceUserId", "userId", COUNT(*)::int AS cnt
    FROM "service_user_assignments"
    WHERE "isActive" = true
    GROUP BY "serviceUserId", "userId"
    HAVING COUNT(*) > 1
  `;

  return {
    totalEligibleDistinctPairs,
    insertedCount,
    alreadyExistingCount,
    failedRecords,
    duplicateActivePairCount: activeDuplicates.length,
    isComplete: failedRecords.length === 0 && insertedCount + alreadyExistingCount === totalEligibleDistinctPairs,
  };
}

const isDirectRun =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectRun) {
  const prisma = new PrismaClient();
  runAssignmentBackfill(prisma)
    .then((summary) => {
      console.log('Assignment Backfill Summary:', JSON.stringify(summary, null, 2));
      if (!summary.isComplete) {
        process.exitCode = 1;
      }
    })
    .catch((err) => {
      console.error('Backfill failed:', err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

