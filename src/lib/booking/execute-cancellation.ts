import { prisma } from '@/lib/db/prisma';
import { refundTransaction } from '@/lib/paystack';
import {
  calculateCancellationSettlement,
  describeRefundRoute,
  isCancellableStatus,
  resolveCancellationReason,
  resolveCancellationTier,
  resolveRefundRoute,
  type CancellationInitiator,
  type RefundRoute,
} from '@/lib/booking/cancellation';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';

/**
 * The one place a booking is actually cancelled — PRD §6.7.
 *
 * Deliberately separate from lib/booking/cancellation.ts: that module is
 * pure and unit-tested; this one is the database-and-Paystack shell around
 * it. Customer cancellations, staff/CIT cancellations and the automatic
 * no-show sweep all come through here so the money is worked out by the
 * same tested code path in all three cases — a no-show that charged a
 * different fee from a late cancellation would be a bug nobody noticed
 * until a customer compared two receipts.
 *
 * **Why Paystack is called after the transaction commits, not inside it.**
 * An outbound HTTP call inside a database transaction holds locks for as
 * long as a third party takes to answer, and a timeout would roll back a
 * cancellation the customer has already been told about. So the state
 * change commits first with `refundStatus = 'PENDING'`, and the reversal
 * flips it to `COMPLETED`. If Paystack then fails, the cancellation stands
 * and the refund stays visibly outstanding — which is the honest state —
 * rather than silently vanishing.
 */

export class BookingNotCancellableError extends Error {
  readonly status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.name = 'BookingNotCancellableError';
    this.status = status;
  }
}

export type ExecuteCancellationArgs = {
  bookingId: string;
  initiatedBy: CancellationInitiator;
  /** True for the automatic no-show sweep. Logs `reason = 'NO_SHOW'`. */
  noShow?: boolean;
  /** Staff `User.id`, when a member of staff performed the cancellation. */
  cancelledById?: string | null;
  now?: Date;
};

export type CancellationOutcome = {
  bookingId: string;
  status: 'CANCELLED' | 'NO_SHOW';
  policyTier: 'FREE_24H' | 'FEE_5PCT';
  reason: string;
  feeGhs: number;
  refundGhs: number;
  outstandingFeeGhs: number;
  refundRoute: RefundRoute;
  refundStatus: 'PENDING' | 'COMPLETED' | 'NOT_APPLICABLE';
  refundInstruction: string;
  /** Set when a Paystack reversal was attempted and did not succeed. */
  refundError?: string;
};

const sumPaid = (payments: { status: string; amountGhs: unknown }[]): number =>
  payments
    .filter((payment) => payment.status === 'PAID')
    .reduce((total, payment) => total + Number(payment.amountGhs), 0);

export const executeCancellation = async ({
  bookingId,
  initiatedBy,
  noShow = false,
  cancelledById = null,
  now = new Date(),
}: ExecuteCancellationArgs): Promise<CancellationOutcome> => {
  const booking = await prisma.booking.findUnique({
    where: { id: bookingId },
    include: { payments: true, customer: { include: { corporateProfile: true } } },
  });

  if (!booking) {
    throw new BookingNotCancellableError('Booking not found', 404);
  }
  if (!isCancellableStatus(booking.status)) {
    // Covers the already-cancelled case (so a double submit is a clear 409
    // rather than a second refund) and the ACTIVE case, which belongs in
    // the return flow, not here.
    throw new BookingNotCancellableError(
      booking.status === 'ACTIVE'
        ? 'This vehicle has already been handed over — process it as a return, not a cancellation.'
        : `A booking with status ${booking.status} cannot be cancelled.`,
    );
  }

  const tier = noShow
    ? 'FEE_5PCT' // PRD §6.7: a no-show is charged as a late cancellation.
    : resolveCancellationTier(booking.startDate, now, initiatedBy);
  const reason = resolveCancellationReason(tier, initiatedBy, noShow);

  const amountPaidGhs = sumPaid(booking.payments);
  const settlement = calculateCancellationSettlement({
    rentalChargeGhs: Number(booking.totalGhs),
    depositGhs: Number(booking.depositGhs),
    amountPaidGhs,
    tier,
  });

  // The method that actually took money decides where it goes back. Fall
  // back to the booking's intended method so a corporate booking that was
  // never charged still routes to an invoice credit.
  const paidPayment = booking.payments.find((payment) => payment.status === 'PAID');
  const paymentMethod = paidPayment?.method ?? booking.payments[0]?.method ?? null;
  const refundRoute = resolveRefundRoute(paymentMethod, settlement.refundGhs);

  const newStatus = noShow ? 'NO_SHOW' : 'CANCELLED';

  await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    await tx.booking.update({
      where: { id: booking.id },
      data: { status: newStatus },
    });

    await tx.cancellationRecord.create({
      data: {
        bookingId: booking.id,
        customerId: booking.customerId,
        reason,
        policyTier: tier,
        refundGhs: settlement.refundGhs,
        feeGhs: settlement.feeGhs,
        outstandingFeeGhs: settlement.outstandingFeeGhs,
        initiatedBy,
        refundRoute,
        refundStatus: refundRoute === 'NONE' ? 'NOT_APPLICABLE' : 'PENDING',
        cancelledById,
      },
    });

    if (settlement.refundGhs > 0) {
      await tx.payment.updateMany({
        where: { bookingId: booking.id, status: 'PAID' },
        data: { status: 'REFUNDED' },
      });
    }
    // A payment that never completed should not linger as PENDING against
    // a dead booking — it would keep showing up on the branch's "awaiting
    // payment" list forever.
    await tx.payment.updateMany({
      where: { bookingId: booking.id, status: 'PENDING' },
      data: { status: 'FAILED' },
    });

    // PRD §6.7: release the vehicle so the branch can rebook it. Only ever
    // AVAILABLE → from BOOKED; a vehicle pulled into MAINTENANCE while the
    // booking sat pending must not be silently made bookable again.
    await tx.vehicle.updateMany({
      where: { id: booking.vehicleId, status: 'BOOKED' },
      data: { status: 'AVAILABLE' },
    });

    // Corporate invoice adjustment — PRD §6.7: "invoice-billed corporate
    // cancellations adjust or credit the outstanding invoice." The invoice
    // is reduced to the cancellation fee alone, or cancelled outright when
    // no fee is due.
    if (refundRoute === 'INVOICE_CREDIT' && booking.customer.corporateProfile) {
      const openInvoice = await tx.invoice.findFirst({
        where: {
          corporateProfileId: booking.customer.corporateProfile.id,
          status: { not: 'PAID' },
        },
        orderBy: { createdAt: 'desc' },
      });
      if (openInvoice) {
        const adjusted = Math.max(
          0,
          Math.round(
            (Number(openInvoice.amountGhs) - Number(booking.totalGhs) + settlement.feeGhs) * 100,
          ) / 100,
        );
        await tx.invoice.update({
          where: { id: openInvoice.id },
          data: adjusted === 0 ? { amountGhs: 0, status: 'PAID' } : { amountGhs: adjusted },
        });
      }
    }
  });

  const outcome: CancellationOutcome = {
    bookingId: booking.id,
    status: newStatus,
    policyTier: tier,
    reason,
    feeGhs: settlement.feeGhs,
    refundGhs: settlement.refundGhs,
    outstandingFeeGhs: settlement.outstandingFeeGhs,
    refundRoute,
    refundStatus: refundRoute === 'NONE' ? 'NOT_APPLICABLE' : 'PENDING',
    refundInstruction: describeRefundRoute(refundRoute),
  };

  // --- Paystack reversal, outside the transaction (see header note) ------
  if (refundRoute === 'PAYSTACK_REVERSAL' && paidPayment?.paystackReference) {
    try {
      await refundTransaction({
        transactionReference: paidPayment.paystackReference,
        amountGhs: settlement.refundGhs,
        reason: `CIT Car Rentals cancellation ${booking.id} (${reason})`,
      });
      await prisma.cancellationRecord.update({
        where: { bookingId: booking.id },
        data: { refundStatus: 'COMPLETED' },
      });
      outcome.refundStatus = 'COMPLETED';
    } catch (error) {
      // Left PENDING on purpose. Finance can retry or refund manually, and
      // the customer is told the refund is being processed rather than
      // that it has landed.
      outcome.refundError = error instanceof Error ? error.message : 'Paystack reversal failed';
    }
  }

  return outcome;
};
