import { rateLimit } from 'express-rate-limit';
import { verifyAccessToken } from '../utils/jwt.js';

/**
 * True only for /forum requests carrying a valid access token. Anything else,
 * including forum requests with a missing or bad token, stays on the per-IP limiter.
 */
export function isAuthenticatedForumRequest(req) {
  if (!/^\/forum(\/|$)/.test(req.path)) return false;
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return false;
  try {
    verifyAccessToken(header.slice(7).trim());
    return true;
  } catch {
    return false;
  }
}

/** Must run after authenticate: counts requests per signed-in user. */
export const forumRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user.id,
  skip: () => process.env.NODE_ENV !== 'production',
  message: {
    success: false,
    error: {
      code: 'RATE_LIMITED',
      message: 'Too many forum requests, please try again later.',
    },
  },
});
