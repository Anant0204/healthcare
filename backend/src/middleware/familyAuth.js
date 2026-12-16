import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getPrismaClient } from '../config/prisma.js';

const prisma = getPrismaClient();
import { AppError } from '../utils/AppError.js';

const FAMILY_AUDIENCE = 'beaumont-family';
const ACCESS_SECRET = () => env.JWT_ACCESS_SECRET || 'dev-beaumont-access-secret-change-me';
const REFRESH_SECRET = () => env.JWT_REFRESH_SECRET || 'dev-beaumont-refresh-secret-change-me';

export function signFamilyAccessToken(familyAccount) {
  return jwt.sign(
    {
      sub: familyAccount.id,
      email: familyAccount.email,
      tokenType: 'FAMILY',
    },
    ACCESS_SECRET(),
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN,
      audience: FAMILY_AUDIENCE,
    }
  );
}

export function signFamilyRefreshToken(familyAccount, familyId) {
  return jwt.sign(
    {
      sub: familyAccount.id,
      familyId,
      tokenType: 'FAMILY',
    },
    REFRESH_SECRET(),
    {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
      audience: FAMILY_AUDIENCE,
    }
  );
}

export function verifyFamilyRefreshToken(token) {
  const decoded = jwt.verify(token, REFRESH_SECRET(), { audience: FAMILY_AUDIENCE });
  if (decoded?.tokenType !== 'FAMILY') {
    throw new Error('Invalid token type');
  }
  return decoded;
}

export async function authenticateFamily(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return next(new AppError('Family authentication required.', 401, 'FAMILY_UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    let decoded;
    try {
      decoded = jwt.verify(token, ACCESS_SECRET(), { audience: FAMILY_AUDIENCE });
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        return next(new AppError('Session expired.', 401, 'TOKEN_EXPIRED'));
      }
      return next(new AppError('Invalid family authentication token.', 401, 'FAMILY_UNAUTHORIZED'));
    }

    if (decoded?.tokenType !== 'FAMILY' || !decoded?.sub) {
      return next(new AppError('Invalid family token scope.', 401, 'FAMILY_UNAUTHORIZED'));
    }

    const account = await prisma.familyAccount.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        phone: true,
        preferredContactMethod: true,
        status: true,
      },
    });

    if (!account || account.status !== 'ACTIVE') {
      return next(new AppError('Family account is not active.', 401, 'FAMILY_UNAUTHORIZED'));
    }

    req.familyAccount = account;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requireFamilyLinkAccess(moduleKey, { requireInteract = false } = {}) {
  return async (req, _res, next) => {
    try {
      const familyAccountId = req.familyAccount?.id;
      const serviceUserId = req.params.serviceUserId;

      const link = await prisma.serviceUserFamilyLink.findUnique({
        where: {
          serviceUserId_familyAccountId: { serviceUserId, familyAccountId },
        },
        include: {
          consentRecords: {
            where: { isCurrent: true },
            take: 1,
          },
          modulePermissions: {
            where: { module: moduleKey },
            take: 1,
          },
        },
      });

      if (!link || link.status !== 'ACTIVE') {
        return next(new AppError('Family access link is not active.', 403, 'LINK_INACTIVE'));
      }

      const consent = link.consentRecords[0];
      if (!consent || consent.consentStatus !== 'GRANTED') {
        return next(
          new AppError(
            'Access blocked: consent has not been granted or has been withdrawn.',
            403,
            'CONSENT_WITHDRAWN'
          )
        );
      }

      if ((moduleKey === 'CARE_PLANS' || moduleKey === 'DOCUMENTS') && (!consent.verifiedById || !consent.verifiedAt)) {
        return next(
          new AppError(
            'Legal authority / consent verification is required for this module.',
            403,
            'AUTHORITY_UNVERIFIED'
          )
        );
      }

      const perm = link.modulePermissions[0];
      if (!perm || !perm.canView || (requireInteract && !perm.canInteract)) {
        return next(
          new AppError('You do not have permission for this module.', 403, 'MODULE_ACCESS_DENIED')
        );
      }

      req.familyLink = link;
      req.familyConsent = consent;
      return next();
    } catch (err) {
      return next(err);
    }
  };
}
