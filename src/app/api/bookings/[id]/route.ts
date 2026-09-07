import { NextResponse } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';

/**
 * A single booking, for the customer who owns it — PRD §6.5.
 *
 * `GET /api/bookings` returns the customer's list; this fills the gap for a
 * detail view (the mobile app's booking screen, and the entry point to its
 * payment and live-tracking screens, both of which need one booking rather
 * than the whole list).
 *
 * A booking belonging to someone else returns the SAME 404 as one that does
 * not exist — matching `[id]/cancel/route.ts`. Distinguishing the two would
 * confirm that a given booking id is real to anyone who guessed it.
 */
export const GET = async (_request: Request, { params }: { params: Promise<{ id: string }> }) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const { id } = await params;

  const booking = await prisma.booking.findUnique({
    where: { id },
    include: {
      vehicle: { include: { vehicleType: true } },
      payments: {
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          status: true,
          method: true,
          amountGhs: true,
          createdAt: true,
        },
      },
    },
  });

  if (!booking || booking.customerId !== customerSession.id) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  // pickupBranchId/dropoffBranchId are plain scalars on Booking — there is
  // no Prisma relation to `include`, so resolve both names in one query
  // rather than making the client round-trip for them.
  const branches = await prisma.branch.findMany({
    where: { id: { in: [booking.pickupBranchId, booking.dropoffBranchId] } },
    select: { id: true, name: true, city: true, ghanaPostGpsCode: true },
  });
  const branchById = new Map(branches.map((b) => [b.id, b]));

  return NextResponse.json({
    booking: {
      ...booking,
      pickupBranch: branchById.get(booking.pickupBranchId) ?? null,
      dropoffBranch: branchById.get(booking.dropoffBranchId) ?? null,
    },
  });
};
