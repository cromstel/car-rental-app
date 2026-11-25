import Redis from 'ioredis';

/**
 * Redis client singleton — IMPLEMENT.md §10. Backs query caching, API
 * rate limiting, and GPS provider health-check state (§6, §10). One
 * connection per process, reused across requests (same singleton pattern
 * as lib/db/prisma.ts).
 */
declare global {
  // eslint-disable-next-line vars-on-top -- `var` is required syntax inside `declare global`, not a real binding
  var redisGlobal: Redis | undefined;
  var redisDisabled: boolean | undefined;
}

// Try to connect to Redis, but gracefully handle missing Redis
const redisUrl = process.env.REDIS_URL ?? 'redis://localhost:6379';
let redis: Redis | undefined;
let redisDisabled = false;

try {
  redis = global.redisGlobal ?? new Redis(redisUrl, {
    maxRetriesPerRequest: 3,
    lazyConnect: true,
    retryStrategy: (times) => {
      if (times > 3) {
        console.warn('[Redis] Connection failed after 3 retries, disabling Redis');
        redisDisabled = true;
        return null;
      }
      return Math.min(times * 200, 2000);
    },
  });

  if (process.env.NODE_ENV !== 'production') {
    global.redisGlobal = redis;
  }
} catch (e) {
  console.warn('[Redis] Failed to initialize Redis client, disabling Redis:', (e as Error).message);
  redisDisabled = true;
}

export { redis };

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
  if (redisDisabled || !redis) {
    return { allowed: true, remaining: limit };
  }

  try {
    const windowKey = `ratelimit:${key}:${Math.floor(Date.now() / 1000 / windowSeconds)}`;
    const count = await redis.incr(windowKey);
    if (count === 1) {
      await redis.expire(windowKey, windowSeconds);
    }
    return { allowed: count <= limit, remaining: Math.max(0, limit - count) };
  } catch (e) {
    console.warn('[Redis] Rate limit check failed, allowing request:', (e as Error).message);
    redisDisabled = true;
    return { allowed: true, remaining: limit };
  }
};
