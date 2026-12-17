const { Pool } = require('pg');
const { PrismaPg } = require('@prisma/adapter-pg');
const { PrismaClient } = require('@prisma/client');
const env = require('./env');

const pool = new Pool({
  connectionString: env.databaseUrl,
});

const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

async function testDatabaseConnection() {
  const startedAt = Date.now();
  await prisma.$queryRaw`SELECT 1`;
  return {
    connected: true,
    latencyMs: Date.now() - startedAt,
  };
}

async function disconnectDatabase() {
  await prisma.$disconnect();
  await pool.end();
}

module.exports = {
  prisma,
  pool,
  testDatabaseConnection,
  disconnectDatabase,
};
