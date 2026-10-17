import { config } from './config';
import { app } from './app';
import { logger } from './logger';
import { prisma } from './db';
import { startPushReminderWorker } from './lib/push-worker';

// ─── Bootstrap ───────────────────────────────────────────────────────────────

async function start() {
  try {
    await prisma.$connect();
    startPushReminderWorker();
    logger.info({ schema: config.DB_SCHEMA }, '✅  Database connected');

    app.listen(config.PORT, () => {
      logger.info(
        { port: config.PORT, env: config.NODE_ENV, schema: config.DB_SCHEMA },
        `🚀  Cove API listening on http://localhost:${config.PORT}`
      );
    });
  } catch (err) {
    logger.error(err, '❌  Failed to start server');
    process.exit(1);
  }
}

start();
