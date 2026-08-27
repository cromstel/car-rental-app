import { prisma } from '@/lib/db/prisma';
import { redis } from '@/lib/redis';
import { cartrackClient } from '@/lib/gps/cartrack';
import { tramigoClient } from '@/lib/gps/tramigo';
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
  const cached = await redis.get(HEALTH_CACHE_KEY(provider));
  if (cached) return JSON.parse(cached) as ProviderHealth;

  const health = await clients[provider].checkHealth();
  await redis.set(
    HEALTH_CACHE_KEY(provider),
    JSON.stringify(health),
    'EX',
    HEALTH_CACHE_TTL_SECONDS,
  );
  return health;
};

/**
 * Resolve the client to use for a vehicle right now — its configured
 * provider if healthy, otherwise the alternate provider if the vehicle is
 * dual-equipped, otherwise the configured provider anyway (caller should
 * surface a "provider degraded" alert to staff, PRD §6.8/GUIDE.md §11).
 */
export const resolveGpsClient = async (vehicleId: string): Promise<GpsProviderClient> => {
  const vehicle = await prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: { gpsProvider: true, gpsDeviceId: true },
  });

  const configuredHealth = await getCachedHealth(vehicle.gpsProvider);
  if (configuredHealth.healthy) return clients[vehicle.gpsProvider];

  const alternate = vehicle.gpsProvider === 'CARTRACK' ? 'TRAMIGO' : 'CARTRACK';
  // Dual-equipment detection (does this vehicle also have the alternate
  // vendor's hardware installed?) isn't modeled yet — Vehicle.gpsDeviceId
  // is a single field per PRD §9's Vehicle entity. Until that's extended,
  // automatic failover only triggers when the caller has separately
  // confirmed dual hardware; otherwise this still returns the
  // (degraded) configured client so a "provider degraded" alert can be
  // shown rather than silently switching a single-vendor vehicle.
  const alternateHealth = await getCachedHealth(alternate);
  if (alternateHealth.healthy && vehicle.gpsDeviceId) {
    // TODO: gate this on real dual-equipment data once modeled — see note
    // above. Flagged per AGENT-INSTRUCTIONS.md §7 rather than guessed silently.
  }

  return clients[vehicle.gpsProvider];
};

export const getVehicleLocation = async (vehicleId: string): Promise<VehicleLocation> => {
  const vehicle = await prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: { gpsDeviceId: true },
  });
  if (!vehicle.gpsDeviceId) {
    throw new Error(`Vehicle ${vehicleId} has no GPS device assigned`);
  }
  const client = await resolveGpsClient(vehicleId);
  return client.getVehicleLocation(vehicle.gpsDeviceId);
};

export const triggerImmobilization = async (vehicleId: string): Promise<{ success: boolean }> => {
  const vehicle = await prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: { gpsDeviceId: true },
  });
  if (!vehicle.gpsDeviceId) {
    throw new Error(`Vehicle ${vehicleId} has no GPS device assigned`);
  }
  const client = await resolveGpsClient(vehicleId);
  return client.triggerImmobilization(vehicle.gpsDeviceId);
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
  await Promise.all([
    redis.set(
      HEALTH_CACHE_KEY('CARTRACK'),
      JSON.stringify(cartrack),
      'EX',
      HEALTH_CACHE_TTL_SECONDS,
    ),
    redis.set(HEALTH_CACHE_KEY('TRAMIGO'), JSON.stringify(tramigo), 'EX', HEALTH_CACHE_TTL_SECONDS),
  ]);
  return { CARTRACK: cartrack, TRAMIGO: tramigo };
};
