import { beforeEach, describe, expect, it, vi } from 'vitest';

import crypto from 'node:crypto';
import { POST as paystackWebhookPost } from '@/app/api/payments/paystack/webhook/route';
import { GET as marketplaceAvailabilityGet } from '@/app/api/marketplace/availability/route';

/**
 * Webhook and public API endpoint rate-limiting unit tests — TODO-CHECKLIST.md §15.
 *
 * Proves that:
 * 1. When checkRateLimit returns allowed: false, the endpoints return 429 with
 *    CODE 'RATE_LIMITED', standard message, and Retry-After header.
 * 2. Signature/API-key validation runs BEFORE rate limiting (so forged requests
 *    are rejected with 401 without consuming rate-limit quota).
 */

const { checkRateLimit } = vi.hoisted(() => ({ checkRateLimit: vi.fn() }));

vi.mock('@/lib/redis', () => ({
  checkRateLimit,
  getRedis: vi.fn(),
}));

vi.mock('@/lib/db/prisma', () => ({
  prisma: {
    payment: { findFirst: vi.fn() },
    customer: { findUnique: vi.fn() },
    vehicle: { findMany: vi.fn() },
    booking: { findMany: vi.fn() },
  },
}));

const SECRET = 'test-secret';

describe('Webhook & Public Endpoint Rate Limiting', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.PAYSTACK_WEBHOOK_SECRET = SECRET;
    process.env.MARKETPLACE_PARTNER_API_KEYS = 'partner-key-123';
  });

  it('Paystack webhook returns 429 with Retry-After when rate limit is exceeded', async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0 });

    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'bk_123' } });
    const signature = crypto.createHmac('sha512', SECRET).update(body).digest('hex');

    const request = new Request('http://localhost:3030/api/payments/paystack/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': signature,
        'x-forwarded-for': '1.2.3.4',
      },
      body,
    });

    const response = await paystackWebhookPost(request as never);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');
    expect(response.headers.get('X-RateLimit-Limit')).toBe('60');

    const json = (await response.json()) as { code: string; statusCode: number };
    expect(json.code).toBe('RATE_LIMITED');
    expect(json.statusCode).toBe(429);
  });

  it('Paystack webhook rejects invalid signature with 401 BEFORE checking rate limit', async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0 });

    const body = JSON.stringify({ event: 'charge.success', data: { reference: 'bk_123' } });

    const request = new Request('http://localhost:3030/api/payments/paystack/webhook', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-paystack-signature': 'invalid-sig',
        'x-forwarded-for': '1.2.3.4',
      },
      body,
    });

    const response = await paystackWebhookPost(request as never);
    // Should be 401 Unauthorized because signature failed first, not 429
    expect(response.status).toBe(401);
    expect(checkRateLimit).not.toHaveBeenCalled();
  });

  it('Marketplace availability feed returns 429 when rate limit is exceeded', async () => {
    checkRateLimit.mockResolvedValue({ allowed: false, remaining: 0 });

    const request = new Request(
      'http://localhost:3030/api/marketplace/availability?branchId=br_1&startDate=2026-06-01&endDate=2026-06-05',
      {
        method: 'GET',
        headers: {
          'x-marketplace-api-key': 'partner-key-123',
          'x-forwarded-for': '5.6.7.8',
        },
      },
    );

    const response = await marketplaceAvailabilityGet(request as never);
    expect(response.status).toBe(429);
    expect(response.headers.get('Retry-After')).toBe('60');

    const json = (await response.json()) as { code: string; statusCode: number };
    expect(json.code).toBe('RATE_LIMITED');
    expect(json.statusCode).toBe(429);
  });
});
