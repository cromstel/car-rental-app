import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';

/**
 * Customer-facing live vehicle tracking — PRD §6.8/§6.9.
 * Returns the most recent GPS fix for a vehicle in the customer's ACTIVE booking.
 * Scoped to the authenticated customer's own bookings only.
 */
export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ bookingId: string }> },
) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'Authentication required' }, { status: 401 });
  }

  const { bookingId } = await params;

  // Verify the booking belongs to this customer and is ACTIVE
  const booking = await prisma.booking.findFirst({
    where: {
      id: bookingId,
      customerId: customerSession.id,
      status: 'ACTIVE',
    },
    include: { vehicle: true },
  });

  if (!booking) {
    return NextResponse.json(
      { error: 'No active booking found for this vehicle' },
      { status: 404 },
    );
  }

  // Get the most recent GPS fix for this vehicle
  const latestFix = await prisma.gPSTrackingLog.findFirst({
    where: { vehicleId: booking.vehicleId },
    orderBy: { timestamp: 'desc' },
    select: { lat: true, lng: true, speedKph: true, timestamp: true, geofenceBreach: true },
  });

  return NextResponse.json({
    vehicle: {
      id: booking.vehicle.id,
      make: booking.vehicle.make,
      model: booking.vehicle.model,
      plateNumber: booking.vehicle.plateNumber,
      gpsProvider: booking.vehicle.gpsProvider,
    },
    lastFix: latestFix ?? null,
    booking: {
      id: booking.id,
      startDate: booking.startDate,
      endDate: booking.endDate,
      pickupBranchId: booking.pickupBranchId,
      dropoffBranchId: booking.dropoffBranchId,
    },
  });
};
