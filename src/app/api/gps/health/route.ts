import { NextResponse } from 'next/server';

import { refreshProviderHealth } from '@/lib/gps';

/**
 * GPS health check endpoint — for monitoring and alerting.
 *
 * Returns the current health status of both GPS providers, refreshed
 * on every call. Used by:
 * - Infrastructure monitoring (uptime checks)
 * - Admin dashboard health indicators
 * - Automated failover coordination
 *
 * Response shape:
 * {
 *   overall: 'healthy' | 'degraded' | 'down',
 *   cartrack: { healthy: boolean, latencyMs: number | null, checkedAt: string },
 *   tramigo: { healthy: boolean, latencyMs: number | null, checkedAt: string },
 *   vehicles: { total: number, tracking: number, offline: number }
 * }
 */
export const GET = async () => {
  const [providers, vehicles] = await Promise.allSettled([
    refreshProviderHealth(),
    getVehicleTrackingStats(),
  ]);

  const cartrackHealth =
    providers.status === 'fulfilled'
      ? providers.value.CARTRACK
      : { healthy: false, checkedAt: new Date(), latencyMs: null };
  const tramigoHealth =
    providers.status === 'fulfilled'
      ? providers.value.TRAMIGO
      : { healthy: false, checkedAt: new Date(), latencyMs: null };

  const vehicleStats =
    vehicles.status === 'fulfilled' ? vehicles.value : { total: 0, tracking: 0, offline: 0 };

  // Determine overall health status
  const anyProviderDown = !cartrackHealth.healthy && !tramigoHealth.healthy;
  const allProvidersUp = cartrackHealth.healthy && tramigoHealth.healthy;
  const overall = anyProviderDown ? 'down' : allProvidersUp ? 'healthy' : 'degraded';

  // Count vehicles currently being tracked (have recent fixes)
  const vehiclesTracking = vehicleStats.tracking;
  const vehiclesOffline = vehicleStats.offline;

  return NextResponse.json({
    overall,
    cartrack: {
      healthy: cartrackHealth.healthy,
      latencyMs: cartrackHealth.latencyMs,
      checkedAt: cartrackHealth.checkedAt.toISOString(),
    },
    tramigo: {
      healthy: tramigoHealth.healthy,
      latencyMs: tramigoHealth.latencyMs,
      checkedAt: tramigoHealth.checkedAt.toISOString(),
    },
    vehicles: vehicleStats,
    timestamp: new Date().toISOString(),
  });
};

/**
 * Get statistics about vehicle GPS tracking status.
 * Counts vehicles with recent fixes vs those that appear offline.
 */
async function getVehicleTrackingStats(): Promise<{
  total: number;
  tracking: number;
  offline: number;
}> {
  const { prisma } = await import('@/lib/db/prisma');
  const now = new Date();
  const RECENT_FIX_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes
  const STALE_FIX_THRESHOLD_MS = 60 * 60 * 1000; // 1 hour

  const [totalVehicles, recentFixes] = await Promise.all([
    prisma.vehicle.count({ where: { gpsProvider: { in: ['CARTRACK', 'TRAMIGO'] } } }),
    prisma.gPSTrackingLog.count({
      where: {
        timestamp: { gte: new Date(now.getTime() - RECENT_FIX_THRESHOLD_MS) },
      },
    }),
  ]);

  // Estimate tracking vs offline based on recent fixes
  // A vehicle is considered "tracking" if it has a fix within the last 10 minutes
  const trackingVehicles = await prisma.gPSTrackingLog.groupBy({
    by: ['vehicleId'],
    where: {
      timestamp: { gte: new Date(now.getTime() - RECENT_FIX_THRESHOLD_MS) },
    },
    _count: { _id: true },
  });

  const offlineVehicles = totalVehicles - trackingVehicles.length;

  return {
    total: totalVehicles,
    tracking: trackingVehicles.length,
    offline: offlineVehicles,
  };
}
