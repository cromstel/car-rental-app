import crypto from 'node:crypto';

/**
 * Shared signature verification for the Cartrack and Tramigo GPS push
 * webhooks (app/api/gps/<vendor>/webhook/route.ts).
 *
 * Same discipline as the Paystack webhook (lib/paystack/index.ts): the
 * HMAC is computed over the RAW body, so callers must verify against
 * `request.text()` BEFORE `JSON.parse`, and both "launch integration" and
 * "compare the digest" are constant-time against a length check.
 *
 * **Vendor caveat (identical to the placeholder payload shapes):** neither
 * Cartrack's nor Tramigo's real signature scheme is reachable from any
 * environment this project has been built in (TODO-CHECKLIST.md §8), so
 * the exact header name used by the routes is a documented placeholder
 * (`x-<vendor>-signature`) modelled on Paystack's `x-paystack-signature`.
 * The HMAC-SHA256-over-raw-body scheme and these env vars are the right
 * *mechanism*; the header name is the one thing to re-confirm against
 * vendor docs before this goes live.
 *
 * A missing secret throws rather than returning false on purpose — same
 * call as Paystack: an unset secret is a deployment fault (every legit
 * webhook 500s and gets noticed), not a forged request (401 that looks
 * like an attack while real GPS fixes silently never arrive).
 */
export const verifyWebhookSignature = ({
  rawBody,
  signatureHeader,
  secretEnvName,
}: {
  rawBody: string;
  signatureHeader: string | null;
  secretEnvName: string;
}): boolean => {
  if (!signatureHeader) return false;

  const secret = process.env[secretEnvName];
  if (!secret) {
    throw new Error(`${secretEnvName} is not set (.env.example, IMPLEMENT.md §4)`);
  }

  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const providedBuffer = Buffer.from(signatureHeader, 'utf8');
  if (expectedBuffer.length !== providedBuffer.length) return false;
  return crypto.timingSafeEqual(expectedBuffer, providedBuffer);
};
