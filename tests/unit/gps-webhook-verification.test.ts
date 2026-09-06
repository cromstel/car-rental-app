import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { verifyWebhookSignature } from '@/lib/gps/webhook-verification';

/**
 * GPS webhook signature verification — every input here is attacker-
 * controlled (a webhook URL is discoverable, so a forged request is
 * trivial to craft until the HMAC gate rejects it).
 */

const SECRET = 'test-gps-webhook-secret';
const BODY = JSON.stringify({ deviceId: 'dev-1', lat: 5.55, lng: -0.2 });

const sign = (body: string, secret = SECRET) =>
  crypto.createHmac('sha256', secret).update(body).digest('hex');

let originalSecret: string | undefined;

beforeEach(() => {
  originalSecret = process.env.CARTRACK_WEBHOOK_SECRET;
  process.env.CARTRACK_WEBHOOK_SECRET = SECRET;
});

afterEach(() => {
  if (originalSecret === undefined) delete process.env.CARTRACK_WEBHOOK_SECRET;
  else process.env.CARTRACK_WEBHOOK_SECRET = originalSecret;
});

describe('verifyWebhookSignature', () => {
  it('accepts a correctly signed payload', () => {
    expect(
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: sign(BODY),
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).toBe(true);
  });

  it('rejects a payload signed with the wrong secret', () => {
    expect(
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: sign(BODY, 'not-the-secret'),
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).toBe(false);
  });

  it('rejects a tampered body even when the signature is well-formed', () => {
    const tampered = JSON.stringify({ deviceId: 'dev-other', lat: 6.1, lng: -1.4 });
    expect(
      verifyWebhookSignature({
        rawBody: tampered,
        signatureHeader: sign(BODY),
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).toBe(false);
  });

  it('rejects a missing signature header without throwing', () => {
    expect(
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: null,
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).toBe(false);
    expect(
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: '',
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).toBe(false);
  });

  it('rejects a wrong-length signature instead of throwing (timingSafeEqual RangeError regression)', () => {
    expect(() =>
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: 'deadbeef',
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).not.toThrow();
    expect(
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: 'deadbeef',
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).toBe(false);
  });

  it('rejects non-hex junk of arbitrary length without throwing', () => {
    ['x', '??', 'a'.repeat(1000), '\u0000'].forEach((junk) => {
      expect(() =>
        verifyWebhookSignature({
          rawBody: BODY,
          signatureHeader: junk,
          secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
        }),
      ).not.toThrow();
      expect(
        verifyWebhookSignature({
          rawBody: BODY,
          signatureHeader: junk,
          secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
        }),
      ).toBe(false);
    });
  });

  it('throws a clear error when the secret is not configured', () => {
    delete process.env.CARTRACK_WEBHOOK_SECRET;
    expect(() =>
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: sign(BODY),
        secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
      }),
    ).toThrow(/CARTRACK_WEBHOOK_SECRET/);
  });

  it('uses the env variable named by secretEnvName, so each vendor stays isolated', () => {
    delete process.env.CARTRACK_WEBHOOK_SECRET;
    process.env.TRAMIGO_WEBHOOK_SECRET = SECRET;
    expect(
      verifyWebhookSignature({
        rawBody: BODY,
        signatureHeader: sign(BODY),
        secretEnvName: 'TRAMIGO_WEBHOOK_SECRET',
      }),
    ).toBe(true);
  });
});
