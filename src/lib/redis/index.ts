import Redis from 'ioredis';

/**
 * Redis client singleton — IMPLEMENT.md §10. Backs query caching, API
 * rate limiting, and GPS provider health-check state (§6, §10). One
 * connection per process, reused across requests (same singleton pattern
 * as lib/db/prisma.ts).
 *
 * Uses a module-level singleton: the Redis client is created once on first
 * import and reused for the lifetime of the process. Falls back gracefully
 * when Redis is unavailable (no DATABASE_URL equivalent for Redis — the app
 * degrades functionality rather than crashing).
 */
const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';

let redisClient: Redis | undefined;
let redisDisabled = false;

// Lazily initialize on first access — avoids failures during testing or
// environments without Redis (e.g. CI, development without a Redis instance).
function getRedis(): Redis | undefined {
  if (redisClient) return redisClient;
  if (redisDisabled) return undefined;

  try {
    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 3) {
          // eslint-disable-next-line no-console -- intentional error logging
          console.warn('[Redis] Connection failed after 3 retries, disabling Redis');
          redisDisabled = true;
          return null;
        }
        return Math.min(times * 200, 2000);
      },
    });

    // eslint-disable-next-line no-console -- intentional
    console.log('[Redis] Client initialized');
    return redisClient;
  } catch (e) {
    // eslint-disable-next-line no-console -- intentional error logging
    console.warn('[Redis] Failed to initialize Redis client:', (e as Error).message);
    redisDisabled = true;
    return undefined;
  }
}

export { getRedis };
export { redisClient };