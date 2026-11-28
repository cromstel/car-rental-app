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
export const getRedis = (): Redis | undefined => {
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
};

export { getRedis };
export default getRedis;

/**
 * Fixed-window rate limiter (IMPLEMENT.md §10) — used on registration,
 * login, and public/webhook API routes. Returns whether the request is
 * allowed and how many remain in the current window.
 */
export const checkRateLimit = async (
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number }> => {
  if (redisDisabled || !redisClient) {
    return { allowed: true, remaining: limit };
  }

  try {
    const windowKey = `ratelimit:${key}:${Math.floor(Date.now() / 1000 / windowSeconds)}`;
    const count = await redisClient.incr(windowKey);
    if (count === 1) {
      await redisClient.expire(windowKey, windowSeconds);
    }
    return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
  } catch (e) {
    // eslint-disable-next-line no-console -- intentional error logging
    console.warn('[Redis] Rate limit check failed, allowing request:', (e as Error).message);
    redisDisabled = true;
    return { allowed: true, remaining: limit };
  }
};