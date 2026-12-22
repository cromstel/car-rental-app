import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { requireStaffSession } from '@/lib/auth/require-staff-session';
import { verifyTransaction } from '@/lib/paystack';
import { notifyBookingConfirmed } from '@/lib/notifications/events';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';
import { getLogger } from '@/lib/logger';

const logger = getLogger();

/**
 * Payment confirmation and verification endpoints.
 *
 * POST - Customer returns from Paystack checkout, verify payment status.
 * PATCH - Staff manually verify a payment by Paystack reference.
 *
 * Primary confirmation comes via webhook at POST /api/payments/paystack/webhook,
 * but this provides belt-and-braces verification for:
 * - Callback URL redirects from Paystack
 * - Admin/manual reconciliation
 * - Support cases where webhook may have been missed
 */

const confirmCallbackSchema = z
  .object({
    reference: z.string().min(1),
  })
  .refine((data) => data.reference.startsWith('cit_'), {
    message: 'Invalid payment reference',
  });

export const POST = async (request: NextRequest) => {
  const body = await request.json();
  const parsed = confirmCallbackSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { reference } = parsed.data;

  // Find the payment by Paystack reference
  const payment = await prisma.payment.findFirst({
    where: { paystackReference: reference },
    include: { booking: true },
  });

  if (!payment) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
  }

  // Idempotency: if already paid, just return success
  if (payment.status === 'PAID') {
    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      bookingId: payment.bookingId,
      status: 'PAID',
      message: 'Payment already confirmed',
    });
  }

  try {
    // Verify with Paystack
    const verification = await verifyTransaction(reference);

    if (verification.status !== 'success') {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });

      return NextResponse.json({
        success: false,
        paymentId: payment.id,
        status: 'FAILED',
        message: `Payment status on Paystack: ${verification.status}`,
      });
    }

    // Amount verification
    const expectedPesewas = Math.round(Number(payment.amountGhs) * 100);
    const chargedPesewas = Math.round(verification.amountGhs * 100);

    if (chargedPesewas !== expectedPesewas) {
      logger.error(
        {
          paymentId: payment.id,
          expected: expectedPesewas,
          charged: chargedPesewas,
        },
        'Payment amount mismatch during confirmation',
      );

      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });

      return NextResponse.json({
        success: false,
        paymentId: payment.id,
        status: 'FAILED',
        message: 'Payment amount does not match our records',
      });
    }

    // Update payment and booking in transaction
    await prisma.$transaction(async (tx: PrismaTransactionClient) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'PAID' },
      });

      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { status: 'CONFIRMED' },
      });
    });

    await notifyBookingConfirmed(payment.bookingId);

    return NextResponse.json({
      success: true,
      paymentId: payment.id,
      bookingId: payment.bookingId,
      status: 'PAID',
      message: 'Payment confirmed successfully',
    });
  } catch (error) {
    logger.error({ error, reference }, 'Payment confirmation failed');

    return NextResponse.json({
      success: false,
      paymentId: payment.id,
      status: payment.status,
      message: error instanceof Error ? error.message : 'Verification failed',
    });
  }
};

/**
 * Staff endpoint to manually verify a payment by Paystack reference.
 */
const verifyReferenceSchema = z.object({
  reference: z.string().min(1),
});

export const PATCH = async (request: NextRequest) => {
  await requireStaffSession();

  const body = await request.json();
  const parsed = verifyReferenceSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { reference } = parsed.data;

  const payment = await prisma.payment.findFirst({
    where: { paystackReference: reference },
    include: { booking: true },
  });

  if (!payment) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 });
  }

  if (payment.status === 'PAID') {
    return NextResponse.json({
      payment,
      alreadyPaid: true,
      message: 'Payment already confirmed',
    });
  }

  try {
    const verification = await verifyTransaction(reference);

    if (verification.status !== 'success') {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });

      return NextResponse.json({
        success: false,
        payment,
        message: `Payment status: ${verification.status}`,
      });
    }

    const expectedPesewas = Math.round(Number(payment.amountGhs) * 100);
    const chargedPesewas = Math.round(verification.amountGhs * 100);

    if (chargedPesewas !== expectedPesewas) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });

      return NextResponse.json({
        success: false,
        payment,
        message: 'Amount mismatch',
      });
    }

    await prisma.$transaction(async (tx: PrismaTransactionClient) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'PAID' },
      });

      if (payment.booking.status === 'PENDING') {
        await tx.booking.update({
          where: { id: payment.bookingId },
          data: { status: 'CONFIRMED' },
        });
      }
    });

    await notifyBookingConfirmed(payment.bookingId);

    return NextResponse.json({
      success: true,
      payment: { ...payment, status: 'PAID' },
      message: 'Payment verified and confirmed',
    });
  } catch (error) {
    logger.error({ error, reference }, 'Manual payment verification failed');

    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Verification failed' },
      { status: 500 },
    );
  }
};
