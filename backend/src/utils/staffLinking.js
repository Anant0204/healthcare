import { AppError } from './AppError.js';

/**
 * Deterministic winner selection for V4 PolicyAcknowledgement deduplication:
 * 1. Earliest acknowledgedAt
 * 2. SELF_SERVICE over ADMIN_RECORDED
 * 3. Lowest UUID id
 */
function pickAcknowledgementWinner(a, b) {
  const timeA = new Date(a.acknowledgedAt).getTime();
  const timeB = new Date(b.acknowledgedAt).getTime();
  if (timeA !== timeB) return timeA < timeB ? a : b;
  if (a.acknowledgementMethod !== b.acknowledgementMethod) {
    return a.acknowledgementMethod === 'SELF_SERVICE' ? a : b;
  }
  return a.id <= b.id ? a : b;
}

/**
 * Migrates userId-based PolicyAcknowledgement rows to staffId inside a transaction
 * when a User is linked to a StaffProfile, preserving all historical evidence.
 */
export async function migrateUserPolicyAcknowledgementsToStaff(tx, userId, staffId) {
  const userAcks = await tx.policyAcknowledgement.findMany({
    where: { userId, supersededAt: null },
    orderBy: { acknowledgedAt: 'asc' },
  });

  for (const userAck of userAcks) {
    const existingStaffAck = await tx.policyAcknowledgement.findFirst({
      where: {
        policyVersionId: userAck.policyVersionId,
        staffId,
        supersededAt: null,
      },
    });

    if (!existingStaffAck) {
      await tx.policyAcknowledgement.update({
        where: { id: userAck.id },
        data: { staffId, userId: null },
      });
      continue;
    }

    const winner = pickAcknowledgementWinner(userAck, existingStaffAck);
    const now = new Date();

    if (winner.id === userAck.id) {
      await tx.policyAcknowledgement.update({
        where: { id: existingStaffAck.id },
        data: { supersededAt: now, supersededReason: 'LINKED_USER_STAFF_DEDUP' },
      });
      await tx.policyAcknowledgement.update({
        where: { id: userAck.id },
        data: { staffId, userId: null },
      });
    } else {
      await tx.policyAcknowledgement.update({
        where: { id: userAck.id },
        data: {
          staffId,
          userId: null,
          supersededAt: now,
          supersededReason: 'LINKED_USER_STAFF_DEDUP',
        },
      });
    }
  }
}

/**
 * Guards against silently overwriting a linked User's login email.
 * Requires explicit confirmation before updating User.email and revokes active
 * refresh tokens when the login email changes.
 */
export async function syncLinkedUserEmail(tx, user, targetEmail, confirmUserEmailSync = false) {
  if (!user || user.email.toLowerCase() === targetEmail) {
    return;
  }

  if (!confirmUserEmailSync) {
    throw new AppError(
      'Linked user login email differs from staff profile email. Explicit confirmation is required to update the user login email.',
      409,
      'USER_EMAIL_SYNC_REQUIRED'
    );
  }

  await tx.user.update({
    where: { id: user.id },
    data: { email: targetEmail },
  });

  await tx.refreshToken.updateMany({
    where: { userId: user.id, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

/**
 * Converts Prisma unique constraint (P2002) or PostgreSQL trigger unique violation (23505)
 * into a clean 409 AppError.
 */
export function rethrowIfConflict(err, message = 'A record with this unique value already exists.', code = 'UNIQUE_CONFLICT') {
  const pgCode = err?.meta?.code || err?.code;
  if (pgCode === 'P2002' || pgCode === '23505') {
    throw new AppError(message, 409, code);
  }
  throw err;
}

