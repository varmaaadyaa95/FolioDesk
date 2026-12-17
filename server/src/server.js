const env = require('./config/env');
const app = require('./app');
const { testDatabaseConnection, disconnectDatabase } = require('./config/db');
const { startSipReminderJob, stopSipReminderJob } = require('./jobs/sipReminderJob');

let server;

async function startServer() {
  try {
    const dbCheck = await testDatabaseConnection();
    console.log(`PostgreSQL connected via Prisma (${dbCheck.latencyMs}ms)`);
  } catch (error) {
    console.error('Warning: Initial PostgreSQL connection failed:', error.message);
  }

  server = app.listen(env.port, () => {
    console.log(`Server running in ${env.nodeEnv} mode on http://localhost:${env.port}`);
    startSipReminderJob();
  });
}

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);
  stopSipReminderJob();
  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
