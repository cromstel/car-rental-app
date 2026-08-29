/**
 * Geofencing, trip statistics and provider-failover decisions — PRD §6.8.
 *
 * Pure / framework-free (no Prisma, no vendor SDK, no Redis) so the parts
 * of §8 that can be genuinely tested are tested, rather than waiting on
 * Cartrack and Tramigo credentials this project does not yet have. The
 * vendor clients fetch coordinates; everything that decides what a
 * coordinate *means* lives here.
 *
 * Distances use the haversine formula on a spherical earth. Over the
 * distances that matter to a rental fleet — a geofence radius of a few
 * kilometres, a trip of a few hundred — the error against a proper
 * ellipsoidal calculation is well under a tenth of a percent, which is far
 * smaller than consumer GPS jitter. Ghana sits close to both the equator
 * and the prime meridian, where a naive flat-earth `dx/dy` approximation
 * would also work; haversine is used anyway so nothing breaks if CIT ever
 * operates outside that lucky corner of the map.
 */

export type Coordinate = { lat: number; lng: number };

export type TrackPoint = Coordinate & {
  timestamp: Date;
  speedKph?: number | null;
};

const EARTH_RADIUS_KM = 6371.0088;
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;
const round = (value: number, places: number): number => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

export const assertValidCoordinate = (point: Coordinate): void => {
  if (!Number.isFinite(point.lat) || point.lat < -90 || point.lat > 90) {
    throw new Error(`Latitude out of range: ${point.lat}`);
  }
  if (!Number.isFinite(point.lng) || point.lng < -180 || point.lng > 180) {
    throw new Error(`Longitude out of range: ${point.lng}`);
  }
};

/** Great-circle distance in kilometres. */
export const distanceKm = (a: Coordinate, b: Coordinate): number => {
  assertValidCoordinate(a);
  assertValidCoordinate(b);

  const dLat = toRadians(b.lat - a.lat);
  const dLng = toRadians(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(a.lat)) * Math.cos(toRadians(b.lat)) * Math.sin(dLng / 2) ** 2;
  return round(2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h))), 4);
};

// ---------------------------------------------------------------------------
// Geofencing — PRD §6.8 "geofencing with real-time alerts if a vehicle
// leaves a permitted area"
// ---------------------------------------------------------------------------

export type CircularGeofence = {
  id: string;
  name: string;
  kind: 'CIRCLE';
  centre: Coordinate;
  radiusKm: number;
};

export type PolygonGeofence = {
  id: string;
  name: string;
  kind: 'POLYGON';
  /** Vertices in order. Open or closed — the ring is closed implicitly. */
  vertices: Coordinate[];
};

export type Geofence = CircularGeofence | PolygonGeofence;

/**
 * Ray casting, counting crossings of a horizontal ray to the east.
 *
 * The `!==` on the two `> point.lat` tests is what makes a vertex lying
 * exactly on the ray count once rather than twice — the classic
 * double-count bug that reports a vehicle as outside its own fence when it
 * happens to sit level with a corner.
 */
const isInsidePolygon = (point: Coordinate, vertices: Coordinate[]): boolean => {
  let inside = false;
  for (let i = 0, j = vertices.length - 1; i < vertices.length; j = i, i += 1) {
    const a = vertices[i];
    const b = vertices[j];
    const straddles = a.lat > point.lat !== b.lat > point.lat;
    if (straddles) {
      const crossingLng = ((b.lng - a.lng) * (point.lat - a.lat)) / (b.lat - a.lat) + a.lng;
      if (point.lng < crossingLng) inside = !inside;
    }
  }
  return inside;
};

export const isInsideGeofence = (point: Coordinate, fence: Geofence): boolean => {
  assertValidCoordinate(point);
  if (fence.kind === 'CIRCLE') {
    if (fence.radiusKm <= 0) throw new Error('Geofence radius must be greater than zero');
    return distanceKm(point, fence.centre) <= fence.radiusKm;
  }
  if (fence.vertices.length < 3) {
    throw new Error('A polygon geofence needs at least three vertices');
  }
  return isInsidePolygon(point, fence.vertices);
};

export type GeofenceEvaluation = {
  fenceId: string;
  fenceName: string;
  inside: boolean;
  /** Positive when outside a circular fence: how far past the boundary. */
  breachDistanceKm: number | null;
};

/**
 * How far outside a circular fence a point is. Used to suppress alerts
 * caused by GPS drift: a vehicle parked on the boundary line will flicker
 * in and out by tens of metres all day, and an alert for each flicker is
 * an alert nobody reads.
 */
export const GEOFENCE_BREACH_TOLERANCE_KM = 0.15;

export const evaluateGeofence = (point: Coordinate, fence: Geofence): GeofenceEvaluation => {
  const inside = isInsideGeofence(point, fence);
  const breachDistanceKm =
    fence.kind === 'CIRCLE' && !inside
      ? round(distanceKm(point, fence.centre) - fence.radiusKm, 4)
      : null;
  return { fenceId: fence.id, fenceName: fence.name, inside, breachDistanceKm };
};

export type GeofenceBreach = {
  vehicleId: string;
  fenceId: string;
  fenceName: string;
  at: Date;
  location: Coordinate;
  breachDistanceKm: number | null;
};

/**
 * Decide whether to raise a breach alert, given the previous known state.
 *
 * Two rules, both about not crying wolf:
 *
 *  - An alert fires on the **transition** from inside to outside, not on
 *    every reading while the vehicle is away. A car driven to Kumasi would
 *    otherwise generate an alert every thirty seconds for four hours.
 *  - A circular breach within `GEOFENCE_BREACH_TOLERANCE_KM` of the
 *    boundary is treated as still inside, because that is GPS noise rather
 *    than a vehicle leaving.
 */
export const detectGeofenceBreach = ({
  vehicleId,
  point,
  fence,
  at,
  wasInside,
}: {
  vehicleId: string;
  point: Coordinate;
  fence: Geofence;
  at: Date;
  /** Last known state. `true` on the first ever reading is the safe
   * assumption — it means the first alert is a genuine transition. */
  wasInside: boolean;
}): GeofenceBreach | null => {
  const evaluation = evaluateGeofence(point, fence);

  const withinTolerance =
    evaluation.breachDistanceKm !== null &&
    evaluation.breachDistanceKm <= GEOFENCE_BREACH_TOLERANCE_KM;
  const effectivelyInside = evaluation.inside || withinTolerance;

  if (effectivelyInside || !wasInside) return null;

  return {
    vehicleId,
    fenceId: fence.id,
    fenceName: fence.name,
    at,
    location: { lat: point.lat, lng: point.lng },
    breachDistanceKm: evaluation.breachDistanceKm,
  };
};

// ---------------------------------------------------------------------------
// Trip history — PRD §6.8 "trip history log per rental (route, distance,
// timestamps)"
// ---------------------------------------------------------------------------

export type TripSummary = {
  distanceKm: number;
  durationMinutes: number;
  startedAt: Date | null;
  endedAt: Date | null;
  maxSpeedKph: number | null;
  averageSpeedKph: number | null;
  pointCount: number;
};

/**
 * Maximum plausible distance between two consecutive readings, used to
 * discard GPS glitches. A tracker that reports Accra and then, four
 * seconds later, Tamale has not driven 500km — it has produced a bad fix,
 * and letting that through would bill a customer for excess mileage they
 * never drove (PRD §6.4's excess-mileage fee is computed from this).
 */
export const MAX_PLAUSIBLE_SPEED_KPH = 200;

/**
 * Summarize a rental's track.
 *
 * Points may arrive in any order — a vendor's paging is not a promise
 * about time — so they are sorted before any distance is accumulated.
 * Summing an unsorted track produces a distance that is both wrong and
 * always too large, which matters because this number can become a charge.
 */
export const summarizeTrip = (points: TrackPoint[]): TripSummary => {
  const ordered = [...points]
    .filter((point) => Number.isFinite(point.timestamp.getTime()))
    .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

  if (ordered.length === 0) {
    return {
      distanceKm: 0,
      durationMinutes: 0,
      startedAt: null,
      endedAt: null,
      maxSpeedKph: null,
      averageSpeedKph: null,
      pointCount: 0,
    };
  }

  const startedAt = ordered[0].timestamp;
  const endedAt = ordered[ordered.length - 1].timestamp;
  const durationMs = endedAt.getTime() - startedAt.getTime();

  let total = 0;
  for (let i = 1; i < ordered.length; i += 1) {
    const previous = ordered[i - 1];
    const current = ordered[i];
    const legKm = distanceKm(previous, current);
    const legHours = (current.timestamp.getTime() - previous.timestamp.getTime()) / 3_600_000;
    // A zero-duration leg cannot be speed-checked; keep it, since two
    // readings sharing a timestamp are common and the distance is real.
    const implausible = legHours > 0 && legKm / legHours > MAX_PLAUSIBLE_SPEED_KPH;
    if (!implausible) total += legKm;
  }

  const reported = ordered
    .map((point) => point.speedKph)
    .filter((speed): speed is number => typeof speed === 'number' && Number.isFinite(speed));

  const durationHours = durationMs / 3_600_000;

  return {
    distanceKm: round(total, 2),
    durationMinutes: Math.round(durationMs / 60_000),
    startedAt,
    endedAt,
    maxSpeedKph: reported.length > 0 ? Math.max(...reported) : null,
    // Average over elapsed time, not over reported speeds: a vehicle
    // stationary for an hour with no readings did average less.
    averageSpeedKph: durationHours > 0 ? round(total / durationHours, 1) : null,
    pointCount: ordered.length,
  };
};

// ---------------------------------------------------------------------------
// Provider failover — PRD §6.8 "switch a vehicle's active GPS provider
// based on service availability"
// ---------------------------------------------------------------------------

export type GpsProviderName = 'CARTRACK' | 'TRAMIGO';

export type FailoverInput = {
  configured: GpsProviderName;
  configuredHealthy: boolean;
  alternateHealthy: boolean;
  /**
   * Whether this vehicle actually has the alternate vendor's hardware
   * fitted. Automatic failover is impossible without it — the other
   * vendor's API has no device to talk to, however healthy the API is.
   */
  hasAlternateDevice: boolean;
};

export type FailoverDecision = {
  provider: GpsProviderName;
  switched: boolean;
  /** True when tracking for this vehicle is unreliable right now and staff
   * need to be told, rather than the UI quietly showing a stale position. */
  degraded: boolean;
  reason: string;
};

/**
 * Which provider should serve this vehicle right now.
 *
 * This replaces an `if` in `lib/gps/index.ts` whose body was empty — the
 * failover branch computed the alternate provider's health and then did
 * nothing with it, so a dual-equipped vehicle stayed pinned to a dead
 * vendor. Pulling the decision out as a pure function is what makes it
 * testable, and testing it is what makes it real.
 *
 * The important asymmetry: **a degraded vehicle is always reported as
 * degraded, even when it has been switched successfully is false.** Silence
 * here means a fleet map showing confident, stale positions during an
 * outage, which is worse than a visible warning.
 */
export const decideGpsProvider = ({
  configured,
  configuredHealthy,
  alternateHealthy,
  hasAlternateDevice,
}: FailoverInput): FailoverDecision => {
  const alternate: GpsProviderName = configured === 'CARTRACK' ? 'TRAMIGO' : 'CARTRACK';

  if (configuredHealthy) {
    return {
      provider: configured,
      switched: false,
      degraded: false,
      reason: `${configured} is healthy`,
    };
  }

  if (hasAlternateDevice && alternateHealthy) {
    return {
      provider: alternate,
      switched: true,
      degraded: false,
      reason: `${configured} is unavailable — switched to ${alternate}, which is fitted to this vehicle and healthy`,
    };
  }

  if (hasAlternateDevice && !alternateHealthy) {
    return {
      provider: configured,
      switched: false,
      degraded: true,
      reason: `Both ${configured} and ${alternate} are unavailable — tracking for this vehicle is offline`,
    };
  }

  return {
    provider: configured,
    switched: false,
    degraded: true,
    reason: `${configured} is unavailable and this vehicle has no ${alternate} device fitted — tracking is offline until ${configured} recovers`,
  };
};
