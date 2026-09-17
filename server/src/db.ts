// config must be imported first — it mutates DATABASE_URL before Prisma reads it.
import './config';
import { PrismaClient } from '@prisma/client';

// ---------------------------------------------------------------------------
// Singleton Prisma client
//
// In development nodemon restarts the process on every file change.
// Without the globalThis guard you'd accumulate connection pool exhaustion.
// ---------------------------------------------------------------------------

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

function createPrismaClient() {
  return new PrismaClient({
    log:
      process.env.NODE_ENV === 'development'
        ? ['query', 'warn', 'error']
        : ['warn', 'error'],
  });
}

export const prisma: PrismaClient =
  globalThis.__prisma ?? (globalThis.__prisma = createPrismaClient());

if (process.env.NODE_ENV !== 'production') {
  globalThis.__prisma = prisma;
}
