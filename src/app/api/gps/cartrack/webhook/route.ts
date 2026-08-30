import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { ingestVehicleFix } from '@/lib/gps/ingest';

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
 * actual push-webhook payload once their docs are reachable, and (2) add
 * signature verification** — there is no `CARTRACK_WEBHOOK_SECRET` in the
 * env registry (src/lib/env/registry.ts) because the verification scheme
 * isn't known yet either, so right now ANY caller who finds this URL can
 * inject fake vehicle positions and trigger geofence incidents. Compare
 * to /api/payments/paystack/webhook, which does verify — this route
 * should end up looking like that one.
 */
const fixSchema = z.object({
  deviceId: z.string().min(1),
  lat: z.coerce.number().min(-90).max(90),
  lng: z.coerce.number().min(-180).max(180),
  speedKph: z.coerce.number().nonnegative().optional(),
  timestamp: z.coerce.date().optional(),
});

export const POST = async (request: NextRequest) => {
  const body = await request.json().catch(() => null);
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

  // A device this fleet doesn't recognize is not something the vendor
  // should retry over — acknowledge with 202 rather than error.
  if (!result.ingested) {
    return NextResponse.json({ ignored: true, reason: result.reason }, { status: 202 });
  }

  return NextResponse.json({ ingested: true, breaches: result.breaches });
};
