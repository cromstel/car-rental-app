import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { summarizeTrip, type TrackPoint } from '@/lib/gps/telemetry';

/**
 * Trip history for one rental — PRD §6.8 "trip history log per rental
 * (route, distance, timestamps)". `summarizeTrip` (lib/gps/telemetry.ts)
 * is pure and already tested; this route's whole job is fetching the
 * right rows and handing them to it.
 *
 * GPSTrackingLog has no `bookingId` column (see schema.prisma's Booking
 * model comment) — a trip is derived by joining on `vehicleId` and the
 * booking's own `[startDate, endDate]` window. That is imprecise if the
 * same vehicle is re-let with no gap (`turnaroundMinutes` defaults to 0,
 * TODO-CHECKLIST.md's outstanding-items note), which would attribute a
 * few seconds of the next renter's first fix to this trip's tail. Adding
 * `bookingId` to GPSTrackingLog would fix this properly but only once a
 * live position feed exists to populate it — not worth doing ahead of
 * that.
 */
export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) => {
  const user = await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'GLOBAL_SUPER_ADMIN',
  );
  const { bookingId } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      startDate: true,
      endDate: true,
      status: true,
      customer: { select: { fullName: true } },
      vehicle: {
        select: { id: true, branchId: true, make: true, model: true, plateNumber: true },
      },
    },
  });
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  if (branchScopedRoles.has(user.role) && booking.vehicle.branchId !== user.branchId) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const logs = await prisma.gPSTrackingLog.findMany({
    where: {
      vehicleId: booking.vehicle.id,
      timestamp: { gte: booking.startDate, lte: booking.endDate ?? new Date() },
    },
    orderBy: { timestamp: 'asc' },
    select: { lat: true, lng: true, speedKph: true, timestamp: true },
  });

  const points: TrackPoint[] = logs.map((log) => ({
    lat: log.lat,
    lng: log.lng,
    speedKph: log.speedKph,
    timestamp: log.timestamp,
  }));

  return NextResponse.json({
    booking: {
      id: booking.id,
      startDate: booking.startDate,
      endDate: booking.endDate,
      status: booking.status,
      customer: booking.customer,
      vehicle: booking.vehicle,
    },
    summary: summarizeTrip(points),
    points,
  });
};
