import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import {
  hashToken,
  parseDurationToMs,
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
} from '../utils/jwt.js';
import { getDemoEmailForRole, isDemoAccountEmail } from '../utils/demoAccounts.js';

export function sanitizeUser(user, configOverride = {}) {
  const permissions = Array.isArray(user.permissions)
    ? user.permissions
    : (user.role?.permissions || []).map((rp) => rp.permission?.key || rp).filter(Boolean);
  const demoReadOnly = configOverride.demoReadOnly ?? env.DEMO_READ_ONLY;

  return {
    id: user.id,
    email: user.email,
    firstName: user.firstName,
    lastName: user.lastName,
    isActive: user.isActive,
    isDemo: demoReadOnly && isDemoAccountEmail(user.email, configOverride),
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    role: user.role
      ? {
          id: user.role.id,
          name: user.role.name,
          description: user.role.description,
        }
      : null,
    permissions,
    // Only set where the staff link was loaded (login/refresh); drives the My Supervisions menu.
    ...(user.staffProfile !== undefined ? { hasStaffProfile: Boolean(user.staffProfile) } : {}),
  };
}

function buildAccessTokenForUser(user, permissions) {
  return signAccessToken({
    sub: user.id,
    role: user.role?.name,
    permissions,
  });
}

async function issueSessionForUser(user, { userAgent, ipAddress }, prisma, configOverride = {}) {
  const permissions = user.role.permissions.map((rp) => rp.permission.key);
  const familyId = crypto.randomUUID();
  const refreshToken = signRefreshToken({ sub: user.id, familyId });
  const refreshTokenHash = hashToken(refreshToken);
  const refreshDurationMs = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN);
  const expiresAt = new Date(Date.now() + refreshDurationMs);

  const updatedUser = await prisma.$transaction(async (tx) => {
    await tx.refreshToken.create({
      data: {
        tokenHash: refreshTokenHash,
        familyId,
        userId: user.id,
        expiresAt,
        userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
        ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : null,
      },
    });

    return tx.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
      include: {
        staffProfile: { select: { id: true } },
        role: {
          include: {
            permissions: {
              include: {
                permission: true,
              },
            },
          },
        },
      },
    });
  });

  const accessToken = buildAccessTokenForUser(updatedUser, permissions);

  return {
    accessToken,
    refreshToken,
    refreshMaxAgeMs: refreshDurationMs,
    user: sanitizeUser(updatedUser, configOverride),
  };
}

export async function loginUser({ email, password, userAgent, ipAddress }, prisma) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact an administrator.', 403, 'ACCOUNT_DISABLED');
  }

  return issueSessionForUser(user, { userAgent, ipAddress }, prisma);
}

export async function loginDemoUser({ role, userAgent, ipAddress }, prisma, configOverride = {}) {
  const demoEnabled = configOverride.demoEnabled ?? env.DEMO_LOGIN_ENABLED;
  const demoEmail = getDemoEmailForRole(role, configOverride);

  if (!demoEnabled || !demoEmail) {
    throw new AppError(
      'Demo login is not enabled or configured for this role on this server.',
      503,
      'DEMO_NOT_CONFIGURED'
    );
  }

  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const user = await prisma.user.findUnique({
    where: { email: demoEmail },
    include: {
      role: {
        include: {
          permissions: {
            include: {
              permission: true,
            },
          },
        },
      },
    },
  });

  if (!user || user.role?.name !== role) {
    throw new AppError(
      `Demo account for role ${role} is not provisioned in the database.`,
      503,
      'DEMO_NOT_CONFIGURED'
    );
  }

  if (!user.isActive) {
    throw new AppError('This demo account is currently disabled.', 403, 'ACCOUNT_DISABLED');
  }

  return issueSessionForUser(user, { userAgent, ipAddress }, prisma, configOverride);
}

export async function refreshUserSession({ rawRefreshToken, userAgent, ipAddress }, prisma, configOverride = {}) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  if (!rawRefreshToken) {
    throw new AppError('Refresh token is missing.', 401, 'REFRESH_TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch (err) {
    if (err?.name === 'TokenExpiredError') {
      throw new AppError('Refresh token has expired. Please sign in again.', 401, 'REFRESH_TOKEN_EXPIRED');
    }
    throw new AppError('Invalid refresh token.', 401, 'INVALID_REFRESH_TOKEN');
  }

  const incomingHash = hashToken(rawRefreshToken);
  const existingRecord = await prisma.refreshToken.findUnique({
    where: { tokenHash: incomingHash },
    include: {
      user: {
        include: {
          staffProfile: { select: { id: true } },
          role: {
            include: {
              permissions: {
                include: {
                  permission: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!existingRecord) {
    // Unknown token: if decoded has familyId, revoke family defensively
    if (decoded?.familyId) {
      await prisma.refreshToken.updateMany({
        where: { familyId: decoded.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    throw new AppError('Invalid refresh token.', 401, 'INVALID_REFRESH_TOKEN');
  }

  // Replay / reuse detection: a previously rotated or revoked token was presented again
  if (existingRecord.revokedAt !== null) {
    await prisma.refreshToken.updateMany({
      where: { familyId: existingRecord.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new AppError('Refresh token reuse detected. Session revoked.', 401, 'REFRESH_TOKEN_REUSED');
  }

  if (existingRecord.expiresAt <= new Date()) {
    await prisma.refreshToken.update({
      where: { id: existingRecord.id },
      data: { revokedAt: new Date() },
    });
    throw new AppError('Refresh token has expired. Please sign in again.', 401, 'REFRESH_TOKEN_EXPIRED');
  }

  if (!existingRecord.user.isActive) {
    throw new AppError('User account is deactivated.', 403, 'ACCOUNT_DISABLED');
  }

  const newRefreshToken = signRefreshToken({
    sub: existingRecord.userId,
    familyId: existingRecord.familyId,
  });
  const newHash = hashToken(newRefreshToken);
  const refreshDurationMs = parseDurationToMs(env.JWT_REFRESH_EXPIRES_IN);
  const newExpiresAt = new Date(Date.now() + refreshDurationMs);

  const now = new Date();
  const rotationResult = await prisma.$transaction(async (tx) => {
    const rotated = await tx.refreshToken.updateMany({
      where: {
        id: existingRecord.id,
        revokedAt: null,
      },
      data: {
        revokedAt: now,
        replacedByTokenHash: newHash,
      },
    });

    if (rotated.count === 0) {
      await tx.refreshToken.updateMany({
        where: { familyId: existingRecord.familyId, revokedAt: null },
        data: { revokedAt: now },
      });
      return { reused: true };
    }

    await tx.refreshToken.create({
      data: {
        tokenHash: newHash,
        familyId: existingRecord.familyId,
        userId: existingRecord.userId,
        expiresAt: newExpiresAt,
        userAgent: userAgent ? String(userAgent).slice(0, 255) : null,
        ipAddress: ipAddress ? String(ipAddress).slice(0, 64) : null,
      },
    });

    return { reused: false };
  });

  if (rotationResult.reused) {
    throw new AppError('Refresh token reuse detected. Session revoked.', 401, 'REFRESH_TOKEN_REUSED');
  }

  const permissions = existingRecord.user.role.permissions.map((rp) => rp.permission.key);
  const accessToken = buildAccessTokenForUser(existingRecord.user, permissions);

  return {
    accessToken,
    refreshToken: newRefreshToken,
    refreshMaxAgeMs: refreshDurationMs,
    user: sanitizeUser(existingRecord.user, configOverride),
  };
}

export async function logoutUser({ rawRefreshToken }, prisma) {
  if (!prisma || !rawRefreshToken) {
    return;
  }

  const tokenHash = hashToken(rawRefreshToken);
  const record = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: { familyId: true },
  });

  if (record) {
    await prisma.refreshToken.updateMany({
      where: { familyId: record.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}

/**
 * Changes the signed-in user's own password. The session making the change stays signed in;
 * every other session of that user is revoked.
 */
export async function changeOwnPassword(
  { userId, currentPassword, newPassword, rawRefreshToken },
  prisma
) {
  if (!prisma) {
    throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
  }

  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true },
  });
  if (!user || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
    // 400, not 401: the client treats a 401 as an ended session and signs the user out.
    throw new AppError('Current password is incorrect.', 400, 'INVALID_CURRENT_PASSWORD');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  const currentSession = rawRefreshToken
    ? await prisma.refreshToken.findUnique({
        where: { tokenHash: hashToken(rawRefreshToken) },
        select: { familyId: true },
      })
    : null;

  await prisma.$transaction([
    prisma.user.update({ where: { id: userId }, data: { passwordHash } }),
    prisma.refreshToken.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(currentSession ? { familyId: { not: currentSession.familyId } } : {}),
      },
      data: { revokedAt: new Date() },
    }),
  ]);
}
