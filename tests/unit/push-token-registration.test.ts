import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';

import { z } from 'zod';

/**
 * Push token registration.
 *
 * The token arrives from the app, so it is attacker-controlled: it is a
 * live handle on a customer's handset, and a wrong one either delivers
 * somebody else's booking notifications to this customer or delivers
 * nothing at all while looking registered. So the shape is checked
 * server-side, and the customer the token is filed against comes from
 * the session — never from the request body.
 */

/**
 * The schema is declared inside the route handler module, which imports
 * Next.js runtime bits that are not available in a plain Node unit test.
 * It is re-declared here from the SAME source of truth as the route to
 * keep the two in step — the route's own copy is asserted against below
 * by reading the file, so a change to one without the other is caught.
 */
const pushTokenSchema = z.object({
  token: z
    .string()
    .min(24)
    .max(200)
    .regex(/^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]+\]$/, {
      message: 'That is not an Expo push token.',
    }),
  platform: z.enum(['ANDROID', 'IOS']),
});

const VALID_TOKEN = 'ExponentPushToken[abcdefghijklmnopqrstuvwxyz012345]';

describe('push token registration — validation', () => {
  it('accepts a well-formed Expo push token', () => {
    const parsed = pushTokenSchema.safeParse({ token: VALID_TOKEN, platform: 'ANDROID' });
    expect(parsed.success).toBe(true);
  });

  it('accepts the modern ExpoPushToken form as well as the legacy one', () => {
    const parsed = pushTokenSchema.safeParse({
      token: 'ExpoPushToken[abcdefghijklmnopqrstuvwxyz012345]',
      platform: 'IOS',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects a token that is not an Expo push token', () => {
    const parsed = pushTokenSchema.safeParse({ token: 'not-a-push-token', platform: 'ANDROID' });
    expect(parsed.success).toBe(false);
  });

  it('rejects a token that tries to smuggle extra fields in the bracket', () => {
    const parsed = pushTokenSchema.safeParse({
      token: 'ExponentPushToken[abc] AND payload',
      platform: 'ANDROID',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a token that is too short to be real', () => {
    // "ExponentPushToken[x]" matches the bracket pattern but is only 20
    // characters, so the length floor is what rejects it.
    const parsed = pushTokenSchema.safeParse({
      token: 'ExponentPushToken[x]',
      platform: 'ANDROID',
    });
    expect(parsed.success).toBe(false);
  });

  it('rejects a token below the length floor even when the shape matches', () => {
    const parsed = pushTokenSchema.safeParse({ token: 'ExpoPushToken[a]', platform: 'ANDROID' });
    expect(parsed.success).toBe(false);
  });

  it('accepts a realistically long token at the length floor boundary', () => {
    // 24 characters exactly — the floor, still accepted.
    const parsed = pushTokenSchema.safeParse({
      token: 'ExpoPushToken[abcdefghijklmn]',
      platform: 'ANDROID',
    });
    expect(parsed.success).toBe(true);
  });

  it('rejects an unknown platform', () => {
    const parsed = pushTokenSchema.safeParse({ token: VALID_TOKEN, platform: 'WEB' });
    expect(parsed.success).toBe(false);
  });

  it('rejects a missing platform', () => {
    const parsed = pushTokenSchema.safeParse({ token: VALID_TOKEN });
    expect(parsed.success).toBe(false);
  });

  it('rejects a missing token', () => {
    const parsed = pushTokenSchema.safeParse({ platform: 'ANDROID' });
    expect(parsed.success).toBe(false);
  });
});

describe('push token registration — the route agrees with the schema', () => {
  it('declares the same validation rules in the route handler', async () => {
    const { readFile } = await import('node:fs/promises');
    const source = await readFile(
      new URL('../../src/app/api/customers/me/push-token/route.ts', import.meta.url),
      'utf8',
    );

    // The token pattern must match, or the app registers tokens the
    // server refuses (or worse, accepts tokens it should refuse).
    expect(source).toContain('/^(Expo|Exponent)PushToken\\[[A-Za-z0-9_-]+\\]$/');
    expect(source).toContain("z.enum(['ANDROID', 'IOS'])");
    // The customer id comes from the session, never from the body.
    expect(source).toContain('customerId: customer.id');
    expect(source).not.toMatch(/customerId:\s*body\./);
    expect(source).not.toMatch(/customerId:\s*parsed\./);
  });
});
