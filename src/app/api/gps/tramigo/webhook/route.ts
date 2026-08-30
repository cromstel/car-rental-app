import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { ingestVehicleFix } from '@/lib/gps/ingest';

/**
 * Tramigo push webhook — same pipeline as the Cartrack webhook (see that
 * route's header comment for the full rationale, the placeholder-payload
 * caveat, and the missing-signature-verification warning, all of which
 * apply here identically). Kept as a separate route per vendor rather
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
  const body = await request.json().catch(() => null);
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

  if (!result.ingested) {
    return NextResponse.json({ ignored: true, reason: result.reason }, { status: 202 });
  }

  return NextResponse.json({ ingested: true, breaches: result.breaches });
};
