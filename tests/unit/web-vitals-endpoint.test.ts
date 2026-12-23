import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '@/app/api/metrics/web-vitals/route';
import { metrics } from '@/lib/metrics';

/**
 * Web-vitals intake endpoint — TODO-CHECKLIST.md §15.5.
 *
 * The endpoint is the only place browser-reported Core Web Vitals enter the
 * app, so its two guards are pinned here: the payload must satisfy the Zod
 * schema, and a flood of reports must be rate-limited rather than written
 * straight into the log/metrics store.
 */

// `checkRateLimit` is mocked so the test does not need a Redis server; the
// Redis-backed behaviour itself is Redis's, not this route's.
const { checkRateLimit } = vi.hoisted(() => ({ checkRateLimit: vi.fn() }));

vi.mock('@/lib/redis', () => ({
  checkRateLimit,
  getRedis: vi.fn(),
}));

// The pino logger is mocked so assertions can inspect what was logged without
// writing to stdout.
const { loggerInfo } = vi.hoisted(() => ({ loggerInfo: vi.fn() }));

vi.mock('@/lib/logger', () => ({
  getLogger: () => ({ info: loggerInfo, error: vi.fn(), warn: vi.fn(), debug: vi.fn() }),
}));

const validPayload = {
  name: 'LCP',
  value: 1234.5,
  delta: 1234.5,
  rating: 'good',
  id: 'v6-1234567890-1234567890123',
  navigationType: 'navigate',
  path: '/search',
};

const post = (body: unknown, headers: Record<string, string> = {}) =>
  POST(
    new Request('http://localhost:3030/api/metrics/web-vitals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }) as never,
  );

describe('POST /api/metrics/web-vitals', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    metrics.clear();
    checkRateLimit.mockResolvedValue({ allowed: true, remaining: 29 });
  });

  it('accepts a well-formed metric, logs it and records it in the metrics store', async () => {
    const response = await post(validPayload);

    expect(response.status).toBe(202);
    expect(loggerInfo).toHaveBeenCalledTimes(1);
    expect(loggerInfo.mock.calls[0][0]).toMatchObject({
      type: 'web_vital',
      name: 'LCP',
      value: 1234.5,
      rating: 'good',
      path: '/search',
    });

    const exposed = metrics.toJSON();
    expect(
      exposed.some((m) => m.name === 'web_vitals_reported_total' && m.labels?.name === 'LCP'),
    ).toBe(true);
  });

  it('rejects a payload with an unknown metric name', async () => {
    const response = await post({ ...validPayload, name: 'NOT_A_METRIC' });

    expect(response.status).toBe(400);
    expect(loggerInfo).not.toHaveBeenCalled();
  });

  it('rejects a non-numeric value', async () => {
    const response = await post({ ...validPayload, value: 'fast' });

    expect(response.status).toBe(400);
    expect(loggerInfo).not.toHaveBeenCalled();
  });

  it('rejects a path carrying a query string, so PII/tokens cannot be logged', async () => {
    const response = await post({ ...validPayload, path: '/search?token=secret' });

    expect(response.status).toBe(400);
    expect(loggerInfo).not.toHaveBeenCalled();
  });

  it('rejects a malformed JSON body', async () => {
    const response = await post('{not json');

    expect(response.status).toBe(400);
  });

  it('returns 429 and records nothing once the rate limit is exceeded', async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0 });

    const response = await post(validPayload);

    expect(response.status).toBe(429);
    expect(loggerInfo).not.toHaveBeenCalled();
    expect(metrics.toJSON()).toEqual([]);
  });
});
