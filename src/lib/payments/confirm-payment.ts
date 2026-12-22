'use server';

import { z } from 'zod';
import { prisma } from '@/lib/db/prisma';
import { getCustomerSession } from '@/lib/auth/require-customer-session';
import { verifyTransaction, listTransactions } from '@/lib/paystack';
import { notifyBookingConfirmed } from '@/lib/notifications/events';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * Payment confirmation Server Action - PRD §6.6.
 *
 * This is used when:
 * 1. Customer returns from Paystack checkout (callback URL)
 * 2. Admin/staff manually verifies a payment
 * 3. Reconciliation job checks pending payments
 *
 * The webhook is the primary path; this is belt-and-braces verification.
 */
const confirmPaymentSchema = z.object({
  paymentId: z.string().min(1),
  /** Optional: force re-verification even if already PAID */
  forceVerify: z.boolean().default(false),
});

export type ConfirmPaymentInput = z.infer<typeof confirmPaymentSchema>;

export type ConfirmPaymentResult = {
  success: boolean;
  paymentId: string;
  bookingId: string;
  status: string;
  message: string;
  alreadyProcessed?: boolean;
};

export const confirmPayment = async (input: ConfirmPaymentInput): Promise<ConfirmPaymentResult> => {
  const customerSession = await getCustomerSession();
  if (!customerSession) {
    return {
      success: false,
      paymentId: '',
      bookingId: '',
      status: '',
      message: 'You need to sign in.',
    };
  }

  const parsed = confirmPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      paymentId: '',
      bookingId: '',
      status: '',
      message: parsed.error.flatten().formErrors.join(', '),
    };
  }

  const { paymentId, forceVerify } = parsed.data;

  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { booking: { include: { customer: { select: { id: true } } } } },
  });

  if (!payment) {
    return { success: false, paymentId, bookingId: '', status: '', message: 'Payment not found' };
  }

  // Scoped to the session's own customer
  if (payment.booking.customerId !== customerSession.id) {
    return { success: false, paymentId, bookingId: '', status: '', message: 'Payment not found' };
  }

  // Already processed - idempotent
  if (payment.status === 'PAID' && !forceVerify) {
    return {
      success: true,
      paymentId,
      bookingId: payment.bookingId,
      status: 'PAID',
      message: 'Payment already confirmed',
      alreadyProcessed: true,
    };
  }

  // Only verify Paystack transactions
  if (!payment.paystackReference) {
    return {
      success: false,
      paymentId,
      bookingId: payment.bookingId,
      status: payment.status,
      message: 'No Paystack reference to verify',
    };
  }

  try {
    // Verify directly with Paystack
    const verification = await verifyTransaction(payment.paystackReference);

    if (verification.status !== 'success') {
      await prisma.payment.update({
        where: { id: paymentId },
        data: { status: 'FAILED' },
      });
      return {
        success: false,
        paymentId,
        bookingId: payment.bookingId,
        status: 'FAILED',
        message: `Payment was ${verification.status} on Paystack`,
      };
    }

    // Amount check - must match what we recorded
    const expectedPesewas = Math.round(Number(payment.amountGhs) * 100);
    const chargedPesewas = Math.round(verification.amountGhs * 100);

    if (chargedPesewas !== expectedPesewas) {
      await prisma.payment.update({
        where: { id: paymentId },
        data: { status: 'FAILED' },
      });
      return {
        success: false,
        paymentId,
        bookingId: payment.bookingId,
        status: 'FAILED',
        message: `Amount mismatch: expected ${expectedPesewas} pesewas, got ${chargedPesewas}`,
      };
    }

    // Update payment and booking in transaction
    await prisma.$transaction(async (tx: PrismaTransactionClient) => {
      await tx.payment.update({
        where: { id: paymentId },
        data: { status: 'PAID' },
      });

      await tx.booking.update({
        where: { id: payment.bookingId },
        data: { status: 'CONFIRMED' },
      });
    });

    // Notify after transaction commits
    await notifyBookingConfirmed(payment.bookingId);

    return {
      success: true,
      paymentId,
      bookingId: payment.bookingId,
      status: 'PAID',
      message: 'Payment confirmed successfully',
    };
  } catch (error) {
    return {
      success: false,
      paymentId,
      bookingId: payment.bookingId,
      status: payment.status,
      message: error instanceof Error ? error.message : 'Verification failed',
    };
  }
};

/**
 * Admin/staff action to manually verify a payment by Paystack reference.
 * Used for reconciliation and support cases.
 */
export const verifyPaymentByReference = async (
  reference: string,
): Promise<{
  success: boolean;
  payment?: { id: string; bookingId: string; status: string };
  message: string;
}> => {
  const payment = await prisma.payment.findFirst({
    where: { paystackReference: reference },
    include: { booking: true },
  });

  if (!payment) {
    return { success: false, message: 'No payment found for this reference' };
  }

  try {
    const verification = await verifyTransaction(reference);

    if (verification.status !== 'success') {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });
      return { success: false, message: `Payment was ${verification.status} on Paystack` };
    }

    const expectedPesewas = Math.round(Number(payment.amountGhs) * 100);
    const chargedPesewas = Math.round(verification.amountGhs * 100);

    if (chargedPesewas !== expectedPesewas) {
      await prisma.payment.update({
        where: { id: payment.id },
        data: { status: 'FAILED' },
      });
      return { success: false, message: 'Amount mismatch' };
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

    return {
      success: true,
      payment: { id: payment.id, bookingId: payment.bookingId, status: 'PAID' },
      message: 'Payment verified and confirmed',
    };
  } catch (error) {
    return {
      success: false,
      message: error instanceof Error ? error.message : 'Verification failed',
    };
  }
};

/**
 * Reconciliation function - lists recent Paystack transactions and matches them
 * against our payment records. Useful for catching missed webhooks.
 */
export const reconcilePayments = async (
  daysBack: number = 7,
): Promise<{
  matched: number;
  updated: number;
  errors: string[];
}> => {
  const fromDate = new Date();
  fromDate.setDate(fromDate.getDate() - daysBack);

  const errors: string[] = [];
  let matched = 0;
  let updated = 0;

  try {
    const transactions = await listTransactions({
      from: fromDate.toISOString(),
      perPage: 100,
    });

    // eslint-disable-next-line no-restricted-syntax
    for (const tx of transactions.data) {
      if (tx.status !== 'success') continue;

      const payment = await prisma.payment.findFirst({
        where: { paystackReference: tx.reference },
      });

      if (!payment) {
        errors.push(`No payment record for Paystack transaction: ${tx.reference}`);
        // eslint-disable-next-line no-continue
        continue;
      }

      matched++;

      if (payment.status !== 'PAID') {
        const expectedPesewas = Math.round(Number(payment.amountGhs) * 100);
        const chargedPesewas = tx.amount;

        if (chargedPesewas === expectedPesewas) {
          await prisma.$transaction(async (txPrisma: PrismaTransactionClient) => {
            await txPrisma.payment.update({
              where: { id: payment.id },
              data: { status: 'PAID' },
            });

            const booking = await txPrisma.booking.findUnique({
              where: { id: payment.bookingId },
            });
            if (booking?.status === 'PENDING') {
              await txPrisma.booking.update({
                where: { id: payment.bookingId },
                data: { status: 'CONFIRMED' },
              });
            }
          });

          await notifyBookingConfirmed(payment.bookingId);
          // eslint-disable-next-line no-plusplus
          updated++;
        } else {
          errors.push(
            `Amount mismatch for ${tx.reference}: expected ${expectedPesewas}, got ${chargedPesewas}`,
          );
        }
      }
    }
  } catch (error) {
    errors.push(error instanceof Error ? error.message : 'Reconciliation failed');
  }

  return { matched, updated, errors };
};
