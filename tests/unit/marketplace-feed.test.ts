import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  isValidMarketplaceApiKey,
  MARKETPLACE_API_KEYS_ENV_VAR,
  MARKETPLACE_WEBHOOK_SECRET_ENV_VAR,
  verifyMarketplaceWebhookSignature,
} from '@/lib/marketplace/auth';
import { toFeedPage, toListingPayload, type FeedVehicle } from '@/lib/marketplace/feed';
import {
  InboundBookingValidationError,
  inboundBookingEnvelopeSchema,
  parseInboundBooking,
  parseInboundBookingEnvelope,
} from '@/lib/marketplace/inbound';
import type { RentalQuote } from '@/lib/pricing';

/**
 * The marketplace layer's pure parts — TODO-CHECKLIST.md §11 (PRD §6.12).
 *
 * Everything here is attacker-controlled once the signature gate is passed,
 * so the tests are mostly about what the layer REFUSES. The three
 * properties that matter:
 *
 *   1. The feed never carries customer data — only vehicle identity,
 *      branch, window and price.
 *   2. The inbound body cannot carry a price, a channel, or a consent
 *      stamp; those are all decided server-side.
 *   3. The API key and the webhook signature both fail closed, and
 *      neither throws on a length mismatch (the `timingSafeEqual`
 *      RangeError bug class).
 */

const SECRET = 'test-marketplace-webhook-secret';
const PARTNER_KEY = 'partner-key-alpha';
const OTHER_PARTNER_KEY = 'partner-key-beta';

const sign = (body: string, secret = SECRET) =>
  crypto.createHmac('sha256', secret).update(body).digest('hex');

let originalKeys: string | undefined;
let originalSecret: string | undefined;

beforeEach(() => {
  originalKeys = process.env[MARKETPLACE_API_KEYS_ENV_VAR];
  originalSecret = process.env[MARKETPLACE_WEBHOOK_SECRET_ENV_VAR];
  process.env[MARKETPLACE_API_KEYS_ENV_VAR] = `${PARTNER_KEY}, ${OTHER_PARTNER_KEY}`;
  process.env[MARKETPLACE_WEBHOOK_SECRET_ENV_VAR] = SECRET;
});

afterEach(() => {
  if (originalKeys === undefined) delete process.env[MARKETPLACE_API_KEYS_ENV_VAR];
  else process.env[MARKETPLACE_API_KEYS_ENV_VAR] = originalKeys;
  if (originalSecret === undefined) delete process.env[MARKETPLACE_WEBHOOK_SECRET_ENV_VAR];
  else process.env[MARKETPLACE_WEBHOOK_SECRET_ENV_VAR] = originalSecret;
});

const VEHICLE: FeedVehicle = {
  id: 'veh-1',
  make: 'Toyota',
  model: 'Corolla',
  year: 2024,
  plateNumber: 'GT-1234-24',
  branchId: 'branch-accra',
  vehicleType: { name: 'Compact' },
  branch: { name: 'Accra Airport' },
};

const QUOTE: RentalQuote = {
  days: 3,
  subtotalGhs: 1500,
  discountGhs: 150,
  oneWayFeeGhs: 0,
  totalTaxGhs: 270,
  totalGhs: 1620,
  depositGhs: 500,
  totalDueAtBookingGhs: 1620,
  taxLines: [],
} as unknown as RentalQuote;

describe('the partner availability feed', () => {
  it('carries vehicle identity, branch, window and price — and nothing else', () => {
    const payload = toListingPayload(
      VEHICLE,
      {
        startDate: new Date('2026-12-10T00:00:00.000Z'),
        endDate: new Date('2026-12-13T00:00:00.000Z'),
      },
      QUOTE,
    );

    expect(payload).toEqual({
      vehicleId: 'veh-1',
      make: 'Toyota',
      model: 'Corolla',
      year: 2024,
      plateNumber: 'GT-1234-24',
      vehicleType: 'Compact',
      branchId: 'branch-accra',
      branchName: 'Accra Airport',
      period: {
        startDate: '2026-12-10T00:00:00.000Z',
        endDate: '2026-12-13T00:00:00.000Z',
      },
      pricing: {
        days: 3,
        subtotalGhs: 1500,
        discountGhs: 150,
        oneWayFeeGhs: 0,
        totalTaxGhs: 270,
        totalGhs: 1620,
        depositGhs: 500,
        totalDueAtBookingGhs: 1620,
      },
    });
  });

  it('exposes no customer field — the feed is a sales surface, not a data export', () => {
    const payload = toListingPayload(
      VEHICLE,
      {
        startDate: new Date('2026-12-10T00:00:00.000Z'),
        endDate: new Date('2026-12-13T00:00:00.000Z'),
      },
      QUOTE,
    );
    const keys = Object.keys(payload);
    expect(keys).not.toContain('customerId');
    expect(keys).not.toContain('customerEmail');
    expect(keys).not.toContain('customerPhone');
    expect(keys).not.toContain('gpsDeviceId');
    expect(JSON.stringify(payload)).not.toMatch(/customer/i);
  });

  it('wraps a page with its own numbering and a staleness timestamp', () => {
    const page = toFeedPage(
      [],
      { page: 2, pageSize: 20, total: 0 },
      new Date('2026-12-05T00:00:00.000Z'),
    );
    expect(page).toEqual({
      data: [],
      page: 2,
      pageSize: 20,
      total: 0,
      generatedAt: '2026-12-05T00:00:00.000Z',
    });
  });
});

describe('the partner API key', () => {
  it('accepts any registered partner key', () => {
    expect(isValidMarketplaceApiKey(PARTNER_KEY)).toBe(true);
    expect(isValidMarketplaceApiKey(OTHER_PARTNER_KEY)).toBe(true);
  });

  it('rejects an unregistered key', () => {
    expect(isValidMarketplaceApiKey('partner-key-gamma')).toBe(false);
  });

  it('rejects a missing header', () => {
    expect(isValidMarketplaceApiKey(null)).toBe(false);
    expect(isValidMarketplaceApiKey('')).toBe(false);
  });

  it('fails closed when no keys are registered — the feed is closed, not open', () => {
    delete process.env[MARKETPLACE_API_KEYS_ENV_VAR];
    expect(isValidMarketplaceApiKey(PARTNER_KEY)).toBe(false);
  });

  it('ignores whitespace around a configured key', () => {
    process.env[MARKETPLACE_API_KEYS_ENV_VAR] = '  , partner-key-alpha ,  ';
    expect(isValidMarketplaceApiKey(PARTNER_KEY)).toBe(true);
  });

  it('rejects a wrong-length key without throwing (timingSafeEqual RangeError regression)', () => {
    expect(() => isValidMarketplaceApiKey('short')).not.toThrow();
    expect(isValidMarketplaceApiKey('short')).toBe(false);
    expect(isValidMarketplaceApiKey('x'.repeat(1000))).toBe(false);
  });
});

describe('the inbound webhook signature', () => {
  it('accepts a correctly signed payload', () => {
    const body = JSON.stringify({ partnerReference: 'p-1' });
    expect(verifyMarketplaceWebhookSignature({ rawBody: body, signatureHeader: sign(body) })).toBe(
      true,
    );
  });

  it('rejects a payload signed with the wrong secret', () => {
    const body = JSON.stringify({ partnerReference: 'p-1' });
    expect(
      verifyMarketplaceWebhookSignature({
        rawBody: body,
        signatureHeader: sign(body, 'not-the-secret'),
      }),
    ).toBe(false);
  });

  it('rejects a tampered body even when the signature is well-formed', () => {
    const signed = JSON.stringify({ partnerReference: 'p-1' });
    const tampered = JSON.stringify({ partnerReference: 'p-2' });
    expect(
      verifyMarketplaceWebhookSignature({
        rawBody: tampered,
        signatureHeader: sign(signed),
      }),
    ).toBe(false);
  });

  it('rejects a missing signature header without throwing', () => {
    expect(verifyMarketplaceWebhookSignature({ rawBody: '{}', signatureHeader: null })).toBe(false);
  });

  it('rejects a wrong-length signature instead of throwing', () => {
    expect(() =>
      verifyMarketplaceWebhookSignature({ rawBody: '{}', signatureHeader: 'deadbeef' }),
    ).not.toThrow();
    expect(verifyMarketplaceWebhookSignature({ rawBody: '{}', signatureHeader: 'deadbeef' })).toBe(
      false,
    );
  });

  it('throws a clear error when the secret is not configured', () => {
    delete process.env[MARKETPLACE_WEBHOOK_SECRET_ENV_VAR];
    expect(() =>
      verifyMarketplaceWebhookSignature({ rawBody: '{}', signatureHeader: sign('{}') }),
    ).toThrow(/MARKETPLACE_WEBHOOK_SECRET/);
  });
});

describe('the inbound booking body', () => {
  const VALID = {
    partnerReference: 'partner-order-8812',
    vehicleId: 'veh-1',
    pickupBranchId: 'branch-accra',
    dropoffBranchId: 'branch-accra',
    startDate: '2026-12-10T00:00:00.000Z',
    endDate: '2026-12-13T00:00:00.000Z',
    customerId: 'cus-1',
    paymentMethod: 'CARD',
  };

  it('parses a valid body into the internal request shape', () => {
    const parsed = parseInboundBooking(VALID);
    expect(parsed.partnerReference).toBe('partner-order-8812');
    expect(parsed.startDate).toBeInstanceOf(Date);
    expect(parsed.endDate.getTime()).toBeGreaterThan(parsed.startDate.getTime());
  });

  it('refuses a body whose end date is not after its start date', () => {
    expect(() => parseInboundBooking({ ...VALID, endDate: '2026-12-08T00:00:00.000Z' })).toThrow(
      InboundBookingValidationError,
    );
  });

  it('refuses a body with no partner reference — the idempotency key is mandatory', () => {
    const { partnerReference: _omitted, ...withoutReference } = VALID;
    expect(() => parseInboundBooking(withoutReference)).toThrow(InboundBookingValidationError);
  });

  it('carries no price field — the price is always recomputed server-side', () => {
    const parsed = parseInboundBooking({ ...VALID, totalGhs: 1, priceGhs: 1, amountGhs: 1 });
    expect(parsed).not.toHaveProperty('totalGhs');
    expect(parsed).not.toHaveProperty('priceGhs');
    expect(parsed).not.toHaveProperty('amountGhs');
  });

  it('carries no source channel — the channel is minted by the server, not the partner', () => {
    const parsed = parseInboundBooking({ ...VALID, sourceChannel: 'DIRECT' });
    expect(parsed).not.toHaveProperty('sourceChannel');
  });

  it('carries no GPS consent — only the customer can give it (Act 843)', () => {
    const parsed = parseInboundBooking({
      ...VALID,
      gpsTrackingConsent: true,
      gpsConsentAcceptedAt: '2026-12-05T00:00:00.000Z',
    });
    expect(parsed).not.toHaveProperty('gpsTrackingConsent');
    expect(parsed).not.toHaveProperty('gpsConsentAcceptedAt');
  });

  it('carries no loyalty redemption — a partner has no customer session to spend from', () => {
    const parsed = parseInboundBooking({ ...VALID, pointsToRedeem: 5000 });
    expect(parsed).not.toHaveProperty('pointsToRedeem');
  });

  it('rejects an unknown payment method', () => {
    expect(() => parseInboundBooking({ ...VALID, paymentMethod: 'CRYPTO' })).toThrow(
      InboundBookingValidationError,
    );
  });

  it('rejects a body missing the named customer — a partner cannot book for nobody', () => {
    const { customerId: _omitted, ...withoutCustomer } = VALID;
    expect(() => parseInboundBooking(withoutCustomer)).toThrow(InboundBookingValidationError);
  });
});

describe('the inbound webhook envelope', () => {
  const VALID = {
    partnerReference: 'partner-order-8812',
    vehicleId: 'veh-1',
    pickupBranchId: 'branch-accra',
    dropoffBranchId: 'branch-accra',
    startDate: '2026-12-10T00:00:00.000Z',
    endDate: '2026-12-13T00:00:00.000Z',
    customerId: 'cus-1',
    paymentMethod: 'CARD',
  };

  it('accepts the booking.created envelope', () => {
    const parsed = parseInboundBookingEnvelope({ event: 'booking.created', data: VALID });
    expect(parsed.event).toBe('booking.created');
    expect(parsed.data.partnerReference).toBe('partner-order-8812');
  });

  it('refuses any other event type', () => {
    expect(() => parseInboundBookingEnvelope({ event: 'booking.cancelled', data: VALID })).toThrow(
      InboundBookingValidationError,
    );
  });

  it('refuses an envelope whose data is not a valid booking', () => {
    expect(
      inboundBookingEnvelopeSchema.safeParse({ event: 'booking.created', data: { event: 'x' } })
        .success,
    ).toBe(false);
  });
});
