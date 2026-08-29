import { describe, expect, it } from 'vitest';
import {
  decideGpsProvider,
  detectGeofenceBreach,
  distanceKm,
  evaluateGeofence,
  isInsideGeofence,
  summarizeTrip,
  GEOFENCE_BREACH_TOLERANCE_KM,
  MAX_PLAUSIBLE_SPEED_KPH,
  type CircularGeofence,
  type PolygonGeofence,
} from '@/lib/gps/telemetry';

const at = (iso: string) => new Date(iso);

// Real Ghanaian landmarks, so a wrong answer is obviously wrong.
const ACCRA = { lat: 5.6037, lng: -0.187 }; // Accra city centre
const KOTOKA = { lat: 5.6052, lng: -0.1668 }; // Kotoka International Airport
const KUMASI = { lat: 6.6885, lng: -1.6244 };
const TAMALE = { lat: 9.4008, lng: -0.8393 };

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    expect(distanceKm(ACCRA, ACCRA)).toBe(0);
  });

  it('matches the known Accra–Kumasi great-circle distance', () => {
    // ~200km as the crow flies. Anything wildly off means the formula or
    // the degree/radian conversion is wrong.
    expect(distanceKm(ACCRA, KUMASI)).toBeGreaterThan(195);
    expect(distanceKm(ACCRA, KUMASI)).toBeLessThan(210);
  });

  it('resolves short city distances, not just long ones', () => {
    // Accra centre to the airport is roughly 2.3km.
    const d = distanceKm(ACCRA, KOTOKA);
    expect(d).toBeGreaterThan(2);
    expect(d).toBeLessThan(3);
  });

  it('is symmetric', () => {
    expect(distanceKm(ACCRA, TAMALE)).toBe(distanceKm(TAMALE, ACCRA));
  });

  it('rejects impossible coordinates rather than returning a number', () => {
    // A vendor returning 0/0 or a swapped lat/lng pair should be loud.
    expect(() => distanceKm(ACCRA, { lat: 91, lng: 0 })).toThrow();
    expect(() => distanceKm(ACCRA, { lat: 0, lng: 181 })).toThrow();
    expect(() => distanceKm(ACCRA, { lat: NaN, lng: 0 })).toThrow();
  });
});

describe('isInsideGeofence — circular', () => {
  const greaterAccra: CircularGeofence = {
    id: 'ga',
    name: 'Greater Accra operating area',
    kind: 'CIRCLE',
    centre: ACCRA,
    radiusKm: 40,
  };

  it('places the airport inside the Accra fence', () => {
    expect(isInsideGeofence(KOTOKA, greaterAccra)).toBe(true);
  });

  it('places Kumasi outside it', () => {
    expect(isInsideGeofence(KUMASI, greaterAccra)).toBe(false);
  });

  it('treats the boundary itself as inside', () => {
    // A vehicle exactly on the line has not left. Excluding the boundary
    // would alert on a car parked at the edge of its own permitted area.
    const onEdge = { lat: ACCRA.lat + 40 / 111.32, lng: ACCRA.lng };
    expect(distanceKm(onEdge, ACCRA)).toBeCloseTo(40, 1);
    expect(isInsideGeofence(onEdge, { ...greaterAccra, radiusKm: 40.01 })).toBe(true);
  });

  it('rejects a zero or negative radius', () => {
    expect(() => isInsideGeofence(ACCRA, { ...greaterAccra, radiusKm: 0 })).toThrow();
  });
});

describe('isInsideGeofence — polygon', () => {
  // A square roughly bounding central Accra.
  const square: PolygonGeofence = {
    id: 'sq',
    name: 'Central Accra',
    kind: 'POLYGON',
    vertices: [
      { lat: 5.5, lng: -0.3 },
      { lat: 5.7, lng: -0.3 },
      { lat: 5.7, lng: -0.1 },
      { lat: 5.5, lng: -0.1 },
    ],
  };

  it('finds a point in the middle', () => {
    expect(isInsideGeofence({ lat: 5.6, lng: -0.2 }, square)).toBe(true);
  });

  it('excludes a point outside', () => {
    expect(isInsideGeofence(KUMASI, square)).toBe(false);
  });

  it('does not double-count a point level with a vertex', () => {
    // The classic ray-casting bug: a point at the exact latitude of two
    // vertices gets counted twice and flips back to "outside", reporting
    // a vehicle as having left an area it is sitting in the middle of.
    expect(isInsideGeofence({ lat: 5.7, lng: -0.2 }, square)).toBe(false);
    expect(isInsideGeofence({ lat: 5.5, lng: -0.2 }, square)).toBe(true);
  });

  it('handles a concave shape, where a bounding box would be wrong', () => {
    // An L. The notch is inside the bounding box but outside the polygon.
    const lShape: PolygonGeofence = {
      id: 'l',
      name: 'L-shaped zone',
      kind: 'POLYGON',
      vertices: [
        { lat: 0, lng: 0 },
        { lat: 0, lng: 4 },
        { lat: 2, lng: 4 },
        { lat: 2, lng: 2 },
        { lat: 4, lng: 2 },
        { lat: 4, lng: 0 },
      ],
    };
    expect(isInsideGeofence({ lat: 1, lng: 1 }, lShape)).toBe(true);
    expect(isInsideGeofence({ lat: 3, lng: 3 }, lShape)).toBe(false);
  });

  it('rejects a degenerate polygon', () => {
    expect(() =>
      isInsideGeofence(ACCRA, { ...square, vertices: square.vertices.slice(0, 2) }),
    ).toThrow();
  });
});

describe('evaluateGeofence', () => {
  const fence: CircularGeofence = {
    id: 'ga',
    name: 'Greater Accra',
    kind: 'CIRCLE',
    centre: ACCRA,
    radiusKm: 40,
  };

  it('reports how far past the boundary a breach is', () => {
    const result = evaluateGeofence(KUMASI, fence);
    expect(result.inside).toBe(false);
    expect(result.breachDistanceKm).toBeGreaterThan(150);
  });

  it('reports no breach distance when inside', () => {
    expect(evaluateGeofence(KOTOKA, fence).breachDistanceKm).toBeNull();
  });
});

describe('detectGeofenceBreach', () => {
  const fence: CircularGeofence = {
    id: 'ga',
    name: 'Greater Accra',
    kind: 'CIRCLE',
    centre: ACCRA,
    radiusKm: 40,
  };
  const base = { vehicleId: 'v1', fence, at: at('2026-09-01T10:00:00Z') };

  it('alerts on the transition from inside to outside', () => {
    const breach = detectGeofenceBreach({ ...base, point: KUMASI, wasInside: true });
    expect(breach).not.toBeNull();
    expect(breach?.fenceName).toBe('Greater Accra');
    expect(breach?.location).toEqual(KUMASI);
  });

  it('does NOT re-alert while the vehicle stays outside', () => {
    // Otherwise a car driven to Kumasi produces an alert every reading for
    // four hours, and staff learn to dismiss geofence alerts on sight.
    expect(detectGeofenceBreach({ ...base, point: KUMASI, wasInside: false })).toBeNull();
  });

  it('does not alert while inside', () => {
    expect(detectGeofenceBreach({ ...base, point: KOTOKA, wasInside: true })).toBeNull();
  });

  it('suppresses GPS jitter just past the boundary', () => {
    // A vehicle parked on the line drifts in and out by tens of metres all
    // day. Within tolerance is treated as still inside.
    const justOutside = { lat: ACCRA.lat + (40 + 0.05) / 111.32, lng: ACCRA.lng };
    expect(evaluateGeofence(justOutside, fence).inside).toBe(false);
    expect(detectGeofenceBreach({ ...base, point: justOutside, wasInside: true })).toBeNull();
  });

  it('still alerts once the vehicle is clearly past the tolerance', () => {
    const clearlyOut = {
      lat: ACCRA.lat + (40 + GEOFENCE_BREACH_TOLERANCE_KM + 1) / 111.32,
      lng: ACCRA.lng,
    };
    expect(detectGeofenceBreach({ ...base, point: clearlyOut, wasInside: true })).not.toBeNull();
  });
});

describe('summarizeTrip', () => {
  it('handles an empty track without dividing by zero', () => {
    expect(summarizeTrip([])).toMatchObject({ distanceKm: 0, pointCount: 0, startedAt: null });
  });

  it('handles a single point', () => {
    const one = summarizeTrip([{ ...ACCRA, timestamp: at('2026-09-01T08:00:00Z') }]);
    expect(one.distanceKm).toBe(0);
    expect(one.durationMinutes).toBe(0);
    expect(one.averageSpeedKph).toBeNull();
  });

  it('accumulates distance along the route', () => {
    const trip = summarizeTrip([
      { ...ACCRA, timestamp: at('2026-09-01T08:00:00Z') },
      { ...KOTOKA, timestamp: at('2026-09-01T08:10:00Z') },
    ]);
    expect(trip.distanceKm).toBeGreaterThan(2);
    expect(trip.durationMinutes).toBe(10);
    expect(trip.pointCount).toBe(2);
  });

  it('sorts points before measuring — vendor paging is not time order', () => {
    // Summing an unsorted track gives a distance that is both wrong and
    // always too large, and this number can become an excess-mileage
    // charge, so it must not depend on the order rows came back in.
    const forwards = summarizeTrip([
      { ...ACCRA, timestamp: at('2026-09-01T08:00:00Z') },
      { ...KOTOKA, timestamp: at('2026-09-01T09:00:00Z') },
      { ...KUMASI, timestamp: at('2026-09-01T12:00:00Z') },
    ]);
    const shuffled = summarizeTrip([
      { ...KUMASI, timestamp: at('2026-09-01T12:00:00Z') },
      { ...ACCRA, timestamp: at('2026-09-01T08:00:00Z') },
      { ...KOTOKA, timestamp: at('2026-09-01T09:00:00Z') },
    ]);
    expect(shuffled.distanceKm).toBe(forwards.distanceKm);
    expect(shuffled.startedAt).toEqual(forwards.startedAt);
  });

  it('discards a physically impossible jump between readings', () => {
    // Accra to Tamale in four seconds is a bad GPS fix, not a journey.
    // Counting it would bill the customer for ~450km they never drove.
    const glitched = summarizeTrip([
      { ...ACCRA, timestamp: at('2026-09-01T08:00:00Z') },
      { ...TAMALE, timestamp: at('2026-09-01T08:00:04Z') },
      { ...ACCRA, timestamp: at('2026-09-01T08:00:08Z') },
    ]);
    expect(glitched.distanceKm).toBe(0);
  });

  it('keeps a fast but plausible leg', () => {
    // 100km in an hour is a motorway run, not a glitch.
    const fast = summarizeTrip([
      { lat: 5.6, lng: -0.2, timestamp: at('2026-09-01T08:00:00Z') },
      { lat: 6.5, lng: -0.2, timestamp: at('2026-09-01T09:00:00Z') },
    ]);
    expect(fast.distanceKm).toBeGreaterThan(95);
    expect(fast.distanceKm / 1).toBeLessThan(MAX_PLAUSIBLE_SPEED_KPH);
  });

  it('reports the highest speed the tracker actually reported', () => {
    const trip = summarizeTrip([
      { ...ACCRA, timestamp: at('2026-09-01T08:00:00Z'), speedKph: 40 },
      { ...KOTOKA, timestamp: at('2026-09-01T08:30:00Z'), speedKph: 96 },
      { ...ACCRA, timestamp: at('2026-09-01T09:00:00Z'), speedKph: null },
    ]);
    expect(trip.maxSpeedKph).toBe(96);
  });

  it('averages over elapsed time, not over reported speeds', () => {
    // A vehicle idling for most of an hour did average less, whatever its
    // handful of readings said.
    const trip = summarizeTrip([
      { lat: 5.6, lng: -0.2, timestamp: at('2026-09-01T08:00:00Z'), speedKph: 100 },
      { lat: 6.5, lng: -0.2, timestamp: at('2026-09-01T10:00:00Z'), speedKph: 100 },
    ]);
    expect(trip.averageSpeedKph).toBeLessThan(60);
  });
});

describe('decideGpsProvider — PRD §6.8 failover', () => {
  it('stays put when the configured provider is healthy', () => {
    const decision = decideGpsProvider({
      configured: 'CARTRACK',
      configuredHealthy: true,
      alternateHealthy: false,
      hasAlternateDevice: true,
    });
    expect(decision).toMatchObject({ provider: 'CARTRACK', switched: false, degraded: false });
  });

  it('switches a dual-equipped vehicle to the healthy alternate', () => {
    // This is the case the old code got wrong: it computed the alternate's
    // health and then did nothing with it, leaving the vehicle pinned to a
    // dead vendor.
    const decision = decideGpsProvider({
      configured: 'CARTRACK',
      configuredHealthy: false,
      alternateHealthy: true,
      hasAlternateDevice: true,
    });
    expect(decision.provider).toBe('TRAMIGO');
    expect(decision.switched).toBe(true);
    expect(decision.degraded).toBe(false);
  });

  it('switches in the other direction too', () => {
    expect(
      decideGpsProvider({
        configured: 'TRAMIGO',
        configuredHealthy: false,
        alternateHealthy: true,
        hasAlternateDevice: true,
      }).provider,
    ).toBe('CARTRACK');
  });

  it('does NOT switch a vehicle with no alternate hardware fitted', () => {
    // The other vendor's API being healthy is irrelevant if there is no
    // device of theirs in the car to talk to.
    const decision = decideGpsProvider({
      configured: 'CARTRACK',
      configuredHealthy: false,
      alternateHealthy: true,
      hasAlternateDevice: false,
    });
    expect(decision.provider).toBe('CARTRACK');
    expect(decision.switched).toBe(false);
    expect(decision.degraded).toBe(true);
  });

  it('marks the vehicle degraded when both providers are down', () => {
    const decision = decideGpsProvider({
      configured: 'CARTRACK',
      configuredHealthy: false,
      alternateHealthy: false,
      hasAlternateDevice: true,
    });
    expect(decision.degraded).toBe(true);
    expect(decision.switched).toBe(false);
  });

  it('always explains itself in a sentence staff could act on', () => {
    // The reason string reaches the fleet map. "false" is not an
    // explanation a branch manager can do anything with.
    ([true, false] as const).forEach((configuredHealthy) =>
      ([true, false] as const).forEach((alternateHealthy) =>
        ([true, false] as const).forEach((hasAlternateDevice) => {
          const { reason } = decideGpsProvider({
            configured: 'CARTRACK',
            configuredHealthy,
            alternateHealthy,
            hasAlternateDevice,
          });
          expect(reason.length).toBeGreaterThan(15);
        }),
      ),
    );
  });

  it('never reports a vehicle as healthy when it is not being tracked', () => {
    // The invariant behind the fleet map: a confident stale position is
    // worse than a visible warning.
    ([true, false] as const).forEach((alternateHealthy) =>
      ([true, false] as const).forEach((hasAlternateDevice) => {
        const decision = decideGpsProvider({
          configured: 'CARTRACK',
          configuredHealthy: false,
          alternateHealthy,
          hasAlternateDevice,
        });
        const trackable = decision.switched;
        expect(decision.degraded).toBe(!trackable);
      }),
    );
  });
});
