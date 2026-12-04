import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { getStaffSession } from '@/lib/auth/require-staff-session';
import {
  BookingNotCancellableError,
  executeCancellation,
} from '@/lib/booking/execute-cancellation';
import {
  calculateCancellationSettlement,
  describeRefundRoute,
  resolveCancellationTier,
  resolveRefundRoute,
  reviewRepeatNoShows,
} from '@/lib/booking/cancellation';
import { notifyBookingCancelled } from '@/lib/notifications/events';

/**
 * Cancel a booking — PRD §6.7.
 *
 * Two callers, one handler, because the money must come out identically
 * either way:
 *
 *  - a **customer** cancelling their own booking (fee tier by timing), and
 *  - **staff** cancelling on CIT's behalf, which may be a CIT-initiated
 *    cancellation (always free) — an authorization decision, so it is
 *    checked against a live staff session here and never taken from the
 *    request body. Otherwise any customer could post
 *    `{"initiatedBy":"CIT"}` and waive their own 5% fee.
 *
 * GET returns the quote for a cancellation without performing it, so the
 * customer sees exactly what they will be charged before confirming rather
 * than discovering it on the receipt.
 */
const cancelSchema = z.object({
  /** Staff only — a customer's request is always treated as CUSTOMER. */
  citInitiated: z.boolean().optional(),
});

const loadAuthorizedBooking = async (bookingId: string) => {
  const [customerSession, staffSession] = await Promise.all([
    getCustomerSession(),
    getStaffSession(),
  ]);

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payments: true },
  });
  if (!booking) return { error: 'Booking not found', status: 404 } as const;

  const isOwner = Boolean(customerSession && booking.customerId === customerSession.id);
  if (!isOwner && !staffSession) {
    // Same 404 for "not yours" as for "does not exist" — confirming that a
    // booking id is real to someone who cannot see it is an information
    // leak, however small.
    return { error: 'Booking not found', status: 404 } as const;
  }

  return { booking, staffSession, isOwner } as const;
};

export const GET = async (
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const { id } = await params;
  const loaded = await loadAuthorizedBooking(id);
  if ('error' in loaded) {
    return NextResponse.json({ error: loaded.error }, { status: loaded.status });
  }
  const { booking } = loaded;

  const now = new Date();
  const tier = resolveCancellationTier(booking.startDate, now);
  const amountPaidGhs = booking.payments
    .filter((payment) => payment.status === 'PAID')
    .reduce((total, payment) => total + Number(payment.amountGhs), 0);

  const settlement = calculateCancellationSettlement({
    rentalChargeGhs: Number(booking.totalGhs),
    depositGhs: Number(booking.depositGhs),
    amountPaidGhs,
    tier,
  });
  const paidPayment = booking.payments.find((payment) => payment.status === 'PAID');
  const refundRoute = resolveRefundRoute(
    paidPayment?.method ?? booking.payments[0]?.method ?? null,
    settlement.refundGhs,
  );

  return NextResponse.json({
    bookingId: booking.id,
    policyTier: tier,
    freeUntil: new Date(booking.startDate.getTime() - 24 * 60 * 60 * 1000).toISOString(),
    ...settlement,
    refundRoute,
    refundInstruction: describeRefundRoute(refundRoute),
  });
};

export const POST = async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) => {
  const { id } = await params;
  const loaded = await loadAuthorizedBooking(id);
  if ('error' in loaded) {
    return NextResponse.json({ error: loaded.error }, { status: loaded.status });
  }
  const { booking, staffSession } = loaded;

  const body = await request.json().catch(() => ({}));
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  // Authorization, not a preference: only a signed-in staff member can
  // waive the fee by declaring the cancellation CIT's fault.
  const initiatedBy = parsed.data.citInitiated && staffSession ? 'CIT' : 'CUSTOMER';

  try {
    const outcome = await executeCancellation({
      bookingId: booking.id,
      initiatedBy,
      cancelledById: staffSession?.id ?? null,
    });

    // Told after the cancellation has committed — `executeCancellation`
    // returns only once its transaction has committed and any Paystack
    // reversal has been attempted, so the customer is never notified of a
    // cancellation that then rolled back. `notifyBookingCancelled` is
    // best-effort: a mail outage cannot un-cancel a booking.
    await notifyBookingCancelled({
      bookingId: booking.id,
      policyTier: outcome.policyTier,
      refundAmountGhs: outcome.refundGhs,
      // The status and the route are carried through so the customer is
      // told the refund is being processed and HOW it reaches them,
      // rather than being shown a bare number. `executeCancellation`
      // promises exactly this ("the customer is told the refund is being
      // processed rather than that it has landed") — the email has to
      // keep that promise or it is worse than not mentioning it.
      refundStatus: outcome.refundStatus,
      refundInstruction: outcome.refundInstruction,
    });

    // Surface the customer's no-show history to staff on the same response
    // — a pattern nobody is shown is a pattern nobody acts on. Never
    // returned to the customer themselves.
    let repeatNoShow;
    if (staffSession) {
      const history = await prisma.cancellationRecord.findMany({
        where: { customerId: booking.customerId },
        select: { reason: true, createdAt: true },
      });
      repeatNoShow = reviewRepeatNoShows(history);
    }

    return NextResponse.json({ ...outcome, repeatNoShow });
  } catch (error) {
    if (error instanceof BookingNotCancellableError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }
};
