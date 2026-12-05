/* eslint-disable no-console -- this script IS a console report; its output
   is the deliverable, so per-line disables would outnumber the code. */
import 'dotenv/config';

import { prisma } from '../src/lib/db/prisma';
import { ingestVehicleFix } from '../src/lib/gps/ingest';
import { summarizeTrip, type TrackPoint } from '../src/lib/gps/telemetry';

/**
 * End-to-end check of geofence ingestion and trip history — PRD §6.8.
 *
 * `npx tsx scripts/verify-geofence.ts`. Creates its own fixtures under a
 * `verify-geofence` id prefix and deletes them again — same convention as
 * verify-sos.ts.
 *
 * The unit tests (tests/unit/gps-telemetry.test.ts) prove
 * `detectGeofenceBreach` and `summarizeTrip` are correct in isolation.
 * This proves the part that only exists once a database is involved:
 * that a real fix landing through `ingestVehicleFix` writes a
 * GPSTrackingLog row, that a genuine boundary crossing creates exactly
 * one GEOFENCE Incident (not one per reading while outside), that
 * re-entering and leaving again re-arms the alert, and that a trip's
 * distance/duration come out sane when computed from stored fixes.
 */
const PREFIX = 'verify-geofence';

let failures = 0;
const check = (label: string, actual: unknown, expected: unknown) => {
  const ok = JSON.stringify(actual) === JSON.stringify(expected);
  if (!ok) failures += 1;
  console.log(
    `${ok ? '  ok  ' : '  FAIL'} ${label}${ok ? '' : ` — expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`}`,
  );
};

const cleanup = async () => {
  await prisma.incident.deleteMany({ where: { vehicleId: { startsWith: PREFIX } } });
  await prisma.gPSTrackingLog.deleteMany({ where: { vehicleId: { startsWith: PREFIX } } });
  await prisma.geofenceVehicleState.deleteMany({ where: { vehicleId: { startsWith: PREFIX } } });
  await prisma.geofence.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.booking.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.vehicle.deleteMany({ where: { id: { startsWith: PREFIX } } });
  await prisma.customer.deleteMany({ where: { id: { startsWith: PREFIX } } });
};

// Accra, and a point ~14km away — well outside a 5km fence and well past
// the 150m jitter tolerance either way.
const ACCRA = { lat: 5.6037, lng: -0.187 };
const OUTSIDE_ACCRA = { lat: 5.72, lng: -0.187 };

const main = async () => {
  await cleanup();

  const branch = await prisma.branch.findFirstOrThrow();
  const vehicleType = await prisma.vehicleType.findFirstOrThrow();

  const vehicle = await prisma.vehicle.create({
    data: {
      id: `${PREFIX}-veh`,
      branchId: branch.id,
      vehicleTypeId: vehicleType.id,
      make: 'Toyota',
      model: 'Corolla',
      year: 2023,
      color: 'Silver',
      plateNumber: 'GS-GEO-24',
      vin: `VIN-${PREFIX}`,
      status: 'BOOKED',
      gpsDeviceId: 'device-geo-1',
      gpsProvider: 'CARTRACK',
    },
  });

  const fence = await prisma.geofence.create({
    data: {
      id: `${PREFIX}-fence`,
      name: 'Verify Accra fence',
      kind: 'CIRCLE',
      centreLat: ACCRA.lat,
      centreLng: ACCRA.lng,
      radiusKm: 5,
      active: true,
    },
  });

  const fix = (point: { lat: number; lng: number }, minutesAgo: number) =>
    ingestVehicleFix({
      gpsDeviceId: 'device-geo-1',
      provider: 'CARTRACK',
      lat: point.lat,
      lng: point.lng,
      timestamp: new Date(Date.now() - minutesAgo * 60_000),
    });

  console.log('\n1. An unknown device is ignored, not crashed on');
  {
    const result = await ingestVehicleFix({
      gpsDeviceId: 'device-does-not-exist',
      provider: 'CARTRACK',
      lat: ACCRA.lat,
      lng: ACCRA.lng,
      timestamp: new Date(),
    });
    check('ingest result', result, { ingested: false, reason: 'UNKNOWN_DEVICE' });
  }

  console.log('\n2. The first fix, inside the fence, raises nothing');
  {
    const result = await fix(ACCRA, 50);
    check('ingested', result.ingested, true);
    check('no breach on the first inside reading', 'breaches' in result && result.breaches, 0);

    const state = await prisma.geofenceVehicleState.findUnique({
      where: { geofenceId_vehicleId: { geofenceId: fence.id, vehicleId: vehicle.id } },
    });
    check('state recorded as inside', state?.wasInside, true);
  }

  console.log('\n3. Leaving the fence raises exactly one GEOFENCE incident');
  {
    const result = await fix(OUTSIDE_ACCRA, 40);
    check('ingested', result.ingested, true);
    check('one breach on the transition', 'breaches' in result && result.breaches, 1);

    const incidents = await prisma.incident.findMany({
      where: { vehicleId: vehicle.id, type: 'GEOFENCE' },
    });
    check('exactly one GEOFENCE incident exists', incidents.length, 1);
    check('incident is OPEN', incidents[0]?.status, 'OPEN');
  }

  console.log('\n4. Staying outside does not raise a second incident');
  {
    await fix({ lat: OUTSIDE_ACCRA.lat + 0.01, lng: OUTSIDE_ACCRA.lng }, 30);
    const incidents = await prisma.incident.findMany({
      where: { vehicleId: vehicle.id, type: 'GEOFENCE' },
    });
    check('still exactly one GEOFENCE incident', incidents.length, 1);
  }

  console.log('\n5. Returning inside, then leaving again, re-arms the alert');
  {
    await fix(ACCRA, 20);
    const state = await prisma.geofenceVehicleState.findUnique({
      where: { geofenceId_vehicleId: { geofenceId: fence.id, vehicleId: vehicle.id } },
    });
    check('state back to inside', state?.wasInside, true);

    await fix(OUTSIDE_ACCRA, 10);
    const incidents = await prisma.incident.findMany({
      where: { vehicleId: vehicle.id, type: 'GEOFENCE' },
    });
    check('a second incident after re-entering and leaving again', incidents.length, 2);
  }

  console.log('\n6. Trip history summarizes stored fixes for a rental');
  {
    const customer = await prisma.customer.create({
      data: {
        id: `${PREFIX}-cust`,
        fullName: 'Verify Geofence',
        dateOfBirth: new Date('1990-01-01'),
        phone: '+233200000010',
        email: `${PREFIX}@example.test`,
        residentialAddress: '1 Test Road, Accra',
        ghanaPostGpsCode: 'GA-000-0002',
        idType: 'Ghana Card',
        idNumber: 'GHA-GEO',
        licenseNumber: 'DL-GEO',
        licenseExpiry: new Date('2030-01-01'),
        verificationStatus: 'VERIFIED',
      },
    });

    const booking = await prisma.booking.create({
      data: {
        id: `${PREFIX}-bk`,
        customerId: customer.id,
        vehicleId: vehicle.id,
        pickupBranchId: branch.id,
        dropoffBranchId: branch.id,
        startDate: new Date(Date.now() - 3600_000),
        endDate: new Date(),
        status: 'COMPLETED',
        baseAmountGhs: 500,
        depositGhs: 200,
        totalGhs: 500,
        gpsConsentAcceptedAt: new Date(),
      },
    });

    const logs = await prisma.gPSTrackingLog.findMany({
      where: {
        vehicleId: vehicle.id,
        timestamp: { gte: booking.startDate, lte: booking.endDate ?? new Date() },
      },
      orderBy: { timestamp: 'asc' },
    });
    check('all five fixes fall inside the booking window', logs.length, 5);

    const points: TrackPoint[] = logs.map((log) => ({
      lat: log.lat,
      lng: log.lng,
      speedKph: log.speedKph,
      timestamp: log.timestamp,
    }));
    const summary = summarizeTrip(points);
    check('trip has a positive distance', summary.distanceKm > 0, true);
    check('trip point count matches', summary.pointCount, 5);
    check(
      'trip has a start and end',
      [summary.startedAt !== null, summary.endedAt !== null],
      [true, true],
    );
  }

  await cleanup();
  console.log(
    `\n${failures === 0 ? 'PASS — all checks green' : `FAIL — ${failures} check(s) failed`}\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
};

main().catch(async (error) => {
  console.error(error);
  await cleanup().catch(() => {});
  process.exit(1);
});
