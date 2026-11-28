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
const redisUrl = process.env.REDIS_URL;

let redisClient: Redis | undefined;

function getRedis(): Redis | undefined {
  if (redisClient) return redisClient;

  try {
    redisClient = new Redis(redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      retryStrategy: (times) => {
        if (times > 3) {
          // eslint-disable-next-line no-console -- intentional error logging
          console.warn('[Redis] Connection failed after 3 retries');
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
    return undefined;
  }
}

/**
 * Rate limiting using Redis sliding window counter.
 * Returns { allowed: boolean, remaining: number }.
 * Fail-open: if Redis is unavailable, allows the request.
 */
export async function checkRateLimit(
  key: string,
  limit: number,
  windowSeconds: number,
): Promise<{ allowed: boolean; remaining: number }> {
  const client = getRedis();
  if (!client) {
    // Fail-open: Redis unavailable, allow request
    return { allowed: true, remaining: limit };
  }

  try {
    const now = Date.now();
    const windowStart = now - windowSeconds * 1000;
    const redisKey = `ratelimit:${key}`;

    // Use sorted set for sliding window
    const pipeline = client.multi();
    pipeline.zremrangebyscore(redisKey, 0, windowStart);
    pipeline.zcard(redisKey);
    pipeline.zadd(redisKey, now, `${now}-${Math.random()}`);
    pipeline.expire(redisKey, windowSeconds + 1);
    const results = await pipeline.exec();

    const currentCount = (results?.[1]?.[1] as number) ?? 0;
    const allowed = currentCount < limit;
    const remaining = Math.max(0, limit - currentCount - 1);

    return { allowed, remaining };
  } catch (e) {
    // Fail-open on Redis error
    // eslint-disable-next-line no-console -- intentional error logging
    console.warn('[Redis] Rate limit check failed:', (e as Error).message);
    return { allowed: true, remaining: limit };
  }
}

export { getRedis };
