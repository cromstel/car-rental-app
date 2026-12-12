import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';

/**
 * Live fleet map data — PRD §6.8. There is no denormalized "last known
 * position" column on Vehicle (see schema.prisma), so "live" here means
 * the most recent GPSTrackingLog row per vehicle, which is exactly what
 * lib/gps/ingest.ts writes on every fix a vendor webhook delivers. A
 * vehicle with no rows yet (no webhook has ever reached it — the common
 * case until Cartrack/Tramigo are actually wired, TODO-CHECKLIST.md §8)
 * comes back with `lastFix: null` rather than being omitted, so the map
 * can render it as "no signal" instead of silently dropping it.
 */
export const GET = async () => {
  const user = await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  const where = branchScopedRoles.has(user.role) ? { branchId: user.branchId ?? '__none__' } : {};

  const [vehicles, geofences, incidents] = await Promise.all([
    prisma.vehicle.findMany({
      where,
      select: {
        id: true,
        make: true,
        model: true,
        plateNumber: true,
        status: true,
        branchId: true,
        gpsProvider: true,
        gpsTrackingLogs: {
          orderBy: { timestamp: 'desc' },
          take: 1,
          select: { lat: true, lng: true, speedKph: true, timestamp: true, geofenceBreach: true },
        },
      },
      orderBy: { plateNumber: 'asc' },
    }),
    prisma.geofence.findMany({
      where: branchScopedRoles.has(user.role)
        ? { active: true, OR: [{ branchId: null }, { branchId: user.branchId ?? '__none__' }] }
        : { active: true },
    }),
    // Include open SOS/THEFT incidents with coordinates for map display
    prisma.incident.findMany({
      where: {
        status: 'OPEN',
        type: { in: ['SOS', 'THEFT'] },
        lat: { not: null },
        lng: { not: null },
      },
      select: {
        id: true,
        type: true,
        lat: true,
        lng: true,
        createdAt: true,
      },
    }),
  ]);

  const fleet = vehicles.map((vehicle) => ({
    id: vehicle.id,
    make: vehicle.make,
    model: vehicle.model,
    plateNumber: vehicle.plateNumber,
    status: vehicle.status,
    branchId: vehicle.branchId,
    gpsProvider: vehicle.gpsProvider,
    lastFix: vehicle.gpsTrackingLogs[0] ?? null,
  }));

  return NextResponse.json({ fleet, geofences, incidents });
};
