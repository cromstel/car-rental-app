import { NextResponse, type NextRequest } from 'next/server';

import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { initializeTransaction } from '@/lib/paystack';
import { initiatePaymentSchema } from '@/types/payment';

/**
 * Start a payment for a booking — PRD §6.6. Card and Mobile Money both go
 * through Paystack; cash-on-pickup and corporate invoicing are staff/admin
 * actions and live elsewhere (./cash and ../invoices).
 *
 * The amount is taken from the BOOKING, never from the request body. A
 * client that could name its own price is the oldest bug in e-commerce, and
 * the booking's total was already computed server-side by lib/pricing when
 * the booking was created.
 */
export const POST = async (request: NextRequest) => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return NextResponse.json({ error: 'You need to sign in.' }, { status: 401 });
  }

  const body = await request.json();
  const parsed = initiatePaymentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }
  const { bookingId, method, momoProvider } = parsed.data;

  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { customer: { select: { id: true, email: true, accountType: true } } },
  });
  if (!booking) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  // Scoped to the session's own customer — a booking id is guessable enough
  // that this must not be an ownership check the client can skip.
  if (booking.customerId !== customerSession.id) {
    return NextResponse.json({ error: 'Booking not found' }, { status: 404 });
  }

  if (booking.status !== 'PENDING') {
    return NextResponse.json(
      { error: `This booking is ${booking.status.toLowerCase()} and cannot be paid for again.` },
      { status: 409 },
    );
  }

  if (method === 'INVOICE' || method === 'CASH') {
    // Both are settled off-platform: invoicing is a Finance/Billing Admin
    // action against an approved corporate account, cash is recorded by
    // staff at handover. Neither should mint a Paystack transaction.
    return NextResponse.json(
      {
        error:
          method === 'INVOICE'
            ? 'Invoice billing is arranged by CIT for approved corporate accounts, not paid online.'
            : 'Cash is recorded by staff at pickup — nothing to pay online.',
      },
      { status: 400 },
    );
  }

  if (method === 'BANK_TRANSFER') {
    if (booking.customer.accountType !== 'CORPORATE') {
      return NextResponse.json(
        { error: 'Bank transfer is available exclusively for corporate accounts.' },
        { status: 403 },
      );
    }
    const amountGhs = Number(booking.totalGhs) + Number(booking.depositGhs);
    const payment = await prisma.payment.create({
      data: {
        bookingId: booking.id,
        method: 'BANK_TRANSFER',
        amountGhs,
        status: 'PENDING',
      },
    });
    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      message:
        'Bank transfer instructions generated. Please transfer funds to our corporate bank account and notify billing.',
    });
  }

  // Amount comes from the booking, plus the refundable deposit that is
  // collected up front (lib/pricing's totalDueAtBookingGhs).
  const amountGhs = Number(booking.totalGhs) + Number(booking.depositGhs);

  // One payment row per attempt, created BEFORE calling Paystack so the
  // webhook always has a record to match its reference against — a
  // successful charge whose payment row failed to write would be money
  // taken with nothing to reconcile it to.
  const payment = await prisma.payment.create({
    data: {
      bookingId: booking.id,
      method,
      momoProvider: momoProvider ?? null,
      amountGhs,
      status: 'PENDING',
    },
  });

  const reference = `cit_${payment.id}`;

  try {
    const transaction = await initializeTransaction({
      email: booking.customer.email,
      amountGhs,
      reference,
      momoProvider,
      metadata: { bookingId: booking.id, paymentId: payment.id },
    });

    await prisma.payment.update({
      where: { id: payment.id },
      data: { paystackReference: transaction.reference },
    });

    return NextResponse.json({
      paymentId: payment.id,
      authorizationUrl: transaction.authorizationUrl,
      reference: transaction.reference,
      amountGhs,
    });
  } catch (error) {
    await prisma.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } });
    return NextResponse.json(
      {
        error:
          'Could not start the payment with our payment provider. Please try again in a moment.',
        detail: error instanceof Error ? error.message : undefined,
      },
      { status: 502 },
    );
  }
};
