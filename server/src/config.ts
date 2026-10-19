import 'dotenv/config';
import { z } from 'zod';

// ---------------------------------------------------------------------------
// Schema — every required env var is validated at startup.
// If anything is missing the server will throw immediately with a clear message.
// ---------------------------------------------------------------------------

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(4000),

  // Database — DB_SCHEMA is kept separate so you can switch between
  // 'public' (prod) and 'test' without changing DATABASE_URL.
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  DB_SCHEMA: z.string().default('public'),

  // Supabase (used for Storage in Phase 5+)
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_KEY: z.string().optional(),

  // Auth
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().default('7d'),

  // CORS — comma-separated list e.g. "http://localhost:5173,https://cove.app"
  CORS_ORIGINS: z.string().default('http://localhost:5173'),
  PUSH_REMINDERS_ENABLED: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  EXPO_ACCESS_TOKEN: z.string().min(1).optional(),

  // Mailer (SMTP)
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.coerce.number().default(587),
  SMTP_SECURE: z.enum(['true', 'false']).default('false').transform(value => value === 'true'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  FROM_EMAIL: z.string().default('noreply@cove.app'),
  FROM_NAME: z.string().default('Cove'),
});

function loadEnv() {
  const result = envSchema.safeParse(process.env);

  if (!result.success) {
    console.error('❌  Invalid environment variables:\n');
    result.error.issues.forEach((issue) => {
      console.error(`  ${issue.path.join('.')}: ${issue.message}`);
    });
    console.error('\nCheck server/.env.example for reference.\n');
    process.exit(1);
  }

  const env = result.data;

  // ---------------------------------------------------------------------------
  // Append ?schema=<DB_SCHEMA> to DATABASE_URL so both the running server and
  // Prisma Client land on the correct PostgreSQL schema.
  //
  // This lets you switch between 'public' (prod) and 'test' just by changing
  // DB_SCHEMA — no need to touch DATABASE_URL.
  // ---------------------------------------------------------------------------
  const separator = env.DATABASE_URL.includes('?') ? '&' : '?';
  if (!env.DATABASE_URL.includes('schema=')) {
    process.env.DATABASE_URL = `${env.DATABASE_URL}${separator}schema=${env.DB_SCHEMA}`;
  }

  return {
    ...env,
    DATABASE_URL: process.env.DATABASE_URL as string, // now has schema appended
    corsOrigins: env.CORS_ORIGINS.split(',').map((o) => o.trim()),
  };
}

export const config = loadEnv();
