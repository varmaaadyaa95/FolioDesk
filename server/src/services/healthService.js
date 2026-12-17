const env = require('../config/env');
const { testDatabaseConnection } = require('../config/db');

async function getHealthStatus() {
  const basePayload = {
    service: 'Multi-Asset Portfolio & SIP Tracker API',
    environment: env.nodeEnv,
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
  };

  try {
    const dbCheck = await testDatabaseConnection();
    return {
      isHealthy: true,
      payload: {
        status: 'ok',
        ...basePayload,
        database: {
          status: 'connected',
          provider: 'postgresql',
          orm: 'prisma',
          latencyMs: dbCheck.latencyMs,
        },
      },
    };
  } catch (error) {
    return {
      isHealthy: false,
      payload: {
        status: 'degraded',
        ...basePayload,
        database: {
          status: 'disconnected',
          provider: 'postgresql',
          orm: 'prisma',
          error: env.nodeEnv === 'development' ? error.message : 'Database connection failed',
        },
      },
    };
  }
}

module.exports = {
  getHealthStatus,
};
