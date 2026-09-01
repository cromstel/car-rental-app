import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { verifySmileIdWebhookSignature } from '@/lib/smile-id';

/**
 * Smile ID webhook signature verification — mirrors the Paystack pattern
 * (tests/unit/paystack-webhook-signature.test.ts) but with HMAC-SHA256 and
 * a different message format: timestamp + partnerId + 'sid_request' (fixed
 * string, not a field in the payload).
 *
 * The regression guard (wrong-length-signature → throw) applies here too.
 */

const API_KEY = 'test-api-key';
const PARTNER_ID = 'test-partner-id';
const TIMESTAMP = '2026-09-01T12:00:00Z';

const sign = (timestamp: string, partnerId: string, apiKey = API_KEY) =>
  crypto
    .createHmac('sha256', apiKey)
    .update(`${timestamp + partnerId}sid_request`)
    .digest('base64');

let originalApiKey: string | undefined;

beforeEach(() => {
  originalApiKey = process.env.SMILE_ID_API_KEY;
  process.env.SMILE_ID_API_KEY = API_KEY;
});

afterEach(() => {
  if (originalApiKey === undefined) delete process.env.SMILE_ID_API_KEY;
  else process.env.SMILE_ID_API_KEY = originalApiKey;
});

describe('verifySmileIdWebhookSignature', () => {
  it('accepts a correctly signed webhook', () => {
    const signature = sign(TIMESTAMP, PARTNER_ID);
    expect(verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, signature)).toBe(true);
  });

  it('rejects a webhook signed with the wrong API key', () => {
    const signature = sign(TIMESTAMP, PARTNER_ID, 'not-the-api-key');
    expect(verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, signature)).toBe(false);
  });

  it('rejects a webhook if the timestamp is altered', () => {
    const goodSignature = sign(TIMESTAMP, PARTNER_ID);
    const wrongTimestamp = '2026-09-01T13:00:00Z';
    expect(verifySmileIdWebhookSignature(wrongTimestamp, PARTNER_ID, goodSignature)).toBe(false);
  });

  it('rejects a webhook if the partner ID is altered', () => {
    const goodSignature = sign(TIMESTAMP, PARTNER_ID);
    const wrongPartnerId = 'different-partner-id';
    expect(verifySmileIdWebhookSignature(TIMESTAMP, wrongPartnerId, goodSignature)).toBe(false);
  });

  it('rejects a wrong-length signature without throwing (regression guard)', () => {
    expect(() => verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, 'deadbeef')).not.toThrow();
    expect(verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, 'deadbeef')).toBe(false);
  });

  it('rejects an over-long signature without throwing', () => {
    const signature = sign(TIMESTAMP, PARTNER_ID);
    expect(verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, `${signature}extra`)).toBe(false);
  });

  it('rejects arbitrary junk of any length without throwing', () => {
    ['x', '💥', 'a'.repeat(1000), ' '].forEach((junk) => {
      expect(() => verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, junk)).not.toThrow();
      expect(verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, junk)).toBe(false);
    });
  });

  it('throws a clear error when the API key is not configured', () => {
    delete process.env.SMILE_ID_API_KEY;
    const signature = sign(TIMESTAMP, PARTNER_ID);
    expect(() => verifySmileIdWebhookSignature(TIMESTAMP, PARTNER_ID, signature)).toThrow(
      /SMILE_ID_API_KEY/,
    );
  });
});
