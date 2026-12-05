/**
 * Vehicle-fix ingestion — writes a GPSTrackingLog row for a vehicle and
 * evaluates it against every geofence that applies to that vehicle,
 * raising a GEOFENCE Incident on a genuine breach.
 *
 * This is the one place that gives `detectGeofenceBreach` (pure,
 * lib/gps/telemetry.ts) the durable memory it deliberately does not keep
 * itself — GeofenceVehicleState.wasInside — and turns its pure decision
 * into a persisted Incident row, reusing the exact same table and
 * severity pipeline as SOS/theft (lib/gps/safety.ts's `planIncidentResponse`
 * already has a GEOFENCE branch; nothing downstream needs to change to
 * pick these up).
 *
 * Called from both vendor webhook routes (src/app/api/gps/{cartrack,
 * tramigo}/webhook) once a fix arrives — push-triggered, not polled, so
 * this needs no scheduler (same reasoning as the no-show sweep endpoint's
 * doc comment: there is no scheduler in this stack yet).
 */

import { prisma } from '@/lib/db/prisma';
import {
  detectGeofenceBreach,
  evaluateGeofence,
  GEOFENCE_BREACH_TOLERANCE_KM,
  type Coordinate,
  type Geofence as DomainGeofence,
  type GpsProviderName,
} from '@/lib/gps/telemetry';
import { notifyGeofenceBreach } from '@/lib/notifications/events';
import { getLogger } from '@/lib/logger';

export type IncomingFix = {
  gpsDeviceId: string;
  provider: GpsProviderName;
  lat: number;
  lng: number;
  speedKph?: number | null;
  timestamp: Date;
};

export type IngestResult =
  | { ingested: false; reason: 'UNKNOWN_DEVICE' | 'NO_CONSENT' }
  | { ingested: true; vehicleId: string; breaches: number };

/**
 * Data Protection Act, 2012 (Act 843): a GPS fix is the location of a
 * person's vehicle, which is personal data, and it may only be stored when
 * the customer whose booking covers the fix consented to tracking.
 *
 * The consent flag lives on `Booking` (gpsConsentAcceptedAt), and a vehicle
 * has several bookings over its life, so the booking that covers the FIX
 * TIMESTAMP is the one whose consent matters. We look for any booking of
 * this vehicle whose [startDate, endDate) window contains `at` —
 * including non-blocking statuses (a fix arriving just after a COMPLETED
 * booking's end, or during a CANCELLED one, is outside any rental and
 * therefore not attributable to a consenting renter) — and require at
 * least one such booking with a consent stamp.
 *
 * KNOWN LIMITATION (deliberate, and the reason the check is written this
 * way rather than against "the current booking" alone): the schema has no
 * link from GPSTrackingLog to Booking, and Booking rows do not record
 * whether consent was given at the time of an OLDER fix — the timestamp on
 * the booking that covers the fix is the best available proxy. If the
 * vehicle is rented back-to-back by two customers, one consenting and one
 * not, a fix inside the non-consenting rental's window is skipped only if
 * no OTHER overlapping consented booking exists; in practice the
 * half-open windows of blocking bookings do not overlap (the availability
 * rule prevents it), so the covering booking is unique. Fixes arriving
 * while the vehicle is between rentals (no booking covers `at`) are also
 * skipped — with no rental there is no data subject to consent to, and
 * storing the position would be processing personal data with no lawful
 * basis. If CIT later wants per-fix consent, the schema change to make is
 * a nullable `bookingId` on GPSTrackingLog, captured at ingest time;
 * that is deliberately NOT invented here (TODO-CHECKLIST.md §15.9).
 */
const hasBookingConsentAt = async (vehicleId: string, at: Date): Promise<boolean> => {
  const covering = await prisma.booking.findFirst({
    where: {
      vehicleId,
      startDate: { lte: at },
      endDate: { gt: at },
      gpsConsentAcceptedAt: { not: null },
    },
    select: { id: true },
  });
  return covering !== null;
};

const toDomainGeofence = (row: {
  id: string;
  name: string;
  kind: string;
  centreLat: number | null;
  centreLng: number | null;
  radiusKm: number | null;
  vertices: unknown;
}): DomainGeofence | null => {
  if (row.kind === 'CIRCLE') {
    if (row.centreLat === null || row.centreLng === null || row.radiusKm === null) return null;
    return {
      id: row.id,
      name: row.name,
      kind: 'CIRCLE',
      centre: { lat: row.centreLat, lng: row.centreLng },
      radiusKm: row.radiusKm,
    };
  }
  const vertices = row.vertices as Coordinate[] | null;
  if (!vertices || vertices.length < 3) return null;
  return { id: row.id, name: row.name, kind: 'POLYGON', vertices };
};

/**
 * Resolve which vehicle a vendor device ID belongs to. Matches either the
 * primary or secondary GPS slot (Vehicle.secondaryGpsProvider/
 * secondaryGpsDeviceId model dual-equipped vehicles — see schema.prisma).
 */
const findVehicleByDevice = (gpsDeviceId: string, provider: GpsProviderName) =>
  prisma.vehicle.findFirst({
    where: {
      OR: [
        { gpsDeviceId, gpsProvider: provider },
        { secondaryGpsDeviceId: gpsDeviceId, secondaryGpsProvider: provider },
      ],
    },
    select: { id: true, branchId: true },
  });

export const ingestVehicleFix = async (fix: IncomingFix): Promise<IngestResult> => {
  const vehicle = await findVehicleByDevice(fix.gpsDeviceId, fix.provider);
  if (!vehicle) return { ingested: false, reason: 'UNKNOWN_DEVICE' };

  // Act 843 — no covering booking with a recorded consent, no stored fix.
  // Checked BEFORE the geofence work so that a refused fix leaves no trace:
  // no tracking log row, no geofence state change, no incident.
  if (!(await hasBookingConsentAt(vehicle.id, fix.timestamp))) {
    getLogger().info(
      {
        vehicleId: vehicle.id,
        provider: fix.provider,
        at: fix.timestamp.toISOString(),
      },
      'GPS fix skipped — no Act 843 tracking consent for the booking covering this fix',
    );
    return { ingested: false, reason: 'NO_CONSENT' };
  }

  const point: Coordinate = { lat: fix.lat, lng: fix.lng };

  const fences = await prisma.geofence.findMany({
    where: { active: true, OR: [{ branchId: null }, { branchId: vehicle.branchId }] },
  });

  let breachCount = 0;
  const breaches: {
    incidentId: string;
    vehicleId: string;
    lat: number | null;
    lng: number | null;
    fenceName: string;
    breachDistanceKm: number | null;
  }[] = [];

  // Sequential on purpose — a handful of fences per vehicle at most, and
  // each fence's state read/write must not race the next fence's.
  await fences.reduce(async (chain, row) => {
    await chain;
    const fence = toDomainGeofence(row);
    if (!fence) return; // misconfigured fence (see toDomainGeofence) — skip, don't crash ingestion

    const state = await prisma.geofenceVehicleState.findUnique({
      where: { geofenceId_vehicleId: { geofenceId: fence.id, vehicleId: vehicle.id } },
    });

    // First-ever sighting: assume inside, so this reading cannot itself
    // read as a transition (documented on detectGeofenceBreach's
    // `wasInside` parameter).
    const wasInside = state?.wasInside ?? true;

    const breach = detectGeofenceBreach({
      vehicleId: vehicle.id,
      point,
      fence,
      at: fix.timestamp,
      wasInside,
    });

    const evaluation = evaluateGeofence(point, fence);
    const withinTolerance =
      evaluation.breachDistanceKm !== null &&
      evaluation.breachDistanceKm <= GEOFENCE_BREACH_TOLERANCE_KM;
    const nowInside = evaluation.inside || withinTolerance;

    await prisma.geofenceVehicleState.upsert({
      where: { geofenceId_vehicleId: { geofenceId: fence.id, vehicleId: vehicle.id } },
      create: { geofenceId: fence.id, vehicleId: vehicle.id, wasInside: nowInside },
      update: { wasInside: nowInside },
    });

    if (breach) {
      breachCount += 1;
      const incident = await prisma.incident.create({
        data: {
          type: 'GEOFENCE',
          vehicleId: vehicle.id,
          lat: breach.location.lat,
          lng: breach.location.lng,
          status: 'OPEN',
          resolutionNotes: `Left "${breach.fenceName}"`,
        },
      });
      breaches.push({
        incidentId: incident.id,
        vehicleId: vehicle.id,
        lat: breach.location.lat,
        lng: breach.location.lng,
        fenceName: breach.fenceName,
        // How far out the vehicle was — used to grade the staff alert.
        // `evaluateGeofence` computed it a few lines above.
        breachDistanceKm: evaluation.breachDistanceKm,
      });
    }
  }, Promise.resolve());

  await prisma.gPSTrackingLog.create({
    data: {
      vehicleId: vehicle.id,
      timestamp: fix.timestamp,
      lat: fix.lat,
      lng: fix.lng,
      speedKph: fix.speedKph ?? null,
      geofenceBreach: breachCount > 0,
    },
  });

  // Notifications go out after EVERY state change this function owns —
  // the incident rows, the per-fence state, and now the tracking log —
  // and outside the fence loop, so no outbound call is interleaved with
  // a per-fence state read/write.
  //
  // The tracking log comes first deliberately: it is the durable record
  // of the fix that triggered the alert. If it fails, staff have not
  // been emailed about a breach that the tracking history does not
  // contain, and the audit trail for the alert is not missing the
  // position that caused it.
  //
  // `notifyGeofenceBreach` is best-effort by design — it logs and
  // swallows its own failures, so ingestion carries on.
  await Promise.all(
    breaches.map((recorded) =>
      notifyGeofenceBreach({
        incidentId: recorded.incidentId,
        vehicleId: recorded.vehicleId,
        lat: recorded.lat,
        lng: recorded.lng,
        fenceName: recorded.fenceName,
        breachDistanceKm: recorded.breachDistanceKm,
      }),
    ),
  );

  return { ingested: true, vehicleId: vehicle.id, breaches: breachCount };
};
