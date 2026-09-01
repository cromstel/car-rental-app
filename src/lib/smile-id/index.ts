/**
 * Smile ID integration — PRD §6.1, IMPLEMENT.md §6/§9. Server-side only
 * (SMILE_ID_API_KEY never reaches the client). Document Verification (v3):
 * selfie + liveness images + document photo, OCR/biometric-matched.
 *
 * Handles Ghana Card, Passport, Voter's ID, and Driver's License verification.
 * Confirmed vendor (CLAUDE.md — never swap for an alternative). The browser
 * submits directly to Smile ID's API; this module issues the bearer token
 * server-side (API key never leaves the server) and receives the webhook.
 */

import crypto from 'crypto';

export type SmileIdDocumentType = 'GHANA_CARD' | 'PASSPORT' | 'VOTERS_ID' | 'DRIVERS_LICENSE';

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

/** Issue a server-signed JWT for the browser to submit document/selfie. */
export const generateSmileIdToken = async (customerId: string): Promise<string> => {
  const config = getConfig();

  try {
    const response = await fetch(`${config.baseUrl}/v3/token`, {
      method: 'POST',
      headers: {
        'smileid-partner-id': config.partnerId,
        'smileid-api-key': config.apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        user_id: customerId,
        product: 'document_verification',
        payload: { country: 'GH' },
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      throw new Error(`Smile ID token endpoint failed: ${response.status} ${error}`);
    }

    const data = (await response.json()) as { success: boolean; token?: string };
    if (!data.token) {
      throw new Error('Smile ID token endpoint did not return a token');
    }

    return data.token;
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

/** Map Smile ID's webhook result to a verification status. */
export const mapSmileIdResultToStatus = (
  payload: Record<string, unknown>,
): SmileIdVerificationStatus => {
  const status = payload.status as string | undefined;

  if (status === 'clear' && !payload.fraud) {
    return 'VERIFIED';
  }

  return 'PENDING';
};
