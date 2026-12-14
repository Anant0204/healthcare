import { AppError } from '../utils/AppError.js';
import { env } from './env.js';

/**
 * Centralized CORS allowlist.
 * Add as many frontend / client URLs here as needed.
 */
export const CENTRALIZED_ALLOWED_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://beaumont-ridge.netlify.app',
  // 'https://admin.yourdomain.com',
];

function normalizeOrigin(origin) {
  return String(origin || '').trim().replace(/\/+$/, '');
}

export function getAllowedOrigins() {
  const envOrigins = String(env.CORS_ORIGIN || '')
    .split(',')
    .map(normalizeOrigin)
    .filter(Boolean);

  return Array.from(
    new Set([
      ...CENTRALIZED_ALLOWED_ORIGINS.map(normalizeOrigin).filter(Boolean),
      ...envOrigins,
    ])
  );
}

export function isOriginAllowed(origin, allowedOrigins = getAllowedOrigins()) {
  if (!origin) return true; // Allow non-browser / server-to-server / curl requests

  const normalizedIncoming = normalizeOrigin(origin);

  return allowedOrigins.some((allowed) => {
    if (allowed === '*') return true;
    if (allowed.includes('*')) {
      const escaped = allowed
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replace(/\*/g, '.*');
      return new RegExp(`^${escaped}$`, 'i').test(normalizedIncoming);
    }
    return allowed.toLowerCase() === normalizedIncoming.toLowerCase();
  });
}

export const corsOptions = {
  origin(origin, callback) {
    if (isOriginAllowed(origin)) {
      return callback(null, true);
    }
    return callback(new AppError(`Origin ${origin} is not allowed by CORS.`, 403, 'CORS_FORBIDDEN'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
  optionsSuccessStatus: 204,
};
