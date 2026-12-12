import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { requireRole } from '@/lib/auth/require-staff-session';
import { isCancellableStatus, noShowGraceExpiresAt } from '@/lib/booking/cancellation';

/**
 * Log that the customer contacted the branch — PRD §6.7.
 *
 * This is the second half of the no-show test ("has not arrived, **and has
 * not contacted the branch**"), and without somewhere to record it the
 * grace window would penalize exactly the customers who did the right
 * thing and rang ahead. Staff-only: a customer marking their own booking
 * as "I called" would make the no-show rule unenforceable.
 *
 * Contact is recorded even after the grace window has closed, as long as
 * the booking is still awaiting pickup — a customer who reaches the branch
 * two and a half hours late has still made contact, and staff should be
 * able to stop the sweep from charging them.
 */
const contactSchema = z.object({
  note: z.string().max(500).optional(),
  /** Clears a previously logged contact, e.g. recorded against the wrong
   * booking. Keeps the correction auditable rather than done in the DB. */
  clear: z.boolean().optional(),
});

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  await requireRole('STAFF', 'BRANCH_MANAGER', 'FLEET_MANAGER', 'GLOBAL_SUPER_ADMIN');
  const { id } = await params;

  const body = await request.json().catch(() => ({}));
  const parsed = contactSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const booking = await prisma.booking.findUnique({ where: { id } });
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }
  if (!isCancellableStatus(booking.status)) {
    return NextResponse.json(
      { error: `Contact cannot be logged against a ${booking.status} booking.` },
      { status: 409 },
    );
  }

  const updated = await prisma.booking.update({
    where: { id },
    data: { customerContactedAt: parsed.data.clear ? null : new Date() },
  });

  return NextResponse.json({
    bookingId: updated.id,
    customerContactedAt: updated.customerContactedAt,
    graceExpiresAt: noShowGraceExpiresAt(updated.startDate),
    message: parsed.data.clear
      ? 'Contact record cleared — this booking is back in the no-show sweep.'
      : 'Contact logged — this booking will not be marked as a no-show.',
  });
};
