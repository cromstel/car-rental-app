import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { ingestVehicleFix } from '@/lib/gps/ingest';
import { verifyWebhookSignature } from '@/lib/gps/webhook-verification';
import { checkRateLimit } from '@/lib/redis';

/**
 * Cartrack push webhook — receives a location fix and hands it to the
 * shared ingestion pipeline (GPSTrackingLog write + geofence evaluation +
 * GEOFENCE Incident on breach). See lib/gps/ingest.ts's header for why
 * this is push-triggered rather than polled.
 *
 * **The payload shape below is a placeholder, not a confirmed vendor
 * contract.** TODO-CHECKLIST.md §8 flags that no Cartrack docs or
 * credentials are reachable from any environment this project has been
 * built in — the same reason lib/gps/cartrack/index.ts's client methods
 * still throw "not yet implemented". `{ deviceId, lat, lng, speedKph?,
 * timestamp? }` is a reasonable guess at a webhook body, not a verified
 * one. **Before this goes live: (1) replace this shape with Cartrack's
 * actual push-webhook payload once their docs are reachable, and (2)
 * confirm the signature header name** — the scheme here delegates to
 * lib/gps/webhook-verification.ts (HMAC-SHA256 over the raw body, secret
 * in CARTRACK_WEBHOOK_SECRET), but `x-cartrack-signature` is a
 * placeholder modelled on Paystack's `x-paystack-signature`, not a
 * vendor-published header. Until verification was added, ANY caller who
 * found this URL could inject fake vehicle positions and trigger geofence
 * incidents; now a request without a valid signature is rejected 401 and
 * a missing secret is a loud 500.
 */
const fixSchema = z.object({
  deviceId: z.string().min(1),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  speedKph: z.coerce.number().nonnegative().optional(),
  timestamp: z.coerce.date().optional(),
});

export const POST = async (request: NextRequest) => {
  // Signature first, parse second — the HMAC is over the RAW body.
  const rawBody = await request.text();
  const signature = request.headers.get('x-cartrack-signature');

  let signatureValid: boolean;
  try {
    signatureValid = verifyWebhookSignature({
      rawBody,
      signatureHeader: signature,
      secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Webhook secret not configured' },
      { status: 500 },
    );
  }

  if (!signatureValid) {
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // Rate limit after signature verification. Limit: 120 req/min (high frequency tracking pings).
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ??
    request.headers.get('x-real-ip') ??
    'unknown';
  const rateLimit = await checkRateLimit(`cartrack-webhook:${ip}`, 120, 60);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again later.',
        statusCode: 429,
      },
      {
        status: 429,
        headers: {
          'Retry-After': '60',
          'X-RateLimit-Limit': '120',
          'X-RateLimit-Remaining': '0',
        },
      },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Malformed JSON' }, { status: 400 });
  }

  const parsed = fixSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const result = await ingestVehicleFix({
    gpsDeviceId: parsed.data.deviceId,
    provider: 'CARTRACK',
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    speedKph: parsed.data.speedKph ?? null,
    timestamp: parsed.data.timestamp ?? new Date(),
  });

  // A device this fleet doesn't recognize, or a fix whose covering booking
  // has no Act 843 tracking consent, is not something the vendor should
  // retry over — acknowledge with 202 rather than error. The vendor has done
  // its job (delivered the fix); what happens to it is our policy decision,
  // and retrying would not change it.
  if (!result.ingested) {
    return NextResponse.json(
      { ignored: true, reason: 'reason' in result ? result.reason : 'unknown' },
      { status: 202 },
    );
  }

  return NextResponse.json({ ingested: true, breaches: result.breaches });
};
