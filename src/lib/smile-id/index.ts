/**
 * Smile ID integration — PRD §6.1, IMPLEMENT.md §6/§9. Server-side only
 * (SMILE_ID_API_KEY never reaches the client). Document Verification (v3):
 * selfie + liveness images + document photo, OCR/biometric-matched.
 *
 * Handles Ghana Card, Passport, and Voter's ID. Matches `idTypeSchema`
 * (src/types/common.ts) exactly — that's the schema governing
 * `Customer.idType`, the field this verifies. Driver's license is a
 * separate concern in this app's data model (Customer.licenseNumber/
 * licenseExpiry, its own plain-upload card on /verify) — not a valid value
 * for `idType`, so it's deliberately not in this union.
 *
 * Confirmed vendor (CLAUDE.md — never swap for an alternative). The browser
 * submits directly to Smile ID's API; this module issues the bearer token
 * server-side (API key never leaves the server) and receives the webhook.
 */

import crypto from 'crypto';

export type SmileIdDocumentType = 'GHANA_CARD' | 'PASSPORT' | 'VOTERS_ID';

export type SmileIdVerificationStatus = 'VERIFIED' | 'REJECTED' | 'PENDING';

type SmileIdConfig = {
  partnerId: string;
  apiKey: string;
  env: 'sandbox' | 'production';
  baseUrl: string;
};

const getConfig = (): SmileIdConfig => {
  const partnerId = process.env.SMILE_ID_PARTNER_ID;
  const apiKey = process.env.SMILE_ID_API_KEY;
  const env = (process.env.SMILE_ID_ENV ?? 'sandbox') as 'sandbox' | 'production';

  if (!partnerId || !apiKey) {
    throw new Error(
      'SMILE_ID_PARTNER_ID and SMILE_ID_API_KEY are not set (.env.example, CLAUDE.md)',
    );
  }

  const baseUrl =
    env === 'production' ? 'https://api.smileidentity.com' : 'https://testapi.smileidentity.com';

  return { partnerId, apiKey, env, baseUrl };
};

export type SmileIdTokenResult = {
  token: string;
  /** The browser submits directly here — returned alongside the token so the
   * client never needs its own copy of SMILE_ID_ENV to avoid drifting from
   * the server's value. */
  submissionBaseUrl: string;
  partnerId: string;
};

/**
 * Issue a short-lived JWT for the browser to submit document/selfie directly
 * to Smile ID. Binds `country` and `callback_url` into the token payload —
 * per Smile ID's v3 token spec, fields bound here are injected server-side
 * into every downstream request that token is used for, overriding anything
 * the client sends, so a compromised browser can never redirect the webhook
 * or claim a different country.
 *
 * /v3/token itself is multipart/form-data, not JSON (confirmed against
 * Smile ID's OpenAPI spec) — do not "simplify" this to JSON.stringify.
 */
export const generateSmileIdToken = async (customerId: string): Promise<SmileIdTokenResult> => {
  const config = getConfig();
  const callbackUrl = `${process.env.BETTER_AUTH_URL}/api/verifications/smile-id/webhook`;

  const body = new FormData();
  body.set('user_id', customerId);
  body.set('product', 'document_verification');
  body.set('payload', JSON.stringify({ country: 'GH', callback_url: callbackUrl }));

  try {
    const response = await fetch(`${config.baseUrl}/v3/token`, {
      method: 'POST',
      headers: {
        'smileid-partner-id': config.partnerId,
        'smileid-api-key': config.apiKey,
      },
      body,
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Smile ID token endpoint failed: ${response.status} ${error}`);
    }

    const data = (await response.json()) as { token?: string };
    if (!data.token) {
      throw new Error('Smile ID token endpoint did not return a token');
    }

    return { token: data.token, submissionBaseUrl: config.baseUrl, partnerId: config.partnerId };
  } catch (error) {
    if (error instanceof Error) throw error;
    throw new Error(`Failed to generate Smile ID token: ${String(error)}`);
  }
};

/**
 * Verify the HMAC-SHA256 signature of a Smile ID webhook.
 * Matches the Paystack pattern: length-check before timingSafeEqual.
 */
export const verifySmileIdWebhookSignature = (
  timestamp: string,
  partnerId: string,
  rawSignature: string,
): boolean => {
  const apiKey = process.env.SMILE_ID_API_KEY;
  if (!apiKey) {
    throw new Error('SMILE_ID_API_KEY not configured (.env.example)');
  }

  const message = `${timestamp + partnerId}sid_request`;
  const computed = crypto.createHmac('sha256', apiKey).update(message).digest('base64');

  const computedBuffer = Buffer.from(computed, 'utf8');
  const providedBuffer = Buffer.from(rawSignature, 'utf8');

  // Length check before timingSafeEqual (prevents RangeError on mismatched lengths)
  if (computedBuffer.length !== providedBuffer.length) {
    return false;
  }

  return crypto.timingSafeEqual(computedBuffer, providedBuffer);
};

/**
 * Map Smile ID's webhook result to a verification status. Real webhook
 * `status` vocabulary (confirmed against Smile ID's own webhook-payload
 * docs): clear | attention | block | error | processing — not just
 * "clear"/other as originally assumed. `block` is a definite rejection,
 * not something to leave stuck in PENDING waiting for a human to notice.
 */
export const mapSmileIdResultToStatus = (
  payload: Record<string, unknown>,
): SmileIdVerificationStatus => {
  // Fraud flag always forces manual review, regardless of status.
  if (payload.fraud) return 'PENDING';

  const status = payload.status as string | undefined;

  switch (status) {
    case 'clear':
      return 'VERIFIED';
    case 'block':
      return 'REJECTED';
    case 'attention':
    case 'error':
    case 'processing': // should never arrive as a terminal webhook status, but default safe
    default:
      return 'PENDING';
  }
};
