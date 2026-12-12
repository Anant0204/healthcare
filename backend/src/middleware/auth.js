import { getPrismaClient } from '../config/prisma.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/jwt.js';
import { isDemoAccountEmail } from '../utils/demoAccounts.js';
import { env } from '../config/env.js';

/**
 * Authenticates requests using Bearer JWT access tokens and loads active user + permissions.
 */
export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch (err) {
      if (err?.name === 'TokenExpiredError') {
        throw new AppError('Access token has expired.', 401, 'TOKEN_EXPIRED');
      }
      throw new AppError('Invalid access token.', 401, 'INVALID_TOKEN');
    }

    const prisma = req.app.locals.prisma || getPrismaClient();
    if (!prisma) {
      throw new AppError('Database connection is not configured.', 503, 'DATABASE_UNAVAILABLE');
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.sub },
      select: {
        id: true,
        email: true,
        firstName: true,
        lastName: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
        role: {
          select: {
            id: true,
            name: true,
            description: true,
            permissions: {
              select: {
                permission: {
                  select: {
                    key: true,
                  },
                },
              },
            },
          },
        },
      },
    });

    if (!user) {
      throw new AppError('User account no longer exists.', 401, 'UNAUTHORIZED');
    }

    if (!user.isActive) {
      throw new AppError('User account is deactivated.', 403, 'ACCOUNT_DISABLED');
    }

    const permissions = user.role.permissions.map((rp) => rp.permission.key);

    const demoReadOnly = req.app.locals.demoConfig?.demoReadOnly ?? env.DEMO_READ_ONLY;

    req.user = {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      isActive: user.isActive,
      isDemo: demoReadOnly && isDemoAccountEmail(user.email, req.app.locals.demoConfig),
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      role: {
        id: user.role.id,
        name: user.role.name,
        description: user.role.description,
      },
      permissions,
    };

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Enforces that the authenticated user's role grants all specified permission keys.
 * @param {...string} requiredKeys
 */
export function requirePermissions(...requiredKeys) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
    }

    const userPermissions = new Set(req.user.permissions || []);
    const missing = requiredKeys.filter((key) => !userPermissions.has(key));

    if (missing.length > 0) {
      return next(
        new AppError('You do not have permission to perform this action.', 403, 'FORBIDDEN')
      );
    }

    return next();
  };
}

/**
 * Enforces read-only mode on the backend for demo accounts by blocking write HTTP methods.
 */
export function rejectDemoWrites(req, _res, next) {
  if (req.user?.isDemo && !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
    return next(
      new AppError(
        'Demo accounts are read-only and cannot modify data.',
        403,
        'DEMO_READ_ONLY'
      )
    );
  }
  return next();
}

