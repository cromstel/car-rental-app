import { prisma } from '@/lib/db/prisma';
import { getRedis } from '@/lib/redis';
import { cartrackClient } from '@/lib/gps/cartrack';
import { tramigoClient } from '@/lib/gps/tramigo';
import { decideGpsProvider, type FailoverDecision } from '@/lib/gps/telemetry';
import type { GpsProviderClient, ProviderHealth, VehicleLocation } from '@/lib/gps/types';

/**
 * GPS routing layer — PRD §6.8, IMPLEMENT.md §6/§10. The rest of the app
 * calls only the functions in this file; it reads `Vehicle.gpsProvider` to
 * pick the correct vendor module and never lets a caller reach Cartrack or
 * Tramigo directly. Health-check state lives in Redis (short-lived,
 * IMPLEMENT.md §10) so the failover decision doesn't hammer either
 * vendor's API on every request.
 */

const HEALTH_CACHE_KEY = (provider: 'CARTRACK' | 'TRAMIGO') => `gps:health:${provider}`;
const HEALTH_CACHE_TTL_SECONDS = 60;

const clients: Record<'CARTRACK' | 'TRAMIGO', GpsProviderClient> = {
  CARTRACK: cartrackClient,
  TRAMIGO: tramigoClient,
};

const getCachedHealth = async (provider: 'CARTRACK' | 'TRAMIGO'): Promise<ProviderHealth> => {
  const redisClient = getRedis();
  if (!redisClient) {
    // Redis not available, check health directly without caching
    return clients[provider].checkHealth();
  }

  const cached = await redisClient.get(HEALTH_CACHE_KEY(provider));
  if (cached) return JSON.parse(cached) as ProviderHealth;

  const health = await clients[provider].checkHealth();
  await redisClient.set(
    HEALTH_CACHE_KEY(provider),
    JSON.stringify(health),
    'EX',
    HEALTH_CACHE_TTL_SECONDS,
  );
  return health;
};

/**
 * Which provider serves this vehicle right now, and whether staff need to
 * be told that tracking is unreliable.
 *
 * The decision itself is `decideGpsProvider` in lib/gps/telemetry.ts —
 * pure and unit-tested. This function's only job is to gather the four
 * facts it needs. That split replaced a failover branch here whose body
 * was empty: it computed the alternate provider's health and then did
 * nothing with it, so a dual-equipped vehicle stayed pinned to a dead
 * vendor. The `TODO` that stood here said dual equipment "isn't modeled
 * yet"; `Vehicle.secondaryGpsProvider`/`secondaryGpsDeviceId` now model it.
 */
export const resolveGpsProvider = async (
  vehicleId: string,
): Promise<FailoverDecision & { deviceId: string | null }> => {
  const vehicle = await prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: {
      gpsProvider: true,
      gpsDeviceId: true,
      secondaryGpsProvider: true,
      secondaryGpsDeviceId: true,
    },
  });

  const alternate = vehicle.gpsProvider === 'CARTRACK' ? 'TRAMIGO' : 'CARTRACK';
  // Only counts as dual-equipped if the SECOND device is the other
  // vendor's. A spare Cartrack unit is not a Tramigo failover path.
  const hasAlternateDevice =
    vehicle.secondaryGpsProvider === alternate && Boolean(vehicle.secondaryGpsDeviceId);

  const [configuredHealth, alternateHealth] = await Promise.all([
    getCachedHealth(vehicle.gpsProvider),
    hasAlternateDevice
      ? getCachedHealth(alternate)
      : Promise.resolve<ProviderHealth>({ healthy: false, checkedAt: new Date(), latencyMs: null }),
  ]);

  const decision = decideGpsProvider({
    configured: vehicle.gpsProvider,
    configuredHealthy: configuredHealth.healthy,
    alternateHealthy: alternateHealth.healthy,
    hasAlternateDevice,
  });

  return {
    ...decision,
    deviceId: decision.switched ? vehicle.secondaryGpsDeviceId : vehicle.gpsDeviceId,
  };
};

/** The client alone, for callers that do not need the failover detail. */
export const resolveGpsClient = async (vehicleId: string): Promise<GpsProviderClient> =>
  clients[(await resolveGpsProvider(vehicleId)).provider];

export const getVehicleLocation = async (
  vehicleId: string,
): Promise<VehicleLocation & { degraded: boolean; provider: string }> => {
  const resolved = await resolveGpsProvider(vehicleId);
  if (!resolved.deviceId) {
    throw new Error(`Vehicle ${vehicleId} has no GPS device assigned`);
  }
  const location = await clients[resolved.provider].getVehicleLocation(resolved.deviceId);
  // `degraded` rides along with the position rather than being logged
  // somewhere nobody looks: a fleet map showing a confident stale marker
  // during a vendor outage is worse than one showing a visible warning.
  return { ...location, degraded: resolved.degraded, provider: resolved.provider };
};

/**
 * Cartrack Start Prevent — PRD §6.8 remote immobilization.
 *
 * Deliberately refuses to run through a failover path. Immobilizing a
 * vehicle is the single most consequential thing this system can do to a
 * person on a road, and sending that command to whichever device happens
 * to be reachable is not acceptable: the caller names the provider they
 * believe they are talking to, and a mismatch is an error rather than a
 * best guess.
 */
export const triggerImmobilization = async (vehicleId: string): Promise<{ success: boolean }> => {
  const vehicle = await prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: { gpsProvider: true, gpsDeviceId: true },
  });
  if (!vehicle.gpsDeviceId) {
    throw new Error(`Vehicle ${vehicleId} has no GPS device assigned`);
  }
  const health = await getCachedHealth(vehicle.gpsProvider);
  if (!health.healthy) {
    throw new Error(
      `${vehicle.gpsProvider} is unavailable — immobilization cannot be confirmed, so it has not been attempted. Escalate to the vendor and the Ghana Police Service directly.`,
    );
  }
  return clients[vehicle.gpsProvider].triggerImmobilization(vehicle.gpsDeviceId);
};

/** Periodic health check for both providers — call from a scheduled job
 * (IMPLEMENT.md §10/§11). Refreshes the Redis-cached health used above. */
export const refreshProviderHealth = async (): Promise<
  Record<'CARTRACK' | 'TRAMIGO', ProviderHealth>
> => {
  const [cartrack, tramigo] = await Promise.all([
    clients.CARTRACK.checkHealth(),
    clients.TRAMIGO.checkHealth(),
  ]);

  const redisClient = getRedis();
  if (redisClient) {
    await Promise.all([
      redisClient.set(
        HEALTH_CACHE_KEY('CARTRACK'),
        JSON.stringify(cartrack),
        'EX',
        HEALTH_CACHE_TTL_SECONDS,
      ),
      redisClient.set(
        HEALTH_CACHE_KEY('TRAMIGO'),
        JSON.stringify(tramigo),
        'EX',
        HEALTH_CACHE_TTL_SECONDS,
      ),
    ]);
  }

  return { CARTRACK: cartrack, TRAMIGO: tramigo };
};
