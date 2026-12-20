import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { notifyBookingConfirmed } from '@/lib/notifications/events';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Cash on pickup — PRD §6.6: "staff records payment at handover."
 *
 * Staff-only by construction: a customer cannot mark their own booking as
 * paid in cash, which would otherwise be the simplest way to get a vehicle
 * without paying for it. The amount is read from the booking rather than
 * the request, for the same reason as the card flow.
 */
const recordCashSchema = z.object({
  bookingId: z.string().min(1),
  /** What was actually handed over, so a short payment is recorded honestly
   * rather than silently rounded up to the booking total. */
  amountReceivedGhs: z.coerce.number().nonnegative(),
});

export const POST = async (request: NextRequest) => {
  const user = await requireRole(
    'STAFF',
    'BRANCH_MANAGER',
    'FLEET_MANAGER',
    'FINANCE_ADMIN',
    'ADMIN',
  );

  const body = await request.json();
  const parsed = recordCashSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { bookingId, amountReceivedGhs } = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payments: true },
  });
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  const branchScopedRoles = new Set(['STAFF', 'BRANCH_MANAGER']);
  if (
    branchScopedRoles.has(user.role) &&
    user.branchId &&
    booking.pickupBranchId !== user.branchId
  ) {
    return NextResponse.json(
      { error: 'Unauthorized: booking belongs to another branch' },
      { status: 403 },
    );
  }

  if (booking.payments.some((payment) => payment.status === 'PAID')) {
    return NextResponse.json({ error: 'This booking has already been paid for.' }, { status: 409 });
  }

  const dueGhs = Number(booking.totalGhs) + Number(booking.depositGhs);
  const shortfallGhs = Math.round((dueGhs - amountReceivedGhs) * 100) / 100;

  if (shortfallGhs > 0) {
    // Recorded, not rejected — staff may legitimately take a part payment —
    // but the booking is NOT confirmed on a short payment, so the vehicle
    // isn't handed over against money that hasn't arrived.
    await prisma.payment.create({
      data: {
        bookingId: booking.id,
        method: 'CASH',
        amountGhs: amountReceivedGhs,
        status: 'PENDING',
      },
    });
    return NextResponse.json(
      {
        recorded: true,
        confirmed: false,
        dueGhs,
        amountReceivedGhs,
        shortfallGhs,
        message: `Part payment recorded. GHS ${shortfallGhs.toFixed(2)} still outstanding before handover.`,
      },
      { status: 202 },
    );
  }

  const result = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const payment = await tx.payment.create({
      data: {
        bookingId: booking.id,
        method: 'CASH',
        amountGhs: amountReceivedGhs,
        status: 'PAID',
      },
    });
    const updated = await tx.booking.update({
      where: { id: booking.id },
      data: { status: 'CONFIRMED' },
    });
    return { payment, booking: updated };
  });

  // After the transaction commits — the customer is told their booking is
  // confirmed once it actually is, and a provider outage cannot undo the
  // cash payment staff just took.
  await notifyBookingConfirmed(booking.id);

  return NextResponse.json({
    recorded: true,
    confirmed: true,
    dueGhs,
    amountReceivedGhs,
    changeGhs: Math.round((amountReceivedGhs - dueGhs) * 100) / 100,
    payment: result.payment,
  });
};
