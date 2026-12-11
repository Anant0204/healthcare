import { env } from '../config/env.js';

export const REFRESH_COOKIE_NAME = 'br_refresh_token';

export function getRefreshCookieOptions(maxAgeMs) {
  const isProd = env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    path: '/api/auth',
    ...(typeof maxAgeMs === 'number' ? { maxAge: maxAgeMs } : {}),
  };
}

