import { env } from '../config/env.js';
import { getPrismaClient } from '../config/prisma.js';

export async function getSystemHealth() {
  const prisma = getPrismaClient();
  let database = 'unconfigured';

  if (prisma) {
    try {
      await prisma.$queryRaw`SELECT 1`;
      database = 'connected';
    } catch {
      database = 'disconnected';
    }
  }

  return {
    status: 'ok',
    service: 'beaumont-ridge-api',
    phase: 'Phase 1 - Foundation',
    environment: env.NODE_ENV,
    database,
    timestamp: new Date().toISOString(),
  };
}

