import { NextResponse, type NextRequest } from 'next/server';

import { requireSweepAccess } from '@/lib/auth/sweep-auth';
import { getVehicleLocation, resolveGpsProvider } from '@/lib/gps';
import { ingestVehicleFix } from '@/lib/gps/ingest';
import { getRedis } from '@/lib/redis';
import { getLogger } from '@/lib/logger';

const logger = getLogger();

/**
 * GPS ingest endpoint — polls vehicle locations and records fixes.
 *
 * This endpoint is designed to be called by a scheduled job (cron) or can be
 * triggered manually by a branch manager. It iterates through all active
 * GPS-equipped vehicles, resolves the appropriate provider for each (with
 * failover), and fetches the latest location.
 *
 * Unlike the push webhooks (cartrack/webhook, tramigo/webhook), this is a
 * pull-based ingestion that works when vendors don't support webhooks or
 * when you want to poll on a schedule.
 *
 * GET: Lists pending vehicles to be ingested (for monitoring)
 * POST: Performs the actual GPS pull ingestion for all vehicles
 * HEAD: Health check endpoint
 */
const BATCH_SIZE = 10; // Process vehicles in batches to avoid timeouts

export async function GET(request: NextRequest) {
  const denied = await requireSweepAccess(
    request,
    '/api/gps/ingest',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;

  const now = new Date();
  const stats = await getVehicleTrackingStats();

  return NextResponse.json({
    status: 'ready',
    timestamp: now.toISOString(),
    vehicles: stats,
  });
}

export async function POST(request: NextRequest) {
  const denied = await requireSweepAccess(
    request,
    '/api/gps/ingest',
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  if (denied.denied) return denied.denied;

  const now = new Date();

  try {
    const stats = await performBatchIngest(now);
    logger.info({ stats }, 'GPS ingest batch completed');

    return NextResponse.json({
      status: 'success',
      timestamp: now.toISOString(),
      processed: stats.vehiclesProcessed,
      ingested: stats.vehicleCount,
      skipped: stats.skipped,
      breaches: stats.breachCount,
      degraded: stats.degradedCount,
    });
  } catch (error) {
    logger.error({ error }, 'GPS ingest batch failed');
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 },
    );
  }
}

/**
 * Health check for the ingest endpoint itself.
 * Does not require authentication.
 */
export async function HEAD(request: NextRequest) {
  const healthStatus = await checkIngestHealth();
  const status = healthStatus.healthy ? 200 : 503;

  return new NextResponse(null, { status });
}

async function checkIngestHealth() {
  const { prisma } = await import('@/lib/db/prisma');

  try {
    // Quick database connectivity check
    await prisma.$queryRaw`SELECT 1`;

    // Check if we can access provider health
    const { refreshProviderHealth } = await import('@/lib/gps');
    const health = await refreshProviderHealth();

    const healthy = health.CARTRACK.healthy || health.TRAMIGO.healthy;

    return { healthy, providers: health };
  } catch (error) {
    return { healthy: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Perform a batch of GPS pulls for active vehicles with GPS providers.
 */
async function performBatchIngest(at: Date) {
  const { prisma } = await import('@/lib/db/prisma');

  let vehicleCount = 0;
  let ingested = 0;
  let skipped = 0;
  let breachCount = 0;
  let degradedCount = 0;

  // Get all vehicles with GPS providers (excluding NONE)
  const vehicles = await prisma.vehicle.findMany({
    where: {
      status: 'AVAILABLE',
      gpsProvider: { in: ['CARTRACK', 'TRAMIGO'] },
    },
    select: {
      id: true,
      gpsDeviceId: true,
      gpsProvider: true,
      secondaryGpsProvider: true,
      secondaryGpsDeviceId: true,
    },
    orderBy: { id: 'asc' },
  });

  vehicleCount = vehicles.length;

  // Process in batches
  for (let i = 0; i < vehicles.length; i += BATCH_SIZE) {
    const batch = vehicles.slice(i, i + BATCH_SIZE);

    await Promise.all(
      batch.map(async (vehicle) => {
        try {
          // Resolve the provider (handles failover)
          const resolution = await resolveGpsProvider(vehicle.id);

          if (resolution.degraded) {
            degradedCount += 1;
            return;
          }

          if (!resolution.deviceId) {
            skipped += 1;
            return;
          }

          // Get the latest location from the appropriate provider
          const location = await getVehicleLocation(vehicle.id);

          // Ingest the fix
          const result = await ingestVehicleFix({
            gpsDeviceId: resolution.deviceId,
            provider: resolution.provider,
            lat: location.lat,
            lng: location.lng,
            speedKph: location.speedKph,
            timestamp: location.timestamp,
          });

          if (result.ingested) {
            ingested += 1;
            if ('breaches' in result) {
              breachCount += result.breaches;
            }
          } else {
            skipped += 1;
          }
        } catch (error) {
          // Log the error but continue with other vehicles
          logger.warn(
            {
              vehicleId: vehicle.id,
              error: error instanceof Error ? error.message : String(error),
            },
            'Failed to ingest GPS fix for vehicle',
          );
        }
      }),
    );
  }

  return {
    vehiclesProcessed: vehicles.length,
    vehicleCount,
    ingested,
    skipped,
    breachCount,
    degradedCount,
  };
}

/**
 * Get statistics about vehicle GPS tracking status.
 * Counts vehicles with recent fixes vs those that appear offline.
 */
async function getVehicleTrackingStats() {
  const { prisma } = await import('@/lib/db/prisma');
  const now = new Date();
  const RECENT_FIX_THRESHOLD_MS = 10 * 60 * 1000; // 10 minutes

  const totalVehicles = await prisma.vehicle.count({
    where: { gpsProvider: { in: ['CARTRACK', 'TRAMIGO'] } },
  });

  // Use distinct count for vehicles with recent fixes
  const trackingVehicles = await prisma.gPSTrackingLog.findMany({
    where: {
      timestamp: { gte: new Date(now.getTime() - RECENT_FIX_THRESHOLD_MS) },
    },
    select: { vehicleId: true },
    distinct: ['vehicleId'],
  });

  const offlineVehicles = totalVehicles - trackingVehicles.length;

  return {
    total: totalVehicles,
    tracking: trackingVehicles.length,
    offline: offlineVehicles,
  };
}
