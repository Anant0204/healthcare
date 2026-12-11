import { env } from '../config/env.js';

export function getDemoEmailMap(configOverride = {}) {
  const emails = configOverride.demoEmails || {
    ADMIN: env.DEMO_ADMIN_EMAIL,
    CARE_MANAGER: env.DEMO_CARE_MANAGER_EMAIL,
    NURSE: env.DEMO_NURSE_EMAIL,
    CARE_WORKER: env.DEMO_CARE_WORKER_EMAIL,
  };
  return emails;
}

export function getDemoEmailForRole(role, configOverride = {}) {
  const map = getDemoEmailMap(configOverride);
  return map[role] ? String(map[role]).trim().toLowerCase() : undefined;
}

export function isDemoAccountEmail(email, configOverride = {}) {
  if (!email) return false;
  const normalized = String(email).trim().toLowerCase();
  const map = getDemoEmailMap(configOverride);
  return Object.values(map).some(
    (demoEmail) => demoEmail && String(demoEmail).trim().toLowerCase() === normalized
  );
}

