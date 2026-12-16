import { PrismaClient } from '@prisma/client';
import { env } from './env.js';

let prismaInstance = null;

/**
 * Returns a singleton PrismaClient instance when DATABASE_URL is configured.
 * Returns null if DATABASE_URL is missing so the server can still boot for health checks.
 */
export function getPrismaClient() {
  if (!env.DATABASE_URL) {
    return null;
  }

  if (!prismaInstance) {
    prismaInstance = new PrismaClient({
      log: env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
      transactionOptions: {
        maxWait: 15000,
        timeout: 30000,
      },
    });
  }

  return prismaInstance;
}

export async function disconnectPrisma() {
  if (prismaInstance) {
    await prismaInstance.$disconnect();
    prismaInstance = null;
  }
}

