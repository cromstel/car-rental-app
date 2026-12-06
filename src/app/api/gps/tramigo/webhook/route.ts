import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { ingestVehicleFix } from '@/lib/gps/ingest';
import { verifyWebhookSignature } from '@/lib/gps/webhook-verification';
import { checkRateLimit } from '@/lib/redis';

/**
 * Tramigo push webhook — same pipeline as the Cartrack webhook (see that
 * route's header comment for the full rationale, the placeholder-payload
 * caveat, and the signature-scheme caveat, all of which apply here
 * identically, with `x-tramigo-signature`/`TRAMIGO_WEBHOOK_SECRET` in the
 * Cartrack route's roles). Kept as a separate route per vendor rather
 * than one shared `[provider]` route because the two vendors' actual push
 * formats will very likely differ once their real docs are available, and
 * a shared route would have to branch on it anyway.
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
  const signature = request.headers.get('x-tramigo-signature');

  let signatureValid: boolean;
  try {
    signatureValid = verifyWebhookSignature({
      rawBody,
      signatureHeader: signature,
      secretEnvName: 'TRAMIGO_WEBHOOK_SECRET',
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
  const rateLimit = await checkRateLimit(`tramigo-webhook:${ip}`, 120, 60);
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
    provider: 'TRAMIGO',
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    speedKph: parsed.data.speedKph ?? null,
    timestamp: parsed.data.timestamp ?? new Date(),
  });

  // Same as the Cartrack route: an unknown device or a fix with no Act 843
  // consent for its covering booking is acknowledged 202, not retried.
  if (!result.ingested) {
    return NextResponse.json(
      { ignored: true, reason: 'reason' in result ? result.reason : 'unknown' },
      { status: 202 },
    );
  }

  return NextResponse.json({ ingested: true, breaches: result.breaches });
};
