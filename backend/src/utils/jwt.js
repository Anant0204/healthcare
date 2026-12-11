import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { AppError } from './AppError.js';

function getAccessSecret() {
  if (!env.JWT_ACCESS_SECRET) {
    throw new AppError('JWT access secret is not configured on the server.', 500, 'SERVER_CONFIG_ERROR');
  }
  return env.JWT_ACCESS_SECRET;
}

function getRefreshSecret() {
  if (!env.JWT_REFRESH_SECRET) {
    throw new AppError('JWT refresh secret is not configured on the server.', 500, 'SERVER_CONFIG_ERROR');
  }
  return env.JWT_REFRESH_SECRET;
}

export function signAccessToken(payload) {
  return jwt.sign(payload, getAccessSecret(), {
    expiresIn: env.JWT_ACCESS_EXPIRES_IN,
    issuer: 'beaumont-ridge-api',
    audience: 'beaumont-ridge-client',
  });
}

export function verifyAccessToken(token) {
  return jwt.verify(token, getAccessSecret(), {
    issuer: 'beaumont-ridge-api',
    audience: 'beaumont-ridge-client',
  });
}

export function signRefreshToken(payload) {
  return jwt.sign(
    { ...payload, jti: crypto.randomUUID() },
    getRefreshSecret(),
    {
      expiresIn: env.JWT_REFRESH_EXPIRES_IN,
      issuer: 'beaumont-ridge-api',
      audience: 'beaumont-ridge-refresh',
    }
  );
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, getRefreshSecret(), {
    issuer: 'beaumont-ridge-api',
    audience: 'beaumont-ridge-refresh',
  });
}

export function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function parseDurationToMs(durationStr) {
  const match = /^(\d+)([smhd])$/.exec(String(durationStr || '').trim());
  if (!match) {
    return 7 * 24 * 60 * 60 * 1000;
  }
  const value = Number(match[1]);
  const unit = match[2];
  const multipliers = {
    s: 1000,
    m: 60 * 1000,
    h: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
  };
  return value * multipliers[unit];
}

