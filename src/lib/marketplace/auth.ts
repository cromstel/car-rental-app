import crypto from 'node:crypto';

import { verifyWebhookSignature } from '@/lib/gps/webhook-verification';

/**
 * Auth for the partner-facing marketplace routes — TODO-CHECKLIST.md §11.
 *
 * Two mechanisms, both already established in this repo rather than
 * invented here:
 *
 *  1. OUTBOUND feed (`GET /api/marketplace/availability`) — a static API
 *     key sent as `x-marketplace-api-key`, compared constant-time against
 *     the comma-separated `MARKETPLACE_PARTNER_API_KEYS` env var. One key
 *     per partner, so a partner can be revoked by removing its key without
 *     touching the others. The feed is fleet data (vehicle list + prices),
 *     which is why it must NOT be anonymous like `/api/availability`.
 *
 *  2. INBOUND webhook (`POST /api/marketplace/bookings`) — HMAC-SHA256 over
 *     the RAW body in the `x-marketplace-signature` header, verified by
 *     the SAME `verifyWebhookSignature` helper the Cartrack/Tramigo GPS
 *     webhooks use (lib/gps/webhook-verification.ts), with the secret in
 *     `MARKETPLACE_WEBHOOK_SECRET`. Signature first, parse second — the
 *     HMAC is over the raw body, exactly like the Paystack webhook.
 *
 * A missing secret throws (deployment fault → 500, noticed) rather than
 * returning false (forged request → 401, looks like an attack) — the same
 * deliberate call the GPS and Paystack webhooks make.
 */
export const MARKETPLACE_API_KEYS_ENV_VAR = 'MARKETPLACE_PARTNER_API_KEYS';
export const MARKETPLACE_WEBHOOK_SECRET_ENV_VAR = 'MARKETPLACE_WEBHOOK_SECRET';
export const MARKETPLACE_SIGNATURE_HEADER = 'x-marketplace-signature';
export const MARKETPLACE_API_KEY_HEADER = 'x-marketplace-api-key';

/** Constant-time string comparison that never throws on length mismatch. */
const safeEqual = (a: string, b: string): boolean => {
  const aBuffer = Buffer.from(a, 'utf8');
  const bBuffer = Buffer.from(b, 'utf8');
  if (aBuffer.length !== bBuffer.length) return false;
  return crypto.timingSafeEqual(aBuffer, bBuffer);
};

/**
 * Is this request's API key one of the registered partner keys?
 * Returns false (not throw) for a missing header — an unauthenticated
 * request is a 401, not a deployment fault.
 */
export const isValidMarketplaceApiKey = (headerValue: string | null): boolean => {
  if (!headerValue) return false;
  const keys = process.env[MARKETPLACE_API_KEYS_ENV_VAR];
  if (!keys) {
    // No keys registered = no partner configured = the feed is closed.
    // Returning false (401) rather than throwing is correct here: this is
    // the steady state until the first partner is onboarded, not a fault.
    return false;
  }
  return keys
    .split(',')
    .map((key) => key.trim())
    .filter((key) => key.length > 0)
    .some((key) => safeEqual(key, headerValue));
};

/**
 * Verify the inbound webhook signature. Throws when the secret is unset —
 * mirroring verifyWebhookSignature's contract so the route can map that to
 * a 500 "secret not configured" response.
 */
export const verifyMarketplaceWebhookSignature = (args: {
  rawBody: string;
  signatureHeader: string | null;
}): boolean =>
  verifyWebhookSignature({
    rawBody: args.rawBody,
    signatureHeader: args.signatureHeader,
    secretEnvName: MARKETPLACE_WEBHOOK_SECRET_ENV_VAR,
  });
