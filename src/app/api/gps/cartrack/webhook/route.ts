import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { ingestVehicleFix } from '@/lib/gps/ingest';
import { verifyWebhookSignature } from '@/lib/gps/webhook-verification';

const cartrackWebhookSchema = z.object({
  deviceId: z.string().min(1),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  speedKph: z.number().nonnegative().optional(),
  timestamp: z.coerce.date().optional(),
});

export const POST = async (request: NextRequest) => {
  const rawBody = await request.text();
  const signatureHeader = request.headers.get('x-cartrack-signature');

  if (
    !verifyWebhookSignature({
      rawBody,
      signatureHeader,
      secretEnvName: 'CARTRACK_WEBHOOK_SECRET',
    })
  ) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  let json: unknown;
  try {
    json = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const parsed = cartrackWebhookSchema.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid payload structure', issues: parsed.error.issues }, { status: 400 });
  }

  const result = await ingestVehicleFix({
    gpsDeviceId: parsed.data.deviceId,
    provider: 'CARTRACK',
    lat: parsed.data.lat,
    lng: parsed.data.lng,
    speedKph: parsed.data.speedKph ?? null,
    timestamp: parsed.data.timestamp ?? new Date(),
  });

  if (!result.ingested) {
    return NextResponse.json({ ignored: true, reason: 'UNKNOWN_DEVICE' }, { status: 202 });
  }

  return NextResponse.json({ ingested: true, breaches: result.breaches });
};
