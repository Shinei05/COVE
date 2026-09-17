require('dotenv').config();

// config.ts appends ?schema=<DB_SCHEMA> — replicate that logic here
const base = process.env.DATABASE_URL || '';
const schema = process.env.DB_SCHEMA || 'public';
const sep = base.includes('?') ? '&' : '?';
if (!base.includes('schema=')) {
  process.env.DATABASE_URL = `${base}${sep}schema=${schema}`;
}

console.log('Testing connection to schema:', schema);
console.log('URL (redacted):', process.env.DATABASE_URL.replace(/:([^:@]+)@/, ':***@'));

const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

prisma.$queryRawUnsafe('SELECT current_schema() AS schema, now() AS time')
  .then((rows) => {
    console.log('\n✅ DB connection successful!');
    console.log('   Active schema:', rows[0].schema);
    console.log('   Server time:  ', rows[0].time);
  })
  .catch((err) => {
    console.error('\n❌ DB connection failed:', err.message);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
