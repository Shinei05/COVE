import { Router } from 'express';
import { prisma } from '../db';
import { config } from '../config';

const router = Router();

/**
 * GET /health
 * Returns server status, active DB schema, and a quick DB connectivity check.
 */
router.get('/', async (_req, res) => {
  let dbStatus: 'ok' | 'error' = 'error';
  let dbLatencyMs: number | null = null;

  try {
    const t0 = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - t0;
    dbStatus = 'ok';
  } catch {
    dbStatus = 'error';
  }

  const status = dbStatus === 'ok' ? 200 : 503;

  res.status(status).json({
    status: dbStatus === 'ok' ? 'healthy' : 'degraded',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV,
    schema: config.DB_SCHEMA,
    database: {
      status: dbStatus,
      latencyMs: dbLatencyMs,
    },
    version: '0.1.0',
  });
});

export { router as healthRouter };
