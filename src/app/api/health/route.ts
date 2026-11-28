import { NextResponse } from 'next/server';

import { getLogger } from '@/lib/logger';
import { prisma } from '@/lib/db/prisma';
import { getRedis } from '@/lib/redis';

/**
 * Health check endpoint — IMPLEMENT.md §4. Returns service status and
 * dependency (DB, Redis) health for load balancer / orchestration probes.
 * Returns 200 OK if all critical services respond. Deliberately omits
 * process internals (uptime, memory) to avoid information disclosure.
 */

export const GET = async () => {
  const logger = getLogger();

  // Check database connection
  let dbStatus = 'healthy';
  let dbError = null;

  // Check Redis connection
  let redisStatus = 'healthy';
  let redisError = null;

  try {
    // Simple query to test DB connectivity
    await prisma.$queryRaw`SELECT 1`;
  } catch (error) {
    dbStatus = 'unhealthy';
    dbError = error instanceof Error ? error.message : 'Database connection failed';
    logger.error({ error: dbError, dbStatus }, 'Database health check failed');
  }

  try {
    // Test Redis connection
    const redisClient = getRedis();
    if (redisClient) {
      await redisClient.ping();
    } else {
      redisStatus = 'unhealthy';
      redisError = 'Redis not configured';
    }
  } catch (error) {
    redisStatus = 'unhealthy';
    redisError = error instanceof Error ? error.message : 'Redis connection failed';
    logger.error({ error: redisError, redisStatus }, 'Redis health check failed');
  }

  const overallStatus =
    dbStatus === 'healthy' && redisStatus === 'healthy' ? 'healthy' : 'unhealthy';

  const health = {
    status: overallStatus,
    timestamp: new Date().toISOString(),
    version: process.env.npm_package_version || '0.1.0',
    environment: process.env.NODE_ENV || 'development',
    dependencies: {
      database: dbStatus,
      redis: redisStatus,
    },
    errors: {
      database: dbError,
      redis: redisError,
    },
    checks: {
      database: dbStatus === 'healthy',
      redis: redisStatus === 'healthy',
    },
  };

  const statusCode = overallStatus === 'healthy' ? 200 : 503;

  return NextResponse.json(health, { status: statusCode });
};
