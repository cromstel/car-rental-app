import { prisma } from '@/lib/db/prisma';
import { refundTransaction } from '@/lib/paystack';
import { calculateInvoiceDueDate } from '@/lib/payments/invoice';
import { buildExtraFeeInvoiceLines } from '@/lib/payments/invoice-lines';
import { calculateTier, pointsForBooking } from '@/lib/loyalty';
import {
  buildReturnCondition,
  isPickupEligibleStatus,
  isReturnEligibleStatus,
} from '@/lib/booking/inspection';
import {
  deriveFuelUsage,
  effectiveLitres,
  litresPer100Km,
  litresForTier,
  parseFuelTier,
  type FuelReading,
} from '@/lib/booking/fuel';
import {
  calculateExtraFees,
  settleDeposit,
  type ExtraFeeRates,
  type ExtraFeeResult,
} from '@/lib/pricing';
import type { PrismaTransactionClient } from '@/lib/pricing/audit';
import { notifyLoyaltyTierUp } from '@/lib/notifications/events';

/**
 * The one place a pickup or return is actually recorded — PRD §6.10.
 * Deliberately separate from lib/booking/inspection.ts (pure, unit-tested);
 * this is the database-and-Paystack shell around it, same split as
 * cancellation.ts/execute-cancellation.ts.
 *
 * A return can only be filed once a pickup inspection exists for the same
 * booking — the pickup mileage reading is the baseline `kmDriven` is
 * computed from, so a return with no pickup on record has nothing to
 * measure against.
 */

export class InspectionNotAllowedError extends Error {
  readonly status: number;

  constructor(message: string, status = 409) {
    super(message);
    this.name = 'InspectionNotAllowedError';
    this.status = status;
  }
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

const feeRatesFromRules = (feeRules: { code: string; amountGhs: unknown }[]): ExtraFeeRates => {
  const rateFor = (code: string): number => {
    const rule = feeRules.find((r) => r.code === code);
    return rule ? Number(rule.amountGhs) : 0;
  };
  return {
    lateReturnPerHourGhs: rateFor('LATE_RETURN_PER_HOUR'),
    excessMileagePerKmGhs: rateFor('EXCESS_MILEAGE_PER_KM'),
    includedKmPerDay: rateFor('INCLUDED_KM_PER_DAY'),
    cleaningFeeGhs: rateFor('CLEANING'),
    fuelShortfallPerLitreGhs: rateFor('FUEL_SHORTFALL_PER_LITRE'),
    lateReturnGraceHours: rateFor('LATE_RETURN_GRACE_HOURS'),
  };
};

export type ExecutePickupArgs = {
  bookingId: string;
  mileage: number;
  fuelLevel: string;
  /** Litres measured at the handover, if staff took the reading. */
  fuelLitres?: number | null;
  /** Litres the branch put in before handing over, if any. */
  refuelledLitres?: number | null;
  /** What that refuelling cost, in GHS. */
  refuelledCostGhs?: number | null;
  notes: string;
  photos: string[];
  inspectedById: string;
};

export const executePickupInspection = async (args: ExecutePickupArgs) => {
  const booking = await prisma.booking.findUnique({ where: { id: args.bookingId } });
  if (!booking) {
    throw new InspectionNotAllowedError('Booking not found', 404);
  }
  if (!isPickupEligibleStatus(booking.status)) {
    throw new InspectionNotAllowedError(
      `A booking with status ${booking.status} cannot be picked up — it must be CONFIRMED.`,
    );
  }

  const existingPickup = await prisma.inspectionReport.findFirst({
    where: { bookingId: booking.id, stage: 'PICKUP' },
  });
  if (existingPickup) {
    throw new InspectionNotAllowedError(
      'A pickup inspection has already been filed for this booking.',
    );
  }

  const vehicle = await prisma.vehicle.findUnique({
    where: { id: booking.vehicleId },
    select: { fuelTankCapacityLitres: true, fuelType: true },
  });

  // The tier is normalised before it is stored: the checklist used to be a
  // free-text box, so "full", "Full" and "FULL" all exist in the database
  // already. Storing the canonical form means the return side can compare
  // the two handovers reliably.
  const tier = parseFuelTier(args.fuelLevel);
  const tierLitres = litresForTier(tier, vehicle?.fuelTankCapacityLitres ?? null);
  const fuelLitres = args.fuelLitres ?? tierLitres;

  return prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const created = await tx.inspectionReport.create({
      data: {
        bookingId: booking.id,
        vehicleId: booking.vehicleId,
        stage: 'PICKUP',
        fuelLevel: tier ?? args.fuelLevel,
        fuelLitres,
        fuelCostGhs: args.refuelledCostGhs ?? null,
        mileage: args.mileage,
        notes: args.notes,
        photos: args.photos,
        inspectedById: args.inspectedById,
      },
    });
    await tx.booking.update({ where: { id: booking.id }, data: { status: 'ACTIVE' } });
    // The odometer reading just taken becomes the vehicle's new baseline —
    // the return inspection measures kmDriven against the PICKUP report's
    // own mileage, not this column, but keeping Vehicle.mileage current is
    // what the fleet table and maintenance log read from. The fuel level
    // is kept in step for the same reason: the fleet list can show what is
    // in the tank without joining every inspection.
    await tx.vehicle.update({
      where: { id: booking.vehicleId },
      data: {
        mileage: args.mileage,
        fuelLevel: tier ?? args.fuelLevel,
      },
    });

    // A refuelling done before the handover is money the company spent to
    // put the car in the customer's hands — it belongs in the fuel ledger
    // so fuel spend is reportable, and it must not be confused with fuel
    // the CUSTOMER consumed.
    if (args.refuelledLitres && args.refuelledLitres > 0) {
      await tx.fuelRecord.create({
        data: {
          vehicleId: booking.vehicleId,
          bookingId: booking.id,
          litres: args.refuelledLitres,
          costGhs: args.refuelledCostGhs ?? 0,
          costPerLitreGhs:
            args.refuelledCostGhs != null && args.refuelledLitres > 0
              ? round2(args.refuelledCostGhs / args.refuelledLitres)
              : 0,
          fuelType: vehicle?.fuelType ?? null,
          odometerKm: args.mileage,
          reason: 'PREP',
          performedById: args.inspectedById,
        },
      });
    }

    return created;
  });
};

/** Which way money moves at return, decided from the settlement + how the
 * booking was paid — a corporate/invoice account never gets a card
 * refund or a cash-counter charge, and a card/MoMo customer's excess
 * charge is collected in person rather than billed to a card on file
 * (there is no stored payment method to charge silently). */
const resolveReturnBillingRoute = ({
  stillOwedGhs,
  refundGhs,
  isInvoiceBilled,
  hasCorporateProfile,
  paidPaymentMethod,
}: {
  stillOwedGhs: number;
  refundGhs: number;
  isInvoiceBilled: boolean;
  hasCorporateProfile: boolean;
  paidPaymentMethod?: string;
}): ReturnOutcome['billingRoute'] => {
  if (stillOwedGhs > 0) {
    return isInvoiceBilled && hasCorporateProfile ? 'INVOICE_ADJUSTMENT' : 'CASH_COUNTER';
  }
  if (refundGhs > 0 && !isInvoiceBilled) {
    return paidPaymentMethod === 'CARD' || paidPaymentMethod === 'MOMO'
      ? 'PAYSTACK_REFUND'
      : 'CASH_COUNTER';
  }
  return 'NONE';
};

export type ExecuteReturnArgs = {
  bookingId: string;
  mileage: number;
  fuelLevel: string;
  /** Litres measured at the return, if staff took the reading. */
  fuelLitres?: number | null;
  /** Litres the branch put in to bring the tank back up (e.g. to cover a
   * customer's shortfall) during or after the return. */
  refuelledLitres?: number | null;
  /** What that refuelling cost, in GHS. */
  refuelledCostGhs?: number | null;
  notes: string;
  photos: string[];
  needsCleaning: boolean;
  /** Staff-entered shortfall, used ONLY when the pickup→return drop could
   * not be measured (no numeric reading at either end). */
  fuelShortfallLitres: number;
  inspectedById: string;
  now?: Date;
};

export type ReturnOutcome = {
  bookingId: string;
  inspectionReportId: string;
  extraFees: ExtraFeeResult;
  depositSettlement: { refundGhs: number; stillOwedGhs: number };
  /** Where money moves as a result of this return, if anywhere. */
  billingRoute: 'INVOICE_ADJUSTMENT' | 'PAYSTACK_REFUND' | 'CASH_COUNTER' | 'NONE';
  refundStatus: 'PENDING' | 'COMPLETED' | 'NOT_APPLICABLE';
  /** Set when a Paystack reversal was attempted and did not succeed. */
  refundError?: string;
  /** What the two handovers showed about fuel, when it could be measured. */
  fuel?: {
    pickupLitres: number | null;
    returnLitres: number | null;
    consumedLitres: number | null;
    shortfallLitres: number | null;
    litresPer100Km: number | null;
    /** True when the shortfall was MEASURED from the two handovers rather
     * than taken from the staff-entered number. */
    measured: boolean;
  };
};

export const executeReturnInspection = async (args: ExecuteReturnArgs): Promise<ReturnOutcome> => {
  const now = args.now ?? new Date();

  const booking = await prisma.booking.findUnique({
    where: { id: args.bookingId },
    include: { payments: true, customer: { include: { corporateProfile: true } } },
  });
  if (!booking) {
    throw new InspectionNotAllowedError('Booking not found', 404);
  }
  if (!isReturnEligibleStatus(booking.status)) {
    throw new InspectionNotAllowedError(
      `A booking with status ${booking.status} cannot be returned — it must be ACTIVE.`,
    );
  }

  const pickupReport = await prisma.inspectionReport.findFirst({
    where: { bookingId: booking.id, stage: 'PICKUP' },
  });
  if (!pickupReport || pickupReport.mileage === null) {
    throw new InspectionNotAllowedError(
      'No pickup inspection with a mileage reading exists for this booking yet.',
    );
  }
  // Caught here, not left to buildReturnCondition's generic throw below, so
  // a staff typo in the odometer reading comes back as a clean 400 rather
  // than an unhandled 500.
  if (args.mileage < pickupReport.mileage) {
    throw new InspectionNotAllowedError(
      `Return mileage (${args.mileage}) cannot be less than the pickup mileage (${pickupReport.mileage}).`,
      400,
    );
  }

  const vehicle = await prisma.vehicle.findUnique({
    where: { id: booking.vehicleId },
    select: { fuelTankCapacityLitres: true, fuelType: true },
  });

  // --- Fuel: measure what the customer used and what they failed to return.
  //
  // The PICKUP report is the baseline: the level the car was handed over
  // at. The shortfall is the drop from THAT level to the level it came
  // back at — not from a full tank. A customer handed a half-full car and
  // returned it empty owes nothing; one handed a full car and returned it
  // a quarter down owes a quarter tank.
  //
  // When either end can be turned into litres (a measurement, or a tier
  // against a known tank capacity), the shortfall is MEASURED and the
  // staff-entered number is ignored — that is the whole point: the number
  // on the charge is now a fact about the two handovers, not an assertion.
  // Only when it cannot be measured does the staff figure stand in.
  const returnTier = parseFuelTier(args.fuelLevel);
  const returnTierLitres = litresForTier(returnTier, vehicle?.fuelTankCapacityLitres ?? null);
  const returnLitres = args.fuelLitres ?? returnTierLitres;

  const pickupReading: FuelReading = {
    tier: parseFuelTier(pickupReport.fuelLevel),
    litres: pickupReport.fuelLitres,
    tierLitres: litresForTier(
      pickupReport.fuelLevel,
      vehicle?.fuelTankCapacityLitres ?? null,
    ),
  };
  const returnReading: FuelReading = {
    tier: returnTier,
    litres: args.fuelLitres ?? null,
    tierLitres: returnTierLitres,
  };
  const usage = deriveFuelUsage({ pickup: pickupReading, return: returnReading });
  const kmDriven = args.mileage - pickupReport.mileage;

  const measuredShortfallLitres = usage.shortfallLitres;
  const billableShortfallLitres =
    measuredShortfallLitres ?? Math.max(0, args.fuelShortfallLitres);

  const feeRules = await prisma.feeRule.findMany({ where: { active: true } });
  const rates = feeRatesFromRules(feeRules);

  const condition = buildReturnCondition({
    startDate: booking.startDate,
    endDate: booking.endDate,
    returnedAt: now,
    pickupMileage: pickupReport.mileage,
    returnMileage: args.mileage,
    needsCleaning: args.needsCleaning,
    fuelShortfallLitres: billableShortfallLitres,
  });

  const extraFees = calculateExtraFees(condition, rates);
  const depositSettlement = settleDeposit(Number(booking.depositGhs), extraFees.totalGhs);

  const isInvoiceBilled = booking.payments.some((payment) => payment.method === 'INVOICE');
  const paidPayment = booking.payments.find(
    (payment) => payment.status === 'PAID' && payment.method !== 'INVOICE',
  );

  // Derived up front, from data the transaction below doesn't change, so
  // both the writes inside it and the Paystack call after it agree on the
  // same route without relying on control flow through a closure.
  const billingRoute = resolveReturnBillingRoute({
    stillOwedGhs: depositSettlement.stillOwedGhs,
    refundGhs: depositSettlement.refundGhs,
    isInvoiceBilled,
    hasCorporateProfile: Boolean(booking.customer.corporateProfile),
    paidPaymentMethod: paidPayment?.method,
  });
  const refundStatus: ReturnOutcome['refundStatus'] =
    billingRoute === 'PAYSTACK_REFUND' ? 'PENDING' : 'NOT_APPLICABLE';

  const txResult = await prisma.$transaction(async (tx: PrismaTransactionClient) => {
    const created = await tx.inspectionReport.create({
      data: {
        bookingId: booking.id,
        vehicleId: booking.vehicleId,
        stage: 'RETURN',
        fuelLevel: returnTier ?? args.fuelLevel,
        fuelLitres: returnLitres,
        fuelConsumedLitres: usage.consumedLitres,
        fuelShortfallLitres: measuredShortfallLitres,
        fuelCostGhs: args.refuelledCostGhs ?? null,
        mileage: args.mileage,
        notes: args.notes,
        discrepancyFlagged: extraFees.lines.length > 0,
        photos: args.photos,
        inspectedById: args.inspectedById,
      },
    });

    await tx.booking.update({ where: { id: booking.id }, data: { status: 'COMPLETED' } });
    // Only ever BOOKED → AVAILABLE, matching execute-cancellation.ts's
    // guard: a vehicle pulled into MAINTENANCE mid-rental must not be
    // silently made bookable again just because its rental ended.
    await tx.vehicle.updateMany({
      where: { id: booking.vehicleId, status: 'BOOKED' },
      data: {
        status: 'AVAILABLE',
        mileage: args.mileage,
        fuelLevel: returnTier ?? args.fuelLevel,
      },
    });

    // A refuelling done at or after the return is the company buying back
    // the fuel a customer failed to return (or topping the tank up before
    // the next rental). It is recorded against the booking so the fuel
    // ledger explains both the litres consumed and the money spent.
    if (args.refuelledLitres && args.refuelledLitres > 0) {
      await tx.fuelRecord.create({
        data: {
          vehicleId: booking.vehicleId,
          bookingId: booking.id,
          litres: args.refuelledLitres,
          costGhs: args.refuelledCostGhs ?? 0,
          costPerLitreGhs:
            args.refuelledCostGhs != null && args.refuelledLitres > 0
              ? round2(args.refuelledCostGhs / args.refuelledLitres)
              : 0,
          fuelType: vehicle?.fuelType ?? null,
          odometerKm: args.mileage,
          reason: 'RETURN',
          performedById: args.inspectedById,
        },
      });
    }

    // Loyalty points — PRD §6.11. Awarded on COMPLETED only (not at
    // booking or payment time), so a cancelled or no-show rental never
    // earns, and inside this same transaction so points can never be
    // credited for a return that then failed to commit.
    //
    // The account is upserted rather than assumed: nothing creates a
    // LoyaltyAccount at registration, so a customer's first completed
    // rental is what brings theirs into existence.
    //
    // Points are earned at the multiplier for the tier the customer was
    // in BEFORE this booking (the tier is derived from the balance at
    // award time, not the balance after it — otherwise the first
    // booking that crosses a threshold would be paid at the rate it
    // just unlocked, not the rate it was earned at).
    const accountBefore = await tx.loyaltyAccount.findUnique({
      where: { customerId: booking.customerId },
      select: { pointsBalance: true, tier: true },
    });
    const tierBefore = calculateTier(accountBefore?.pointsBalance ?? 0);
    const pointsEarned = pointsForBooking(Number(booking.totalGhs), tierBefore);
    // Captured here and reported back to the caller so the tier-up notice
    // can be sent after the transaction commits — never from inside it.
    let tierUpgrade: { customerId: string; newTier: string } | null = null;
    if (pointsEarned > 0) {
      const account = await tx.loyaltyAccount.upsert({
        where: { customerId: booking.customerId },
        create: { customerId: booking.customerId, pointsBalance: pointsEarned },
        update: { pointsBalance: { increment: pointsEarned } },
      });

      // Tier is derived from the balance, not stored and trusted: a
      // manual admin adjustment to the balance can move a customer
      // across a threshold, and recomputing here keeps the stored tier
      // from drifting away from the points it claims to describe.
      const newBalance = account.pointsBalance;
      const newTier = calculateTier(newBalance);
      if (newTier !== account.tier) {
        await tx.loyaltyAccount.update({
          where: { id: account.id },
          data: { tier: newTier },
        });
        await tx.loyaltyLedgerEntry.create({
          data: {
            loyaltyAccountId: account.id,
            points: 0,
            reason: `Tier upgraded to ${newTier}`,
          },
        });
        tierUpgrade = { customerId: booking.customerId, newTier };
      }

      await tx.loyaltyLedgerEntry.create({
        data: {
          loyaltyAccountId: account.id,
          points: pointsEarned,
          reason: `Booking ${booking.id} completed`,
        },
      });
    }

    if (billingRoute === 'INVOICE_ADJUSTMENT' && booking.customer.corporateProfile) {
      // PRD §6.10: "corporate bookings add charges to the next invoice
      // instead" — never a card/cash collection for an invoice account.
      const profile = booking.customer.corporateProfile;

      // The extra fees are broken down into invoice lines here rather than
      // billing a bare lump sum, so the company's invoice shows WHAT it is
      // being charged for. The deposit is applied to the fees in order, so
      // the lines sum to exactly `stillOwedGhs` — the part of the charges
      // the deposit did not cover.
      const extraFeeLines = buildExtraFeeInvoiceLines(extraFees.lines, Number(booking.depositGhs));

      const openInvoice = await tx.invoice.findFirst({
        where: { corporateProfileId: profile.id, status: { not: 'PAID' } },
        orderBy: { createdAt: 'desc' },
      });
      if (openInvoice) {
        await tx.invoice.update({
          where: { id: openInvoice.id },
          data: { amountGhs: Number(openInvoice.amountGhs) + depositSettlement.stillOwedGhs },
        });
        // An open invoice already carries its own lines (the rental charge
        // and its taxes, issued against the booking). The extra fee is
        // APPENDED to them, so the invoice's breakdown keeps explaining
        // the whole amount owed. The appended lines start at the end of the
        // existing breakdown.
        const existingLineCount = await tx.invoiceLineItem.count({
          where: { invoiceId: openInvoice.id },
        });
        if (extraFeeLines.length > 0) {
          await tx.invoiceLineItem.createMany({
            data: extraFeeLines.map((line) => ({
              invoiceId: openInvoice.id,
              description: line.description,
              lineType: line.lineType,
              quantity: line.quantity,
              unitAmountGhs: line.unitAmountGhs,
              amountGhs: line.amountGhs,
              countsTowardsTotal: line.countsTowardsTotal,
              position: existingLineCount + line.position,
            })),
          });
        }
      } else {
        await tx.invoice.create({
          data: {
            corporateProfileId: profile.id,
            amountGhs: depositSettlement.stillOwedGhs,
            dueDate: calculateInvoiceDueDate(now, profile.paymentTermsDays),
            status: 'ISSUED',
            lineItems: {
              create: extraFeeLines.map((line) => ({
                description: line.description,
                lineType: line.lineType,
                quantity: line.quantity,
                unitAmountGhs: line.unitAmountGhs,
                amountGhs: line.amountGhs,
                countsTowardsTotal: line.countsTowardsTotal,
                position: line.position,
              })),
            },
          },
        });
      }
    } else if (billingRoute === 'CASH_COUNTER' && depositSettlement.stillOwedGhs > 0) {
      // Card/MoMo/cash customers: staff is physically present at the
      // counter for a return, so an amount beyond the deposit is recorded
      // as a cash collection rather than an unattended card charge —
      // there is no stored payment method to charge silently.
      await tx.payment.create({
        data: {
          bookingId: booking.id,
          method: 'CASH',
          amountGhs: depositSettlement.stillOwedGhs,
          status: 'PENDING',
        },
      });
    }
    // PAYSTACK_REFUND writes nothing here — the reversal itself happens
    // after the transaction commits (see the header note on why).
    // CASH_COUNTER for a refund is handed back in person; nothing to record.

    return { inspectionReportId: created.id, tierUpgrade };
  });

  const { inspectionReportId, tierUpgrade } = txResult;

  const outcome: ReturnOutcome = {
    bookingId: booking.id,
    inspectionReportId,
    extraFees,
    depositSettlement,
    billingRoute,
    refundStatus,
    fuel: {
      pickupLitres: effectiveLitres(pickupReading),
      returnLitres: effectiveLitres(returnReading),
      consumedLitres: usage.consumedLitres,
      shortfallLitres: measuredShortfallLitres,
      litresPer100Km: litresPer100Km(usage.consumedLitres, kmDriven),
      measured: measuredShortfallLitres != null,
    },
  };

  // --- Paystack reversal, outside the transaction (see execute-cancellation.ts) ---
  //
  // BEFORE the loyalty notification, deliberately. Returning a customer's
  // deposit is money leaving the business; the tier-up notice is a
  // courtesy. If a notification provider were slow or failing, the
  // notification must not be the thing that delays or skips the
  // customer's money. (`notifyLoyaltyTierUp` is best-effort and swallows
  // its own failures, so it cannot actually throw — but the ordering
  // means the refund no longer depends on that guarantee at all.)
  if (billingRoute === 'PAYSTACK_REFUND' && paidPayment?.paystackReference) {
    try {
      await refundTransaction({
        transactionReference: paidPayment.paystackReference,
        amountGhs: depositSettlement.refundGhs,
        reason: `CIT Car Rentals deposit refund ${booking.id}`,
      });
      outcome.refundStatus = 'COMPLETED';
    } catch (error) {
      // Left PENDING on purpose — Finance can retry or refund manually.
      outcome.refundError = error instanceof Error ? error.message : 'Paystack reversal failed';
    }
  }

  // The tier-up notice goes out AFTER the transaction commits: an
  // outbound HTTP call inside the transaction would hold locks for as
  // long as the provider takes to answer, and would roll the committed
  // points back if it failed.
  if (tierUpgrade) {
    await notifyLoyaltyTierUp({
      customerId: tierUpgrade.customerId,
      newTier: tierUpgrade.newTier,
    });
  }

  return outcome;
};
